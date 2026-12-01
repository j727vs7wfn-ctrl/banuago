import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  DollarSign,
  MapPin,
  Navigation,
  PhoneCall,
  Power,
  ShieldAlert,
  Wallet,
  X,
} from 'lucide-react';
import { TANAH_BUMBU_DISTRICTS } from '../data/tanahBumbu.ts';
import { formatRupiah, ORDER_STATUS_LABELS } from '../lib/pricing.ts';
import {
  acceptOrderAtomic,
  completeOrderWithReceipt,
  confirmCashPaymentByDriver,
  getDriverPrivateInfo,
  getOrderPrivateContact,
  reportFoodOutOfStock,
  subscribeOrderItems,
  toggleDriverOnline,
  updateDriverOrderProgress,
} from '../services/firestoreService.ts';
import type {
  DriverRecord,
  OrderItemRecord,
  OrderPrivateContact,
  OrderRecord,
  PricingRule,
} from '../types/banuago.ts';

interface DriverDashboardProps {
  driver: DriverRecord | null;
  availableOrders: OrderRecord[];
  myOrders: OrderRecord[];
  pricingRules: Record<string, PricingRule>;
}

function DriverOrderItems({ orderId }: { orderId: string }) {
  const [items, setItems] = useState<OrderItemRecord[]>([]);
  useEffect(() => subscribeOrderItems(orderId, setItems), [orderId]);
  if (items.length === 0) return null;
  return (
    <div className="p-3 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1.5">
      <p className="text-xs font-bold text-[#0B1F3A]">Daftar Pesanan Item:</p>
      {items.map((it) => (
        <div key={it.id} className="flex items-center justify-between text-xs text-slate-700">
          <span>
            {it.quantity}× {it.itemName}
            {it.weightKg ? ` (${it.weightKg} kg)` : ''}
            {it.unitNote ? ` — ${it.unitNote}` : ''}
          </span>
          {it.photoName && <span className="text-[11px] text-slate-500">Foto: {it.photoName}</span>}
        </div>
      ))}
    </div>
  );
}

export function DriverDashboard({
  driver,
  availableOrders,
  myOrders,
  pricingRules,
}: DriverDashboardProps) {
  const [tab, setTab] = useState<'tersedia' | 'aktif' | 'penghasilan'>('tersedia');
  const [district, setDistrict] = useState(
    driver?.currentDistrict || TANAH_BUMBU_DISTRICTS[0].name
  );
  const [driverWa, setDriverWa] = useState('');
  const [dismissedIds, setDismissedIds] = useState<Record<string, boolean>>({});
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [privateContacts, setPrivateContacts] = useState<Record<string, OrderPrivateContact | null>>({});
  const [waitInputs, setWaitInputs] = useState<Record<string, number>>({});
  const [foodIssueText, setFoodIssueText] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!driver) return;
    void getDriverPrivateInfo(driver.uid).then((info) => {
      if (info?.whatsappNumber) setDriverWa(info.whatsappNumber);
    });
  }, [driver]);

  const activeJobOrders = myOrders.filter(
    (o) => o.status !== 'selesai' && o.status !== 'dibatalkan'
  );
  const completedJobs = myOrders.filter((o) => o.status === 'selesai');

  useEffect(() => {
    for (const order of activeJobOrders) {
      if (!(order.id in privateContacts)) {
        void getOrderPrivateContact(order.id).then((contact) => {
          setPrivateContacts((prev) => ({ ...prev, [order.id]: contact }));
        });
      }
    }
  }, [activeJobOrders, privateContacts]);

  if (!driver) {
    return (
      <section className="max-w-3xl mx-auto px-4 py-12">
        <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center">
          <p className="text-sm text-slate-600">
            Silakan masuk menggunakan akun Driver terdaftar untuk mengakses Dashboard Driver.
          </p>
        </div>
      </section>
    );
  }

  const visibleAvailable = availableOrders.filter((o) => !dismissedIds[o.id]);

  const handleToggleOnline = async () => {
    setErrorMsg(null);
    if (!driver.isVerified) {
      setErrorMsg('Akun driver Anda masih menunggu verifikasi Admin sebelum dapat online.');
      return;
    }
    if (driver.isSuspended) {
      setErrorMsg('Akun driver sedang dibekukan oleh Admin.');
      return;
    }
    const distObj =
      TANAH_BUMBU_DISTRICTS.find((d) => d.name === district) || TANAH_BUMBU_DISTRICTS[0];
    try {
      await toggleDriverOnline(
        driver.uid,
        !driver.isOnline,
        district,
        distObj.lat,
        distObj.lng,
        activeJobOrders[0]?.id || null
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal mengubah status online.');
    }
  };

  const handleAccept = async (order: OrderRecord) => {
    setErrorMsg(null);
    setBusyId(order.id);
    try {
      await acceptOrderAtomic({
        orderId: order.id,
        driver,
        driverWhatsapp: driverWa || '081200000000',
      });
      setTab('aktif');
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Gagal mengambil pesanan. Kemungkinan sudah diambil driver lain.'
      );
    } finally {
      setBusyId(null);
    }
  };

  const contactWhatsapp = (wa?: string) => {
    if (!wa) return;
    const digits = wa.replace(/\D/g, '');
    const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    window.location.href = `https://wa.me/${intl}`;
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Driver & Saklar Online/Offline */}
      <div className="bg-[#0B1F3A] text-white rounded-2xl p-5 sm:p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <p className="text-xs text-slate-300">Dashboard Mitra Driver BANUAGO</p>
          <h2 className="text-xl sm:text-2xl font-bold mt-0.5">{driver.fullName}</h2>
          <p className="text-xs text-slate-300 mt-1">
            {driver.vehicleBrand} · {driver.plateNumber} ·{' '}
            {driver.isVerified ? 'Akun Terverifikasi' : 'Menunggu Verifikasi Admin'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <select
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
            aria-label="Kecamatan Mangkal"
            className="px-3 py-2 text-xs font-medium bg-white/10 border border-white/20 rounded-xl text-white focus:outline-none"
          >
            {TANAH_BUMBU_DISTRICTS.map((d) => (
              <option key={d.id} value={d.name} className="text-slate-900">
                {d.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void handleToggleOnline()}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-xs font-bold transition-colors whitespace-nowrap ${
              driver.isOnline
                ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                : 'bg-orange-600 text-white hover:bg-orange-700'
            }`}
          >
            <Power className="w-4 h-4" />
            {driver.isOnline ? 'Status: ONLINE (Siap Terima)' : 'Status: OFFLINE (Klik untuk Online)'}
          </button>
        </div>
      </div>

      {!driver.isVerified && (
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <ShieldAlert className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            Akun driver Anda sudah terdaftar, namun menunggu verifikasi dari Admin BANUAGO agar dapat mengaktifkan status Online dan mengambil pesanan.
          </span>
        </div>
      )}

      {errorMsg && (
        <div className="p-3.5 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
          {errorMsg}
        </div>
      )}

      {/* Ringkasan Penghasilan */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Total Penghasilan Bersih</p>
          <p className="text-2xl font-extrabold font-mono text-[#0B1F3A] tabular-nums mt-1">
            {formatRupiah(driver.totalEarnings || 0)}
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Pekerjaan Selesai</p>
          <p className="text-2xl font-extrabold font-mono text-orange-600 tabular-nums mt-1">
            {driver.totalTrips || completedJobs.length} Trip
          </p>
        </div>
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <p className="text-xs text-slate-500">Pesanan Aktif Saat Ini</p>
          <p className="text-2xl font-extrabold font-mono text-slate-800 tabular-nums mt-1">
            {activeJobOrders.length}
          </p>
        </div>
      </div>

      {/* Tab Navigasi Driver */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setTab('tersedia')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'tersedia' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Pesanan Tersedia ({visibleAvailable.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('aktif')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'aktif' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Sedang Dikerjakan ({activeJobOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setTab('penghasilan')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            tab === 'penghasilan' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Riwayat & Penghasilan ({completedJobs.length})
        </button>
      </div>

      {/* Tab 1: Pesanan Tersedia */}
      {tab === 'tersedia' && (
        <div className="space-y-4">
          {!driver.isOnline ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-600">
              Aktifkan status <strong>ONLINE</strong> di atas untuk melihat dan menerima pesanan masuk secara langsung.
            </div>
          ) : visibleAvailable.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Belum ada pesanan baru yang menunggu driver saat ini.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {visibleAvailable.map((order) => (
                <div
                  key={order.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
                >
                  <div className="flex items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <span className="text-xs font-bold text-orange-600">{order.serviceName}</span>
                      <p className="font-mono text-xs text-slate-500 mt-0.5">{order.orderNumber}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-lg font-extrabold font-mono text-[#0B1F3A] tabular-nums">
                        {formatRupiah(order.totalFare)}
                      </p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        Jarak: {order.distanceKm.toFixed(2)} km
                      </p>
                    </div>
                  </div>

                  <div className="space-y-2 text-xs text-slate-700">
                    <div className="flex items-start gap-2">
                      <MapPin className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" />
                      <span>
                        <strong>Jemput:</strong> {order.pickupLabel}
                      </span>
                    </div>
                    <div className="flex items-start gap-2">
                      <Navigation className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                      <span>
                        <strong>Tujuan:</strong> {order.destinationLabel}
                      </span>
                    </div>
                    {order.warungName && (
                      <p>
                        <strong>Warung:</strong> {order.warungName}
                      </p>
                    )}
                    {order.weightKg ? (
                      <p>
                        <strong>Berat Barang:</strong> {order.weightKg} kg
                      </p>
                    ) : null}
                  </div>

                  <div className="flex gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() =>
                        setDismissedIds((prev) => ({ ...prev, [order.id]: true }))
                      }
                      className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs font-semibold text-slate-600 hover:bg-slate-50 inline-flex items-center gap-1"
                    >
                      <X className="w-3.5 h-3.5" />
                      Tolak
                    </button>
                    <button
                      type="button"
                      disabled={busyId === order.id}
                      onClick={() => void handleAccept(order)}
                      className="flex-1 py-2.5 px-4 rounded-xl bg-orange-600 text-white text-xs font-bold hover:bg-orange-700 transition-colors disabled:opacity-50"
                    >
                      {busyId === order.id ? 'Memproses...' : 'Terima Pesanan Sekarang'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Pesanan Aktif Saya */}
      {tab === 'aktif' && (
        <div className="space-y-4">
          {activeJobOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-sm text-slate-500">
              Anda tidak memiliki pesanan yang sedang dikerjakan.
            </div>
          ) : (
            activeJobOrders.map((order) => {
              const contact = privateContacts[order.id];
              const rule = pricingRules[order.serviceId];
              const currentWait = waitInputs[order.id] ?? order.waitMinutes ?? 0;

              return (
                <div
                  key={order.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <span className="text-xs font-bold text-orange-600">
                        {order.serviceName} · {order.orderNumber}
                      </span>
                      <h3 className="text-lg font-bold text-[#0B1F3A] mt-0.5">
                        Status: {ORDER_STATUS_LABELS[order.status]}
                      </h3>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total Tagihan Pelanggan</p>
                      <p className="text-xl font-extrabold font-mono text-[#0B1F3A] tabular-nums">
                        {formatRupiah(order.totalFare)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2 text-xs text-slate-700">
                      <p>
                        <strong>Pelanggan:</strong> {order.customerName}
                      </p>
                      <p>
                        <strong>Alamat Jemput Lengkap:</strong>{' '}
                        {contact?.pickupFullAddress || order.pickupLabel}
                      </p>
                      <p>
                        <strong>Alamat Tujuan Lengkap:</strong>{' '}
                        {contact?.destinationFullAddress || order.destinationLabel}
                      </p>
                      {order.warungName && (
                        <p>
                          <strong>Warung:</strong> {order.warungName}
                        </p>
                      )}
                      {order.notes && (
                        <p className="text-slate-500">
                          <strong>Catatan:</strong> {order.notes}
                        </p>
                      )}

                      {contact?.customerWhatsapp && (
                        <button
                          type="button"
                          onClick={() => contactWhatsapp(contact.customerWhatsapp)}
                          className="mt-2 inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                        >
                          <PhoneCall className="w-3.5 h-3.5" />
                          Hubungi Pelanggan ({contact.customerWhatsapp})
                        </button>
                      )}

                      <DriverOrderItems orderId={order.id} />
                    </div>

                    {/* Kontrol Status & Waktu Tunggu */}
                    <div className="space-y-3 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
                      {order.serviceCode === 'FOOD' && (
                        <div className="space-y-2 pb-3 border-b border-slate-200">
                          <label className="block text-xs font-semibold text-slate-700">
                            Waktu Tunggu di Warung (Menit) — Gratis {rule?.freeWaitMinutes ?? 10} mnt
                          </label>
                          <input
                            type="number"
                            min={0}
                            value={currentWait}
                            onChange={(e) =>
                              setWaitInputs((prev) => ({
                                ...prev,
                                [order.id]: Math.max(0, Number(e.target.value) || 0),
                              }))
                            }
                            className="w-32 px-3 py-1.5 text-sm bg-white border border-slate-200 rounded-lg tabular-nums"
                          />

                          <div className="pt-2 space-y-1.5">
                            <p className="text-xs font-semibold text-amber-900">
                              Laporkan Makanan Habis ke Pelanggan:
                            </p>
                            <div className="flex gap-2">
                              <input
                                type="text"
                                value={foodIssueText[order.id] || ''}
                                onChange={(e) =>
                                  setFoodIssueText((prev) => ({
                                    ...prev,
                                    [order.id]: e.target.value,
                                  }))
                                }
                                placeholder="Contoh: Ayam bakar habis, sisa ayam goreng..."
                                className="flex-1 px-3 py-1.5 text-xs bg-white border border-slate-200 rounded-lg"
                              />
                              <button
                                type="button"
                                onClick={() =>
                                  void reportFoodOutOfStock(
                                    order,
                                    foodIssueText[order.id] || 'Menu pesanan habis, mohon pilih pengganti.'
                                  )
                                }
                                className="px-3 py-1.5 rounded-lg bg-amber-600 text-white text-xs font-semibold hover:bg-amber-700 whitespace-nowrap"
                              >
                                Lapor Habis
                              </button>
                            </div>
                            {order.foodAlertStatus === 'waiting_customer' && (
                              <p className="text-[11px] text-amber-700 font-medium flex items-center gap-1">
                                <AlertTriangle className="w-3.5 h-3.5" />
                                Menunggu pilihan pelanggan...
                              </p>
                            )}
                            {order.foodAlertStatus === 'resolved' && order.foodAlertChoice && (
                              <p className="text-[11px] text-emerald-700 font-semibold">
                                Keputusan Pelanggan: {order.foodAlertChoice}
                              </p>
                            )}
                          </div>
                        </div>
                      )}

                      <p className="text-xs font-semibold text-slate-700">Perbarui Status Pesanan</p>
                      <div className="flex flex-wrap gap-2">
                        {order.status === 'diterima_driver' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateDriverOrderProgress({
                                order,
                                nextStatus: 'menuju_lokasi',
                                waitMinutes: currentWait,
                                rule,
                              })
                            }
                            className="px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54]"
                          >
                            Menuju Lokasi
                          </button>
                        )}
                        {(order.status === 'diterima_driver' || order.status === 'menuju_lokasi') && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateDriverOrderProgress({
                                order,
                                nextStatus: 'tiba_di_lokasi',
                                waitMinutes: currentWait,
                                rule,
                              })
                            }
                            className="px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54]"
                          >
                            Tiba di Lokasi
                          </button>
                        )}
                        {order.status !== 'sedang_dikerjakan' && (
                          <button
                            type="button"
                            onClick={() =>
                              void updateDriverOrderProgress({
                                order,
                                nextStatus: 'sedang_dikerjakan',
                                waitMinutes: currentWait,
                                rule,
                              })
                            }
                            className="px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54]"
                          >
                            Sedang Dikerjakan
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() =>
                            void completeOrderWithReceipt({
                              order,
                              driver,
                              waitMinutes: currentWait,
                              rule,
                              markPaidNow: true,
                              customerWhatsapp: contact?.customerWhatsapp,
                            })
                          }
                          className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold hover:bg-emerald-700 inline-flex items-center gap-1.5"
                        >
                          <CheckCircle2 className="w-4 h-4" />
                          Selesaikan & Terima Tunai
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            void completeOrderWithReceipt({
                              order,
                              driver,
                              waitMinutes: currentWait,
                              rule,
                              markPaidNow: false,
                              customerWhatsapp: contact?.customerWhatsapp,
                            })
                          }
                          className="px-3.5 py-2 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold hover:bg-white"
                        >
                          Selesai (Belum Dibayar)
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Tab 3: Riwayat Pekerjaan & Penghasilan */}
      {tab === 'penghasilan' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
          {completedJobs.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">
              Belum ada pekerjaan yang diselesaikan.
            </div>
          ) : (
            completedJobs.map((job) => (
              <div
                key={job.id}
                className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div>
                  <div className="flex items-center gap-2 text-xs text-slate-500">
                    <span className="font-mono font-semibold text-[#0B1F3A]">{job.orderNumber}</span>
                    <span>·</span>
                    <span>{job.serviceName}</span>
                    <span>·</span>
                    <span className="tabular-nums">{job.distanceKm.toFixed(2)} km</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {job.pickupLabel} → {job.destinationLabel}
                  </p>
                  <p className="text-xs text-slate-500">
                    Status Bayar:{' '}
                    <strong
                      className={
                        job.paymentStatus === 'sudah_dibayar' ? 'text-emerald-700' : 'text-amber-700'
                      }
                    >
                      {job.paymentStatus === 'sudah_dibayar' ? 'Sudah Dibayar' : 'Belum Dibayar'}
                    </strong>
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <div className="text-right">
                    <p className="text-xs text-slate-500">Pendapatan Driver</p>
                    <p className="text-base font-bold font-mono text-emerald-700 tabular-nums">
                      {formatRupiah(job.driverShare || job.totalFare)}
                    </p>
                  </div>
                  {job.paymentStatus === 'belum_dibayar' && (
                    <button
                      type="button"
                      onClick={() => void confirmCashPaymentByDriver(job)}
                      className="px-3 py-2 rounded-xl bg-orange-600 text-white text-xs font-semibold hover:bg-orange-700 inline-flex items-center gap-1"
                    >
                      <Wallet className="w-3.5 h-3.5" />
                      Konfirmasi Bayar
                    </button>
                  )}
                </div>
              </div>
            ))
          )}
        </div>
      )}
    </section>
  );
}
