import React, { useState } from 'react';
import { ArrowRight, Bike, Clock, MapPin, Package, ShieldCheck, Utensils } from 'lucide-react';
import { DEFAULT_PRICING_RULES, TANAH_BUMBU_DISTRICTS } from '../data/tanahBumbu.ts';
import { formatRupiah } from '../lib/pricing.ts';
import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  PricingRule,
  ServiceItem,
} from '../types/banuago.ts';

interface LandingHeroProps {
  siteConfig: AdminSettingSiteConfig;
  services: ServiceItem[];
  pricingRules: Record<string, PricingRule>;
  operationalAreas: AdminSettingOperationalAreas;
  onStartOrder: (serviceId: string) => void;
  onJoinDriver: () => void;
}

const FALLBACK_IMAGES: Record<string, string> = {
  bike: '/src/assets/images/service_bike_ride_1796078399543.jpg',
  food: '/src/assets/images/service_food_warung_1796078399654.jpg',
  jastip: '/src/assets/images/service_jastip_parcel_1796078399644.jpg',
};

export function LandingHero({
  siteConfig,
  services,
  pricingRules,
  operationalAreas,
  onStartOrder,
  onJoinDriver,
}: LandingHeroProps) {
  const [heroBroken, setHeroBroken] = useState(false);
  const [brokenImages, setBrokenImages] = useState<Record<string, boolean>>({});

  const activeServices = services.filter((s) => s.isActive);
  const activeDistricts = (operationalAreas.districts || TANAH_BUMBU_DISTRICTS).filter(
    (d) => d.active
  );

  return (
    <div className="space-y-16">
      {/* Split Hero */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch pt-2">
        <div className="lg:col-span-6 flex flex-col justify-between py-2 space-y-6">
          <div className="space-y-4">
            <p className="text-xs font-semibold tracking-wide text-orange-600 uppercase">
              Kabupaten Tanah Bumbu · Kalimantan Selatan
            </p>
            <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#0B1F3A] text-balance leading-[1.08]">
              {siteConfig.slogan || 'Solusi Perjalanan dan Pengantaran Anda.'}
            </h1>
            <p className="text-base text-slate-600 leading-relaxed max-w-xl">
              {siteConfig.announcement ||
                'Transportasi motor cepat, pesan makanan dari warung favorit, hingga jasa titip barang antar kecamatan dengan tarif transparan langsung dari peta.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onStartOrder(activeServices[0]?.id || 'bike')}
              className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-sm font-bold transition-colors whitespace-nowrap shrink-0"
            >
              Pesan Layanan Sekarang
              <ArrowRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onJoinDriver}
              className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-[#0B1F3A] text-sm font-semibold transition-colors whitespace-nowrap shrink-0"
            >
              Gabung Mitra Driver
            </button>
          </div>

          <div className="grid grid-cols-3 gap-4 pt-4 border-t border-slate-200">
            <div>
              <p className="text-lg font-bold text-[#0B1F3A] tabular-nums">
                {activeDistricts.length} Kecamatan
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Cakupan aktif Tanah Bumbu</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[#0B1F3A]">Tarif Peta Jelas</p>
              <p className="text-xs text-slate-500 mt-0.5">Disetujui sebelum memesan</p>
            </div>
            <div>
              <p className="text-lg font-bold text-[#0B1F3A] tabular-nums">
                {siteConfig.operatingHours}
              </p>
              <p className="text-xs text-slate-500 mt-0.5">Jam layanan harian</p>
            </div>
          </div>
        </div>

        <div className="lg:col-span-6">
          <div className="relative h-72 sm:h-96 lg:h-full min-h-[320px] rounded-2xl overflow-hidden border border-slate-200 bg-[#0B1F3A]">
            {!heroBroken ? (
              <img
                src="/src/assets/images/hero_banuago_mobility_1796078398581.jpg"
                alt="Layanan transportasi dan pengantaran BANUAGO di Kabupaten Tanah Bumbu"
                referrerPolicy="no-referrer"
                onError={() => setHeroBroken(true)}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex items-center justify-center p-8 text-white">
                <div className="text-center space-y-2">
                  <p className="text-2xl font-extrabold tracking-tight">BANUAGO</p>
                  <p className="text-sm text-slate-300">
                    Transportasi & Pengantaran Lokal Kabupaten Tanah Bumbu
                  </p>
                </div>
              </div>
            )}
            <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-[#0B1F3A]/90 via-[#0B1F3A]/45 to-transparent p-6 text-white">
              <p className="text-xs font-semibold text-orange-300">
                Simpang Empat · Batulicin · Pagatan · Satui
              </p>
              <p className="text-sm font-medium text-slate-100 mt-1">
                Pantau posisi pesanan langsung dari penjemputan hingga selesai dengan struk digital resmi.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Pilihan Layanan */}
      <section id="layanan" className="space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-orange-600 uppercase tracking-wide">
              Layanan Resmi BANUAGO
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold text-[#0B1F3A] mt-1">
              Pilih Layanan Sesuai Kebutuhan Anda
            </h2>
          </div>
          <p className="text-xs text-slate-500 max-w-md">
            Seluruh tarif dihitung otomatis berdasarkan jarak tempuh di peta dan aturan tarif resmi yang berlaku.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {activeServices.map((svc) => {
            const rule =
              pricingRules[svc.id] || DEFAULT_PRICING_RULES[svc.id] || DEFAULT_PRICING_RULES.bike;
            const imgSrc = svc.imageUrl || FALLBACK_IMAGES[svc.id];
            const isBroken = brokenImages[svc.id];

            const Icon =
              svc.category === 'food'
                ? Utensils
                : svc.category === 'jastip'
                ? Package
                : Bike;

            return (
              <div
                key={svc.id}
                className="bg-white border border-slate-200 rounded-2xl overflow-hidden flex flex-col justify-between hover:border-[#0B1F3A]/40 transition-colors"
              >
                <div>
                  <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                    {imgSrc && !isBroken ? (
                      <img
                        src={imgSrc}
                        alt={svc.name}
                        referrerPolicy="no-referrer"
                        onError={() =>
                          setBrokenImages((prev) => ({ ...prev, [svc.id]: true }))
                        }
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full bg-[#0B1F3A] text-white flex flex-col items-center justify-center p-6">
                        <Icon className="w-10 h-10 text-orange-400 mb-2" />
                        <p className="font-bold text-lg">{svc.code}</p>
                      </div>
                    )}
                  </div>

                  <div className="p-5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold text-orange-600">{svc.code}</span>
                      <span className="text-xs text-slate-500 font-medium tabular-nums">
                        Mulai {formatRupiah(rule.baseFare)}
                      </span>
                    </div>
                    <h3 className="text-lg font-bold text-[#0B1F3A]">{svc.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{svc.description}</p>
                  </div>
                </div>

                <div className="px-5 pb-5 pt-2 space-y-3 border-t border-slate-100">
                  <div className="text-[11px] text-slate-500 space-y-1 tabular-nums">
                    <p>
                      Tarif awal: {formatRupiah(rule.baseFare)} ({rule.baseDistanceKm} km pertama)
                    </p>
                    <p>Km berikutnya: {formatRupiah(rule.perKmRate)} / km</p>
                    {svc.pricingModel === 'distance_wait' && (
                      <p>Tunggu gratis warung: {rule.freeWaitMinutes} menit</p>
                    )}
                    {(svc.pricingModel === 'weight' || rule.perKgRate > 0) && (
                      <p>Tarif barang: {formatRupiah(rule.perKgRate)} / kg</p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onStartOrder(svc.id)}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl bg-[#0B1F3A] hover:bg-[#122E54] text-white text-xs font-bold transition-colors"
                  >
                    Pesan {svc.code}
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Keunggulan & Cakupan Wilayah */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-[#0B1F3A] text-white rounded-2xl p-6 space-y-5">
          <div className="flex items-center gap-2 text-orange-400 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            <span>Standar Keamanan & Privasi</span>
          </div>
          <h3 className="text-xl font-bold leading-snug">
            Transparan untuk Pelanggan, Aman bagi Mitra Driver
          </h3>
          <ul className="space-y-3 text-xs text-slate-300 leading-relaxed">
            <li className="flex items-start gap-2.5">
              <MapPin className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <span>
                Rute dan jarak jalan dihitung terlebih dahulu melalui peta sebelum harga ditampilkan dan disetujui.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <Clock className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <span>
                Status pesanan diperbarui secara langsung dalam 7 tahap hingga struk digital diterbitkan otomatis.
              </span>
            </li>
            <li className="flex items-start gap-2.5">
              <ShieldCheck className="w-4 h-4 text-orange-400 shrink-0 mt-0.5" />
              <span>
                Nomor WhatsApp dan alamat lengkap Anda hanya dibagikan kepada driver yang resmi menerima pesanan tersebut.
              </span>
            </li>
          </ul>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-lg font-bold text-[#0B1F3A]">
                Wilayah Operasional Aktif ({activeDistricts.length} Kecamatan)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {operationalAreas.regency}, {operationalAreas.province} · Jarak maksimal{' '}
                <span className="tabular-nums">{operationalAreas.maxDistanceKm} km</span>
              </p>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5 text-xs">
            {activeDistricts.map((d) => (
              <div
                key={d.id}
                className="px-3 py-2.5 rounded-xl bg-slate-50 border border-slate-200/80 text-[#0B1F3A] font-medium flex items-center gap-2"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-orange-500 shrink-0" />
                <span className="truncate">{d.name}</span>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
