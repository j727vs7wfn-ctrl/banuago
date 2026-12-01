import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bike,
  CheckCircle2,
  Clock,
  Info,
  Loader2,
  Package,
  Plus,
  Route as RouteIcon,
  ShieldCheck,
  Trash2,
  Upload,
  Utensils,
  Wallet,
} from 'lucide-react';
import { DEFAULT_PRICING_RULES, TANAH_BUMBU_DISTRICTS } from '../data/tanahBumbu.ts';
import { calculateOrderPricing, formatRupiah, isPointInTanahBumbu } from '../lib/pricing.ts';
import { createBanuagoOrder } from '../services/firestoreService.ts';
import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  CustomerRecord,
  LatLngPoint,
  PaymentMethod,
  PricingRule,
  ServiceItem,
} from '../types/banuago.ts';
import { MapRoutePicker, type RouteResultData } from './MapRoutePicker.tsx';

interface OrderFlowProps {
  services: ServiceItem[];
  pricingRules: Record<string, PricingRule>;
  siteConfig: AdminSettingSiteConfig;
  operationalAreas: AdminSettingOperationalAreas;
  selectedServiceId: string;
  onSelectServiceId: (id: string) => void;
  customer: CustomerRecord | null;
  customerUid: string | null;
  onRequireAuth: () => void;
  onOrderCreated: (orderNumber: string) => void;
}

interface DraftItem {
  id: string;
  itemName: string;
  quantity: number;
  weightKg: number;
  unitNote: string;
  photoName: string;
  photoPreview?: string;
}

export function OrderFlow({
  services,
  pricingRules,
  siteConfig,
  operationalAreas,
  selectedServiceId,
  onSelectServiceId,
  customer,
  customerUid,
  onRequireAuth,
  onOrderCreated,
}: OrderFlowProps) {
  const activeServices = useMemo(() => services.filter((s) => s.isActive), [services]);
  const activeService = useMemo(
    () => activeServices.find((s) => s.id === selectedServiceId) || activeServices[0],
    [activeServices, selectedServiceId]
  );

  const activeRule: PricingRule = useMemo(() => {
    if (!activeService) return DEFAULT_PRICING_RULES.bike;
    return pricingRules[activeService.id] || DEFAULT_PRICING_RULES[activeService.id] || DEFAULT_PRICING_RULES.bike;
  }, [activeService, pricingRules]);

  const [pickup, setPickup] = useState<(LatLngPoint & { label: string }) | null>({
    lat: TANAH_BUMBU_DISTRICTS[0].lat,
    lng: TANAH_BUMBU_DISTRICTS[0].lng,
    label: 'Simpang Empat, Tanah Bumbu',
  });
  const [destination, setDestination] = useState<(LatLngPoint & { label: string }) | null>({
    lat: TANAH_BUMBU_DISTRICTS[1].lat,
    lng: TANAH_BUMBU_DISTRICTS[1].lng,
    label: 'Batulicin, Tanah Bumbu',
  });
  const [routeResult, setRouteResult] = useState<RouteResultData | null>(null);

  const [pickupFullAddress, setPickupFullAddress] = useState('');
  const [destinationFullAddress, setDestinationFullAddress] = useState('');
  const [warungName, setWarungName] = useState('');
  const [notes, setNotes] = useState('');
  const [weightKg, setWeightKg] = useState<number>(1);
  const [customFieldsValues, setCustomFieldsValues] = useState<Record<string, string>>({});
  const [items, setItems] = useState<DraftItem[]>([
    { id: '1', itemName: '', quantity: 1, weightKg: 1, unitNote: '', photoName: '' },
  ]);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('tunai');
  const [fareApproved, setFareApproved] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handleRouteCalculated = useCallback((res: RouteResultData | null) => {
    setRouteResult(res);
    setFareApproved(false);
  }, []);

  useEffect(() => {
    setFareApproved(false);
  }, [activeService?.id, weightKg]);

  const pricing = useMemo(() => {
    if (!activeService || !routeResult) return null;
    const totalItemWeight =
      activeService.category === 'jastip'
        ? Math.max(
            weightKg,
            items.reduce((acc, it) => acc + (Number(it.weightKg) || 0) * (Number(it.quantity) || 1), 0)
          )
        : weightKg;

    return calculateOrderPricing(activeService, activeRule, {
      distanceKm: routeResult.distanceKm,
      weightKg: totalItemWeight,
      waitMinutes: 0,
    });
  }, [activeService, activeRule, routeResult, weightKg, items]);

  const areaValidationError = useMemo(() => {
    if (!operationalAreas.enforceBounds) return null;
    if (pickup && !isPointInTanahBumbu(pickup.lat, pickup.lng)) {
      return 'Titik penjemputan berada di luar wilayah operasional Kabupaten Tanah Bumbu.';
    }
    if (destination && !isPointInTanahBumbu(destination.lat, destination.lng)) {
      return 'Titik tujuan berada di luar wilayah operasional Kabupaten Tanah Bumbu.';
    }
    if (routeResult && routeResult.distanceKm > operationalAreas.maxDistanceKm) {
      return `Jarak perjalanan (${routeResult.distanceKm.toFixed(1)} km) melebihi batas maksimal layanan (${operationalAreas.maxDistanceKm} km).`;
    }
    return null;
  }, [operationalAreas, pickup, destination, routeResult]);

  const addDraftItem = () => {
    setItems((prev) => [
      ...prev,
      {
        id: String(Date.now()),
        itemName: '',
        quantity: 1,
        weightKg: 1,
        unitNote: '',
        photoName: '',
      },
    ]);
  };

  const removeDraftItem = (id: string) => {
    setItems((prev) => (prev.length > 1 ? prev.filter((item) => item.id !== id) : prev));
  };

  const updateDraftItem = (id: string, patch: Partial<DraftItem>) => {
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, ...patch } : item)));
  };

  const handlePhotoUpload = (id: string, file: File | undefined) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      updateDraftItem(id, {
        photoName: file.name,
        photoPreview: typeof reader.result === 'string' ? reader.result : undefined,
      });
    };
    reader.readAsDataURL(file);
  };

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);

    if (!customerUid || !customer) {
      onRequireAuth();
      return;
    }

    if (customer.isBlocked) {
      setErrorMsg('Akun pelanggan Anda sedang dibatasi. Silakan hubungi admin BANUAGO.');
      return;
    }

    if (!activeService || !routeResult || !pricing) {
      setErrorMsg('Harap tentukan lokasi penjemputan dan tujuan di peta agar jarak dan tarif dapat dihitung terlebih dahulu.');
      return;
    }

    if (areaValidationError) {
      setErrorMsg(areaValidationError);
      return;
    }

    if (!fareApproved) {
      setErrorMsg('Silakan centang persetujuan estimasi tarif sebelum mengirim pesanan ke driver.');
      return;
    }

    if (activeService.category === 'food') {
      if (!warungName.trim()) {
        setErrorMsg('Masukkan nama warung atau tempat makan.');
        return;
      }
      if (!items.some((i) => i.itemName.trim().length > 0)) {
        setErrorMsg('Masukkan minimal satu menu makanan yang dipesan.');
        return;
      }
    }

    if (activeService.category === 'jastip') {
      if (!items.some((i) => i.itemName.trim().length > 0)) {
        setErrorMsg('Masukkan nama barang titipan yang akan dibeli/diantar.');
        return;
      }
    }

    const customNotesText =
      activeService.category === 'custom' && activeService.fieldsConfig?.length
        ? activeService.fieldsConfig
            .map((label) => `${label}: ${customFieldsValues[label] || '-'}`)
            .join(' | ')
        : '';

    const combinedNotes = [customNotesText, notes.trim()].filter(Boolean).join(' — ');

    setSubmitting(true);
    try {
      const preparedItems = items
        .filter((it) => it.itemName.trim().length > 0)
        .map((it) => ({
          itemName: it.itemName.trim(),
          quantity: Math.max(1, Number(it.quantity) || 1),
          weightKg: Number(it.weightKg) || 0,
          unitNote: it.unitNote.trim(),
          photoName: it.photoName,
        }));

      const { orderNumber } = await createBanuagoOrder({
        service: activeService,
        customerUid,
        customerName: customer.fullName,
        customerWhatsapp: customer.whatsappNumber || '',
        customerSocialHandle:
          customer.preferredChannel === 'instagram'
            ? customer.instagramHandle || ''
            : customer.preferredChannel === 'tiktok'
            ? customer.tiktokHandle || ''
            : customer.whatsappNumber || '',
        customerPreferredChannel: customer.preferredChannel,
        pickupLabel: routeResult.pickup.label,
        pickupFullAddress: pickupFullAddress.trim() || routeResult.pickup.label,
        pickupLat: routeResult.pickup.lat,
        pickupLng: routeResult.pickup.lng,
        destinationLabel: routeResult.destination.label,
        destinationFullAddress: destinationFullAddress.trim() || routeResult.destination.label,
        destinationLat: routeResult.destination.lat,
        destinationLng: routeResult.destination.lng,
        distanceKm: routeResult.distanceKm,
        durationMinutes: routeResult.durationMinutes,
        baseFare: pricing.baseFare,
        distanceFare: pricing.distanceFare,
        weightKg: pricing.roundedWeightKg,
        weightFee: pricing.weightFee,
        totalFare: pricing.totalFare,
        driverShare: pricing.driverShare,
        warungName: warungName.trim(),
        notes: combinedNotes,
        paymentMethod,
        items: preparedItems,
      });

      setFareApproved(false);
      setNotes('');
      onOrderCreated(orderNumber);
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal membuat pesanan. Silakan periksa data Anda.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (!activeService) return null;

  return (
    <section id="pesan" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      <div className="mb-8">
        <p className="text-xs font-semibold text-orange-600 mb-1">Pemesanan Real-Time Tanah Bumbu</p>
        <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] tracking-tight text-balance">
          Buat Pesanan & Hitung Tarif Otomatis
        </h2>
        <p className="text-sm text-slate-600 mt-1 max-w-2xl">
          Tentukan lokasi jemput dan tujuan pada peta untuk melihat jarak tempuh aktual serta rincian biaya sebelum menyetujui pemesanan.
        </p>
      </div>

      {/* Pilihan Layanan */}
      <div className="flex flex-wrap gap-2 mb-6">
        {activeServices.map((svc) => {
          const isSelected = svc.id === activeService.id;
          return (
            <button
              key={svc.id}
              type="button"
              onClick={() => onSelectServiceId(svc.id)}
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold border transition-colors whitespace-nowrap ${
                isSelected
                  ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
              }`}
            >
              {svc.category === 'transport' && <Bike className="w-4 h-4" />}
              {svc.category === 'food' && <Utensils className="w-4 h-4" />}
              {svc.category === 'jastip' && <Package className="w-4 h-4" />}
              {svc.category === 'custom' && <Plus className="w-4 h-4" />}
              <span>{svc.code}</span>
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmitOrder} className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Kolom Kiri: Peta & Detail Layanan */}
        <div className="lg:col-span-7 space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0B1F3A]">
                1. Rute & Jarak Perjalanan ({activeService.name})
              </h3>
              <span className="text-xs text-slate-500">Kab. Tanah Bumbu</span>
            </div>

            <MapRoutePicker
              activeDistricts={operationalAreas.districts}
              pickup={pickup}
              destination={destination}
              onPickupChange={setPickup}
              onDestinationChange={setDestination}
              onRouteCalculated={handleRouteCalculated}
            />

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detail Alamat Penjemputan / Beli
                </label>
                <input
                  type="text"
                  value={pickupFullAddress}
                  onChange={(e) => setPickupFullAddress(e.target.value)}
                  placeholder="Contoh: Jl. Raya Batulicin No. 14, depan apotek"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Detail Alamat Tujuan Pengantaran
                </label>
                <input
                  type="text"
                  value={destinationFullAddress}
                  onChange={(e) => setDestinationFullAddress(e.target.value)}
                  placeholder="Contoh: Komplek Griya Permata Blok B2"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>
            </div>
          </div>

          {/* Detail Khusus Layanan */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="pb-3 border-b border-slate-100 flex items-center justify-between">
              <h3 className="text-base font-bold text-[#0B1F3A]">
                2. Detail Pesanan {activeService.code}
              </h3>
              {activeService.category === 'food' && (
                <span className="text-xs font-medium text-slate-600 flex items-center gap-1">
                  <Clock className="w-3.5 h-3.5 text-orange-600" />
                  Gratis tunggu {activeRule.freeWaitMinutes} menit/warung
                </span>
              )}
              {activeService.category === 'jastip' && (
                <span className="text-xs font-medium text-slate-600 tabular-nums">
                  {formatRupiah(activeRule.perKgRate)} / kg
                </span>
              )}
            </div>

            {activeService.category === 'food' && (
              <>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Warung / Tempat Makan
                  </label>
                  <input
                    type="text"
                    required
                    value={warungName}
                    onChange={(e) => setWarungName(e.target.value)}
                    placeholder="Contoh: Warung Soto Banjar Mama Rifqi"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>

                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold text-slate-700">Daftar Makanan & Jumlah</span>
                    <button
                      type="button"
                      onClick={addDraftItem}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      Tambah Menu
                    </button>
                  </div>
                  {items.map((item, idx) => (
                    <div
                      key={item.id}
                      className="grid grid-cols-12 gap-2 items-start p-3 bg-slate-50 rounded-xl border border-slate-200/80"
                    >
                      <div className="col-span-12 sm:col-span-6">
                        <input
                          type="text"
                          required
                          value={item.itemName}
                          onChange={(e) => updateDraftItem(item.id, { itemName: e.target.value })}
                          placeholder={`Nama menu ${idx + 1} (cth: Nasi Goreng Spesial)`}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-4 sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          required
                          value={item.quantity}
                          onChange={(e) =>
                            updateDraftItem(item.id, { quantity: Number(e.target.value) || 1 })
                          }
                          aria-label="Jumlah"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-6 sm:col-span-3">
                        <input
                          type="text"
                          value={item.unitNote}
                          onChange={(e) => updateDraftItem(item.id, { unitNote: e.target.value })}
                          placeholder="Catatan (pedas/es)"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeDraftItem(item.id)}
                          aria-label="Hapus menu"
                          className="p-2 text-slate-400 hover:text-red-600 transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}

            {activeService.category === 'jastip' && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-slate-700">Daftar Barang Titipan</span>
                  <button
                    type="button"
                    onClick={addDraftItem}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-orange-600 hover:text-orange-700"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Tambah Barang
                  </button>
                </div>
                {items.map((item, idx) => (
                  <div
                    key={item.id}
                    className="p-3 bg-slate-50 rounded-xl border border-slate-200/80 space-y-2.5"
                  >
                    <div className="grid grid-cols-12 gap-2">
                      <div className="col-span-12 sm:col-span-6">
                        <input
                          type="text"
                          required
                          value={item.itemName}
                          onChange={(e) => updateDraftItem(item.id, { itemName: e.target.value })}
                          placeholder={`Nama barang ${idx + 1}`}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-3">
                        <input
                          type="number"
                          min={0.5}
                          step={0.5}
                          value={item.weightKg}
                          onChange={(e) => {
                            const w = Number(e.target.value) || 0;
                            updateDraftItem(item.id, { weightKg: w });
                            setWeightKg(w);
                          }}
                          placeholder="Berat (kg)"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-5 sm:col-span-2">
                        <input
                          type="number"
                          min={1}
                          value={item.quantity}
                          onChange={(e) =>
                            updateDraftItem(item.id, { quantity: Number(e.target.value) || 1 })
                          }
                          placeholder="Jml"
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-200 rounded-lg tabular-nums focus:outline-none focus:border-[#0B1F3A]"
                        />
                      </div>
                      <div className="col-span-2 sm:col-span-1 flex justify-end">
                        <button
                          type="button"
                          onClick={() => removeDraftItem(item.id)}
                          aria-label="Hapus barang"
                          className="p-2 text-slate-400 hover:text-red-600"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-3">
                      <label className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-white border border-slate-200 rounded-lg text-xs font-medium text-slate-700 cursor-pointer hover:bg-slate-100">
                        <Upload className="w-3.5 h-3.5 text-slate-500" />
                        <span>{item.photoName ? item.photoName : 'Unggah Foto Barang (Opsional)'}</span>
                        <input
                          type="file"
                          accept="image/*"
                          className="hidden"
                          onChange={(e) => handlePhotoUpload(item.id, e.target.files?.[0])}
                        />
                      </label>
                      {item.photoPreview && (
                        <img
                          src={item.photoPreview}
                          alt={item.itemName || 'Foto barang'}
                          className="w-10 h-10 rounded-lg object-cover border border-slate-200"
                        />
                      )}
                    </div>
                  </div>
                ))}

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Total Perkiraan Berat Keseluruhan (kg)
                  </label>
                  <input
                    type="number"
                    min={0.5}
                    step={0.5}
                    value={weightKg}
                    onChange={(e) => setWeightKg(Math.max(0.5, Number(e.target.value) || 0.5))}
                    className="w-full sm:w-48 px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl tabular-nums focus:outline-none focus:border-[#0B1F3A]"
                  />
                  <p className="text-[11px] text-slate-500 mt-1">
                    Aturan pembulatan admin: <strong>{activeRule.weightRoundingMode === 'ceil' ? 'Pembulatan ke atas per 1 kg' : activeRule.weightRoundingMode === 'half_kg' ? 'Kelipatan 0,5 kg' : 'Berat tepat'}</strong> · {formatRupiah(activeRule.perKgRate)}/kg.
                  </p>
                </div>
              </div>
            )}

            {activeService.category === 'custom' &&
              activeService.fieldsConfig &&
              activeService.fieldsConfig.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {activeService.fieldsConfig.map((fieldLabel) => (
                    <div key={fieldLabel}>
                      <label className="block text-xs font-semibold text-slate-700 mb-1">
                        {fieldLabel}
                      </label>
                      <input
                        type="text"
                        value={customFieldsValues[fieldLabel] || ''}
                        onChange={(e) =>
                          setCustomFieldsValues((prev) => ({
                            ...prev,
                            [fieldLabel]: e.target.value,
                          }))
                        }
                        className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                      />
                    </div>
                  ))}
                </div>
              )}

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Catatan Khusus untuk Driver (Opsional)
              </label>
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Contoh: Pagar warna biru, hubungi lewat WhatsApp jika di depan gang."
                className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
              />
            </div>
          </div>
        </div>

        {/* Kolom Kanan: Ringkasan Jarak, Rincian Tarif & Persetujuan Pelanggan */}
        <div className="lg:col-span-5 lg:sticky lg:top-20">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-5">
            <div className="pb-3 border-b border-slate-100">
              <h3 className="text-base font-bold text-[#0B1F3A]">
                3. Rincian Tarif & Persetujuan
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Tarif dihitung otomatis dari jarak rute peta dan aturan admin
              </p>
            </div>

            {areaValidationError && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-start gap-2">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{areaValidationError}</span>
              </div>
            )}

            {routeResult && pricing ? (
              <div className="space-y-4">
                <div className="grid grid-cols-2 gap-3 p-3.5 bg-slate-50 rounded-xl border border-slate-200/80">
                  <div>
                    <p className="text-[11px] text-slate-500">Jarak Rute Peta</p>
                    <p className="text-lg font-bold font-mono text-[#0B1F3A] tabular-nums">
                      {routeResult.distanceKm.toFixed(2)} km
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[11px] text-slate-500">Estimasi Waktu Tempuh</p>
                    <p className="text-lg font-bold font-mono text-slate-800 tabular-nums">
                      ~{routeResult.durationMinutes} mnt
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between text-slate-600">
                    <span>
                      Tarif Awal ({activeRule.baseDistanceKm} km pertama)
                    </span>
                    <span className="font-mono tabular-nums text-slate-900">
                      {formatRupiah(pricing.baseFare)}
                    </span>
                  </div>

                  {pricing.extraDistanceKm > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Jarak Tambahan ({pricing.extraDistanceKm.toFixed(2)} km × {formatRupiah(activeRule.perKmRate)})
                      </span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatRupiah(pricing.distanceFare)}
                      </span>
                    </div>
                  )}

                  {pricing.weightFee > 0 && (
                    <div className="flex justify-between text-slate-600">
                      <span>
                        Biaya Berat ({pricing.roundedWeightKg} kg × {formatRupiah(activeRule.perKgRate)})
                      </span>
                      <span className="font-mono tabular-nums text-slate-900">
                        {formatRupiah(pricing.weightFee)}
                      </span>
                    </div>
                  )}

                  {activeService.category === 'food' && (
                    <div className="flex items-start gap-2 p-2.5 rounded-xl bg-amber-50 border border-amber-200/80 text-xs text-amber-900">
                      <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
                      <span>
                        Waktu tunggu gratis {activeRule.freeWaitMinutes} menit di warung. Jika antrean lebih lama, tambahan {formatRupiah(activeRule.waitFeePerBlock)} per {activeRule.waitBlockMinutes} menit akan dihitung transparan pada struk.
                      </span>
                    </div>
                  )}

                  <div className="pt-3 border-t border-slate-200 flex items-center justify-between">
                    <span className="font-bold text-[#0B1F3A]">Estimasi Total Tarif</span>
                    <span className="text-2xl font-extrabold font-mono text-orange-600 tabular-nums">
                      {formatRupiah(pricing.totalFare)}
                    </span>
                  </div>
                </div>

                {/* Metode Pembayaran */}
                <div className="pt-2 space-y-2">
                  <p className="text-xs font-semibold text-slate-700">Metode Pembayaran</p>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPaymentMethod('tunai')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        paymentMethod === 'tunai'
                          ? 'border-[#0B1F3A] bg-[#0B1F3A]/5'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs font-bold text-[#0B1F3A]">
                        <Wallet className="w-4 h-4 text-orange-600" />
                        Tunai ke Driver
                      </div>
                      <p className="text-[11px] text-slate-500 mt-1">Bayar langsung saat selesai</p>
                    </button>

                    <button
                      type="button"
                      disabled={!siteConfig.digitalPaymentEnabled}
                      onClick={() => setPaymentMethod('digital_pending')}
                      className={`p-3 rounded-xl border text-left transition-colors ${
                        !siteConfig.digitalPaymentEnabled
                          ? 'border-slate-200 bg-slate-50 opacity-60 cursor-not-allowed'
                          : paymentMethod === 'digital_pending'
                          ? 'border-[#0B1F3A] bg-[#0B1F3A]/5'
                          : 'border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="text-xs font-bold text-slate-800">Pembayaran Digital</div>
                      <p className="text-[11px] text-slate-500 mt-1">
                        {siteConfig.digitalPaymentEnabled ? 'QRIS / Transfer siap digunakan' : 'Segera hadir (Tahap berikutnya)'}
                      </p>
                    </button>
                  </div>
                </div>

                {/* Persetujuan Harga Pelanggan */}
                <label className="flex items-start gap-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={fareApproved}
                    onChange={(e) => setFareApproved(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-orange-600 focus:ring-orange-500"
                  />
                  <span className="text-xs text-slate-700 leading-relaxed">
                    Saya menyetujui jarak tempuh (<strong>{routeResult.distanceKm.toFixed(2)} km</strong>) dan estimasi total tarif sebesar{' '}
                    <strong className="text-[#0B1F3A]">{formatRupiah(pricing.totalFare)}</strong> sebelum pesanan dikirim ke driver.
                  </span>
                </label>
              </div>
            ) : (
              <div className="py-8 text-center space-y-2">
                <RouteIcon className="w-8 h-8 text-slate-300 mx-auto" />
                <p className="text-sm font-medium text-slate-600">
                  Pilih titik jemput & tujuan pada peta untuk menghitung jarak dan tarif.
                </p>
              </div>
            )}

            {errorMsg && (
              <div className="p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
                {errorMsg}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting || Boolean(areaValidationError) || !routeResult || !pricing}
              className="w-full py-3.5 px-5 rounded-xl bg-orange-600 text-white text-sm font-bold hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-50"
            >
              {submitting ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Mengirim Pesanan...
                </>
              ) : customerUid ? (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  Setuju & Kirim Pesanan ke Driver
                </>
              ) : (
                <>
                  <ShieldCheck className="w-4 h-4" />
                  Masuk Pelanggan untuk Memesan
                </>
              )}
            </button>
          </div>
        </div>
      </form>
    </section>
  );
}
