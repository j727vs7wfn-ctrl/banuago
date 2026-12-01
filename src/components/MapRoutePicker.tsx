import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Crosshair,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  Route as RouteIcon,
  Search,
} from 'lucide-react';
import {
  TANAH_BUMBU_CENTER,
  TANAH_BUMBU_DISTRICTS,
  TANAH_BUMBU_LANDMARKS,
} from '../data/tanahBumbu.ts';
import type { DistrictConfig, LatLngPoint } from '../types/banuago.ts';

export interface RouteResultData {
  pickup: LatLngPoint & { label: string };
  destination: LatLngPoint & { label: string };
  distanceKm: number;
  durationMinutes: number;
  source: string;
}

interface MapRoutePickerProps {
  activeDistricts: DistrictConfig[];
  pickup: (LatLngPoint & { label: string }) | null;
  destination: (LatLngPoint & { label: string }) | null;
  onPickupChange: (point: LatLngPoint & { label: string }) => void;
  onDestinationChange: (point: LatLngPoint & { label: string }) => void;
  onRouteCalculated: (result: RouteResultData | null) => void;
}

function latLngToWorldPx(lat: number, lng: number, zoom: number) {
  const scale = 256 * Math.pow(2, zoom);
  const x = ((lng + 180) / 360) * scale;
  const sinLat = Math.sin((lat * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sinLat) / (1 - sinLat)) / (4 * Math.PI)) * scale;
  return { x, y };
}

function worldPxToLatLng(x: number, y: number, zoom: number) {
  const scale = 256 * Math.pow(2, zoom);
  const lng = (x / scale) * 360 - 180;
  const n = Math.PI - (2 * Math.PI * y) / scale;
  const lat = (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
  return { lat, lng };
}

function QuickDistrictPills({
  districts,
  onPick,
}: {
  districts: DistrictConfig[];
  onPick: (district: DistrictConfig) => void;
}) {
  return (
    <select
      aria-label="Pilih Kecamatan atau Lokasi Tanah Bumbu"
      defaultValue=""
      onChange={(e) => {
        const val = e.target.value;
        if (!val) return;
        const d = districts.find((item) => item.id === val);
        if (d) {
          onPick(d);
          return;
        }
        const lm = TANAH_BUMBU_LANDMARKS.find((item) => item.name === val);
        if (lm) {
          onPick({ id: lm.name, name: lm.name, lat: lm.lat, lng: lm.lng, active: true });
        }
      }}
      className="px-3 py-1.5 text-xs font-medium bg-white border border-slate-200 rounded-xl text-slate-700 focus:outline-none focus:border-[#0B1F3A]"
    >
      <option value="">Pintasan Kecamatan / Lokasi Populer...</option>
      <optgroup label="Lokasi Populer Tanah Bumbu">
        {TANAH_BUMBU_LANDMARKS.map((lm) => (
          <option key={lm.name} value={lm.name}>
            {lm.name}
          </option>
        ))}
      </optgroup>
      <optgroup label="Kecamatan Aktif">
        {districts
          .filter((d) => d.active)
          .map((d) => (
            <option key={d.id} value={d.id}>
              {d.name}
            </option>
          ))}
      </optgroup>
    </select>
  );
}

function OsmSearchInput({
  label,
  placeholder,
  value,
  onSelect,
  accent,
}: {
  label: string;
  placeholder: string;
  value: string;
  onSelect: (point: LatLngPoint & { label: string }) => void;
  accent: 'navy' | 'orange';
}) {
  const [queryText, setQueryText] = useState(value);
  const [results, setResults] = useState<Array<{ label: string; fullAddress: string; lat: number; lng: number }>>([]);
  const [searching, setSearching] = useState(false);
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setQueryText(value);
  }, [value]);

  const localMatches = useMemo(() => {
    const q = queryText.trim().toLowerCase();
    if (q.length < 2) return [];
    const fromLandmarks = TANAH_BUMBU_LANDMARKS.filter((l) => l.name.toLowerCase().includes(q)).map(
      (l) => ({ label: l.name, fullAddress: `${l.name}, ${l.district}`, lat: l.lat, lng: l.lng })
    );
    const fromDistricts = TANAH_BUMBU_DISTRICTS.filter((d) => d.name.toLowerCase().includes(q)).map(
      (d) => ({ label: d.name, fullAddress: `${d.name}, Kab. Tanah Bumbu`, lat: d.lat, lng: d.lng })
    );
    return [...fromLandmarks, ...fromDistricts].slice(0, 4);
  }, [queryText]);

  useEffect(() => {
    const q = queryText.trim();
    if (!open || q.length < 3) {
      setResults([]);
      return;
    }

    const timer = setTimeout(async () => {
      setSearching(true);
      try {
        const res = await fetch(`/api/maps/geocode?q=${encodeURIComponent(q)}`);
        const json = (await res.json()) as {
          results?: Array<{ label: string; fullAddress: string; lat: number; lng: number }>;
        };
        setResults(json.results || []);
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    }, 350);

    return () => clearTimeout(timer);
  }, [queryText, open]);

  const combinedResults = useMemo(() => {
    const merged = [...localMatches];
    for (const item of results) {
      if (!merged.some((m) => m.label === item.label)) {
        merged.push(item);
      }
    }
    return merged.slice(0, 6);
  }, [localMatches, results]);

  return (
    <div className="relative">
      <label className="block text-xs font-semibold text-slate-700 mb-1.5">{label}</label>
      <div className="relative">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={queryText}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQueryText(e.target.value);
            setOpen(true);
          }}
          placeholder={placeholder}
          className={`w-full pl-9 pr-8 py-2.5 text-sm bg-white border rounded-xl outline-none transition-colors ${
            accent === 'orange'
              ? 'border-slate-200 focus:border-orange-500'
              : 'border-slate-200 focus:border-[#0B1F3A]'
          }`}
        />
        {searching && (
          <Loader2 className="w-4 h-4 text-slate-400 animate-spin absolute right-3 top-1/2 -translate-y-1/2" />
        )}
      </div>
      {open && combinedResults.length > 0 && (
        <ul className="absolute z-30 mt-1 w-full bg-white border border-slate-200 rounded-xl shadow-lg max-h-56 overflow-y-auto divide-y divide-slate-100">
          {combinedResults.map((item, idx) => (
            <li key={`${item.label}-${idx}`}>
              <button
                type="button"
                onClick={() => {
                  onSelect({ lat: item.lat, lng: item.lng, label: item.label });
                  setQueryText(item.label);
                  setOpen(false);
                }}
                className="w-full text-left px-3 py-2.5 hover:bg-slate-50 transition-colors"
              >
                <div className="text-xs font-semibold text-slate-900">{item.label}</div>
                <div className="text-[11px] text-slate-500 truncate">{item.fullAddress}</div>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function MapRoutePicker({
  activeDistricts,
  pickup,
  destination,
  onPickupChange,
  onDestinationChange,
  onRouteCalculated,
}: MapRoutePickerProps) {
  const [pinMode, setPinMode] = useState<'pickup' | 'destination'>('pickup');
  const [zoom, setZoom] = useState(12);
  const [center, setCenter] = useState(TANAH_BUMBU_CENTER);
  const [routePath, setRoutePath] = useState<Array<{ lat: number; lng: number }>>([]);
  const [loadingRoute, setLoadingRoute] = useState(false);
  const [routeError, setRouteError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [boxSize, setBoxSize] = useState({ width: 640, height: 320 });

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const updateSize = () => {
      setBoxSize({
        width: el.clientWidth || 640,
        height: el.clientHeight || 320,
      });
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (pickup && destination) {
      setCenter({
        lat: (pickup.lat + destination.lat) / 2,
        lng: (pickup.lng + destination.lng) / 2,
      });
    } else if (pickup) {
      setCenter({ lat: pickup.lat, lng: pickup.lng });
    } else if (destination) {
      setCenter({ lat: destination.lat, lng: destination.lng });
    }
  }, [pickup, destination]);

  useEffect(() => {
    if (!pickup || !destination) {
      setRoutePath([]);
      onRouteCalculated(null);
      return;
    }

    let cancelled = false;
    setLoadingRoute(true);
    setRouteError(null);

    fetch('/api/maps/route', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        origin: { lat: pickup.lat, lng: pickup.lng },
        destination: { lat: destination.lat, lng: destination.lng },
      }),
    })
      .then((res) => res.json())
      .then(
        (data: {
          distanceKm?: number;
          durationMinutes?: number;
          path?: Array<{ lat: number; lng: number }>;
          source?: string;
          error?: string;
        }) => {
          if (cancelled) return;
          if (data.error || typeof data.distanceKm !== 'number') {
            setRouteError(data.error || 'Gagal menghitung rute perjalanan.');
            onRouteCalculated(null);
            return;
          }
          setRoutePath(data.path || []);
          onRouteCalculated({
            pickup,
            destination,
            distanceKm: data.distanceKm,
            durationMinutes: data.durationMinutes || 5,
            source: data.source || 'osrm_road_network',
          });
        }
      )
      .catch(() => {
        if (!cancelled) {
          setRouteError('Tidak dapat terhubung ke layanan rute peta.');
          onRouteCalculated(null);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingRoute(false);
      });

    return () => {
      cancelled = true;
    };
  }, [pickup, destination, onRouteCalculated]);

  const centerWorld = useMemo(
    () => latLngToWorldPx(center.lat, center.lng, zoom),
    [center.lat, center.lng, zoom]
  );

  const visibleTiles = useMemo(() => {
    const halfW = boxSize.width / 2;
    const halfH = boxSize.height / 2;
    const minTileX = Math.floor((centerWorld.x - halfW) / 256);
    const maxTileX = Math.floor((centerWorld.x + halfW) / 256);
    const minTileY = Math.floor((centerWorld.y - halfH) / 256);
    const maxTileY = Math.floor((centerWorld.y + halfH) / 256);
    const maxIndex = Math.pow(2, zoom) - 1;

    const tiles: Array<{ tx: number; ty: number; left: number; top: number }> = [];
    for (let tx = minTileX; tx <= maxTileX; tx++) {
      for (let ty = minTileY; ty <= maxTileY; ty++) {
        if (ty < 0 || ty > maxIndex) continue;
        const wrappedTx = ((tx % (maxIndex + 1)) + (maxIndex + 1)) % (maxIndex + 1);
        const left = tx * 256 - (centerWorld.x - halfW);
        const top = ty * 256 - (centerWorld.y - halfH);
        tiles.push({ tx: wrappedTx, ty, left, top });
      }
    }
    return tiles;
  }, [boxSize.height, boxSize.width, centerWorld.x, centerWorld.y, zoom]);

  const projectPoint = useCallback(
    (lat: number, lng: number) => {
      const world = latLngToWorldPx(lat, lng, zoom);
      return {
        x: world.x - (centerWorld.x - boxSize.width / 2),
        y: world.y - (centerWorld.y - boxSize.height / 2),
      };
    },
    [boxSize.height, boxSize.width, centerWorld.x, centerWorld.y, zoom]
  );

  const handleMapClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const clickY = e.clientY - rect.top;
    const worldX = centerWorld.x - boxSize.width / 2 + clickX;
    const worldY = centerWorld.y - boxSize.height / 2 + clickY;
    const { lat, lng } = worldPxToLatLng(worldX, worldY, zoom);

    const point = {
      lat: Number(lat.toFixed(6)),
      lng: Number(lng.toFixed(6)),
      label: `Titik Pilihan (${lat.toFixed(4)}, ${lng.toFixed(4)})`,
    };
    if (pinMode === 'pickup') {
      onPickupChange(point);
      setPinMode('destination');
    } else {
      onDestinationChange(point);
    }
  };

  const pickupPx = pickup ? projectPoint(pickup.lat, pickup.lng) : null;
  const destPx = destination ? projectPoint(destination.lat, destination.lng) : null;
  const polylinePoints = routePath
    .map((p) => {
      const pt = projectPoint(p.lat, p.lng);
      return `${pt.x},${pt.y}`;
    })
    .join(' ');

  const handleUseCurrentGps = () => {
    if (!navigator.geolocation) return;
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const point = {
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
          label: 'Lokasi GPS Saya Saat Ini',
        };
        if (pinMode === 'pickup') onPickupChange(point);
        else onDestinationChange(point);
        setCenter({ lat: point.lat, lng: point.lng });
        setZoom(14);
      },
      () => {
        // Pengguna menolak izin GPS
      }
    );
  };

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <OsmSearchInput
          label="Lokasi Penjemputan / Warung / Toko"
          placeholder="Ketik nama tempat di Tanah Bumbu..."
          value={pickup?.label || ''}
          onSelect={(pt) => {
            onPickupChange(pt);
            setPinMode('destination');
          }}
          accent="navy"
        />
        <OsmSearchInput
          label="Lokasi Tujuan Pengantaran"
          placeholder="Ketik tujuan di Tanah Bumbu..."
          value={destination?.label || ''}
          onSelect={onDestinationChange}
          accent="orange"
        />
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => setPinMode('pickup')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              pinMode === 'pickup' ? 'bg-[#0B1F3A] text-white' : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ketuk Peta: Titik Jemput
          </button>
          <button
            type="button"
            onClick={() => setPinMode('destination')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
              pinMode === 'destination'
                ? 'bg-orange-600 text-white'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            Ketuk Peta: Titik Tujuan
          </button>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleUseCurrentGps}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#0B1F3A] bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors whitespace-nowrap"
          >
            <Crosshair className="w-3.5 h-3.5" />
            GPS Saya
          </button>
          <QuickDistrictPills
            districts={activeDistricts}
            onPick={(d) => {
              const pt = { lat: d.lat, lng: d.lng, label: d.name };
              if (pinMode === 'pickup') {
                onPickupChange(pt);
                setPinMode('destination');
              } else {
                onDestinationChange(pt);
              }
            }}
          />
        </div>
      </div>

      <div
        ref={containerRef}
        onClick={handleMapClick}
        className="relative w-full h-72 sm:h-80 rounded-2xl overflow-hidden border border-slate-200 bg-slate-100 cursor-crosshair select-none"
      >
        {/* Peta Tile OpenStreetMap */}
        {visibleTiles.map((tile) => (
          <img
            key={`${zoom}-${tile.tx}-${tile.ty}`}
            src={`https://tile.openstreetmap.org/${zoom}/${tile.tx}/${tile.ty}.png`}
            alt=""
            referrerPolicy="no-referrer"
            draggable={false}
            style={{
              position: 'absolute',
              left: `${tile.left}px`,
              top: `${tile.top}px`,
              width: '256px',
              height: '256px',
            }}
            className="pointer-events-none opacity-95"
          />
        ))}

        {/* Garis Rute OSRM */}
        {routePath.length >= 2 && (
          <svg className="absolute inset-0 w-full h-full pointer-events-none z-10">
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#0B1F3A"
              strokeWidth="6"
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeOpacity="0.25"
            />
            <polyline
              points={polylinePoints}
              fill="none"
              stroke="#F97316"
              strokeWidth="3.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        )}

        {/* Pin Jemput */}
        {pickupPx && (
          <div
            style={{ left: `${pickupPx.x}px`, top: `${pickupPx.y}px` }}
            className="absolute -translate-x-1/2 -translate-y-full z-20 pointer-events-none"
          >
            <div className="px-2 py-0.5 rounded-md bg-[#0B1F3A] text-white text-[10px] font-semibold whitespace-nowrap mb-1 shadow">
              Jemput
            </div>
            <div className="w-6 h-6 rounded-full bg-[#0B1F3A] border-2 border-white shadow-md flex items-center justify-center mx-auto">
              <MapPin className="w-3.5 h-3.5 text-white" />
            </div>
          </div>
        )}

        {/* Pin Tujuan */}
        {destPx && (
          <div
            style={{ left: `${destPx.x}px`, top: `${destPx.y}px` }}
            className="absolute -translate-x-1/2 -translate-y-full z-20 pointer-events-none"
          >
            <div className="px-2 py-0.5 rounded-md bg-orange-600 text-white text-[10px] font-semibold whitespace-nowrap mb-1 shadow">
              Tujuan
            </div>
            <div className="w-6 h-6 rounded-full bg-orange-600 border-2 border-white shadow-md flex items-center justify-center mx-auto">
              <Navigation className="w-3.5 h-3.5 text-white" />
            </div>
          </div>
        )}

        {/* Kontrol Zoom */}
        <div
          className="absolute right-3 top-3 z-20 flex flex-col bg-white border border-slate-200 rounded-xl overflow-hidden shadow-sm"
          onClick={(e) => e.stopPropagation()}
        >
          <button
            type="button"
            aria-label="Perbesar peta"
            onClick={() => setZoom((z) => Math.min(16, z + 1))}
            className="p-2 hover:bg-slate-50 text-slate-700 border-b border-slate-200"
          >
            <Plus className="w-4 h-4" />
          </button>
          <button
            type="button"
            aria-label="Perkecil peta"
            onClick={() => setZoom((z) => Math.max(10, z - 1))}
            className="p-2 hover:bg-slate-50 text-slate-700"
          >
            <Minus className="w-4 h-4" />
          </button>
        </div>

        {/* Status Perhitungan Jarak */}
        {loadingRoute && (
          <div className="absolute left-3 bottom-3 z-20 bg-white/95 backdrop-blur px-3 py-1.5 rounded-xl border border-slate-200 text-xs font-medium text-[#0B1F3A] flex items-center gap-2 shadow-sm">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-orange-600" />
            Menghitung jarak rute jalan...
          </div>
        )}

        <div className="absolute right-3 bottom-2 z-20 bg-white/90 px-2 py-0.5 rounded text-[10px] text-slate-600">
          © OpenStreetMap · Rute OSRM
        </div>
      </div>

      {routeError && (
        <p className="text-xs text-red-600 font-medium flex items-center gap-1.5">
          <RouteIcon className="w-3.5 h-3.5" />
          {routeError}
        </p>
      )}
    </div>
  );
}
