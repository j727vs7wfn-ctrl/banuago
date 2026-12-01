import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import dotenv from 'dotenv';
import express, { type Request, type Response } from 'express';
import firebaseConfig from './firebase-applet-config.json' with { type: 'json' };

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const FIREBASE_PROJECT_ID = firebaseConfig.projectId;

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

async function startServer() {
  const app = express();
  app.use(express.json({ limit: '256kb' }));

  // 1. Status Layanan Peta & Notifikasi (Berjalan penuh tanpa API key eksternal)
  app.get('/api/integrations/status', (_req: Request, res: Response) => {
    res.json({
      mapsProvider: 'openstreetmap_osrm',
      notificationsProvider: 'in_app_firestore',
      requiresApiKey: false,
      projectId: FIREBASE_PROJECT_ID,
    });
  });

  // 2. Pencarian Lokasi Tanah Bumbu (OpenStreetMap Nominatim — Tanpa API Key)
  app.get('/api/maps/geocode', async (req: Request, res: Response) => {
    const query = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (query.length < 2 || query.length > 120) {
      res.status(400).json({ error: 'Kata kunci pencarian lokasi minimal 2 karakter.' });
      return;
    }

    try {
      const scopedQuery = query.toLowerCase().includes('tanah bumbu')
        ? query
        : `${query}, Tanah Bumbu, Kalimantan Selatan, Indonesia`;
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.searchParams.set('q', scopedQuery);
      url.searchParams.set('format', 'json');
      url.searchParams.set('limit', '6');
      url.searchParams.set('countrycodes', 'id');
      url.searchParams.set('addressdetails', '1');

      const upstream = await fetch(url.toString(), {
        headers: {
          'User-Agent': 'BANUAGO-TransportApp/1.0 (tanahbumbu)',
          'Accept-Language': 'id',
        },
        signal: AbortSignal.timeout(6000),
      });

      if (!upstream.ok) {
        res.json({ results: [], source: 'nominatim_unavailable' });
        return;
      }

      const data = (await upstream.json()) as Array<{
        display_name: string;
        lat: string;
        lon: string;
      }>;

      const results = data.map((item) => ({
        label: item.display_name.split(',').slice(0, 3).join(', ').trim(),
        fullAddress: item.display_name,
        lat: Number(item.lat),
        lng: Number(item.lon),
      }));

      res.json({ results, source: 'nominatim' });
    } catch {
      res.json({ results: [], source: 'nominatim_error' });
    }
  });

  // 3. Perhitungan Rute & Jarak Jalan (OSRM Road Network — Tanpa API Key)
  app.post('/api/maps/route', async (req: Request, res: Response) => {
    const body = req.body as {
      origin?: { lat?: number; lng?: number };
      destination?: { lat?: number; lng?: number };
    };

    const oLat = Number(body?.origin?.lat);
    const oLng = Number(body?.origin?.lng);
    const dLat = Number(body?.destination?.lat);
    const dLng = Number(body?.destination?.lng);

    if (
      !Number.isFinite(oLat) ||
      !Number.isFinite(oLng) ||
      !Number.isFinite(dLat) ||
      !Number.isFinite(dLng) ||
      Math.abs(oLat) > 90 ||
      Math.abs(dLat) > 90 ||
      Math.abs(oLng) > 180 ||
      Math.abs(dLng) > 180
    ) {
      res.status(400).json({ error: 'Koordinat asal atau tujuan tidak valid.' });
      return;
    }

    try {
      const osrmUrl = `https://router.project-osrm.org/route/v1/driving/${oLng},${oLat};${dLng},${dLat}?overview=full&geometries=geojson`;
      const upstream = await fetch(osrmUrl, {
        headers: { 'User-Agent': 'BANUAGO-TransportApp/1.0' },
        signal: AbortSignal.timeout(7000),
      });

      if (upstream.ok) {
        const json = (await upstream.json()) as {
          code?: string;
          routes?: Array<{
            distance: number;
            duration: number;
            geometry?: { coordinates: [number, number][] };
          }>;
        };

        const primary = json.routes?.[0];
        if (json.code === 'Ok' && primary) {
          const distanceKm = Math.max(0.2, Number((primary.distance / 1000).toFixed(2)));
          const durationMinutes = Math.max(2, Math.round(primary.duration / 60));
          const pathCoords = (primary.geometry?.coordinates || []).map(([lng, lat]) => ({
            lat,
            lng,
          }));
          res.json({
            distanceKm,
            durationMinutes,
            path: pathCoords,
            source: 'osrm_road_network',
          });
          return;
        }
      }
    } catch {
      // Fallback di bawah hanya jika layanan OSRM sementara tidak terjangkau
    }

    const straightKm = haversineKm(oLat, oLng, dLat, dLng);
    const roadEstKm = Math.max(0.3, Number((straightKm * 1.28).toFixed(2)));
    const estMinutes = Math.max(3, Math.round((roadEstKm / 32) * 60));
    res.json({
      distanceKm: roadEstKm,
      durationMinutes: estMinutes,
      path: [
        { lat: oLat, lng: oLng },
        { lat: dLat, lng: dLng },
      ],
      source: 'geodesic_road_estimate',
    });
  });

  // 4. Vite Dev Middleware / Production Static Serve
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Server BANUAGO berjalan di http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Gagal menjalankan server BANUAGO:', err);
  process.exit(1);
});
