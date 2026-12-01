import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Bell,
  CheckCircle2,
  Clock,
  FileText,
  MapPin,
  Navigation,
  PhoneCall,
  XCircle,
} from 'lucide-react';
import { formatRupiah, ORDER_STATUS_LABELS, ORDER_STATUS_STEPS } from '../lib/pricing.ts';
import {
  cancelOrderByCustomer,
  getOrderPrivateContact,
  markNotificationRead,
  respondToFoodAlert,
  subscribeOrderItems,
} from '../services/firestoreService.ts';
import type {
  CustomerRecord,
  NotificationRecord,
  OrderItemRecord,
  OrderPrivateContact,
  OrderRecord,
  ReceiptRecord,
} from '../types/banuago.ts';
import { ReceiptModal } from './ReceiptModal.tsx';

interface CustomerDashboardProps {
  customer: CustomerRecord | null;
  orders: OrderRecord[];
  receipts: ReceiptRecord[];
  notifications: NotificationRecord[];
  onCreateNewOrder: () => void;
}

function OrderItemsList({ orderId }: { orderId: string }) {
  const [items, setItems] = useState<OrderItemRecord[]>([]);
  useEffect(() => subscribeOrderItems(orderId, setItems), [orderId]);
  if (items.length === 0) return null;
  return (
    <div className="mt-3 pt-3 border-t border-slate-100 space-y-1">
      <p className="text-[11px] font-semibold text-slate-500">Daftar Item:</p>
      {items.map((it) => (
        <div key={it.id} className="flex items-center justify-between text-xs text-slate-700">
          <span>
            {it.quantity}× {it.itemName}
            {it.unitNote ? ` (${it.unitNote})` : ''}
          </span>
          {!it.isAvailable && <span className="text-amber-700 font-semibold">Stok habis</span>}
        </div>
      ))}
    </div>
  );
}

export function CustomerDashboard({
  customer,
  orders,
  receipts,
  notifications,
  onCreateNewOrder,
}: CustomerDashboardProps) {
  const [activeTab, setActiveTab] = useState<'aktif' | 'riwayat' | 'notifikasi'>('aktif');
  const [selectedReceipt, setSelectedReceipt] = useState<ReceiptRecord | null>(null);
  const [driverContacts, setDriverContacts] = useState<Record<string, OrderPrivateContact | null>>({});
  const [foodChoiceText, setFoodChoiceText] = useState<Record<string, string>>({});
  const [foodNewWarung, setFoodNewWarung] = useState<Record<string, string>>({});
  const [busyOrderId, setBusyOrderId] = useState<string | null>(null);

  const activeOrders = orders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan');
  const historyOrders = orders.filter((o) => o.status === 'selesai' || o.status === 'dibatalkan');

  useEffect(() => {
    for (const order of activeOrders) {
      if (order.driverUid && !(order.id in driverContacts)) {
        void getOrderPrivateContact(order.id).then((contact) => {
          setDriverContacts((prev) => ({ ...prev, [order.id]: contact }));
        });
      }
    }
  }, [activeOrders, driverContacts]);

  const handleCallDriverWa = (waRaw?: string) => {
    if (!waRaw) return;
    const digits = waRaw.replace(/\D/g, '');
    const intl = digits.startsWith('0') ? `62${digits.slice(1)}` : digits;
    window.location.href = `https://wa.me/${intl}`;
  };

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      {/* Header Profil Pelanggan */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-600">Dashboard Pelanggan</p>
          <h2 className="text-xl sm:text-2xl font-bold text-[#0B1F3A] mt-0.5">
            Halo, {customer?.fullName || 'Pelanggan BANUAGO'}
          </h2>
          <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500 mt-1">
            <span>Kanal: {customer?.preferredChannel?.toUpperCase() || 'GOOGLE'}</span>
            <span aria-hidden="true">·</span>
            <span>{customer?.district || 'Kabupaten Tanah Bumbu'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{orders.length} Total Pesanan</span>
          </div>
        </div>
        <button
          type="button"
          onClick={onCreateNewOrder}
          className="px-5 py-2.5 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors whitespace-nowrap shrink-0"
        >
          Buat Pesanan Baru
        </button>
      </div>

      {/* Tab Navigasi */}
      <div className="inline-flex items-center gap-1 p-1 bg-slate-100 rounded-xl">
        <button
          type="button"
          onClick={() => setActiveTab('aktif')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'aktif' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Pesanan Aktif ({activeOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('riwayat')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'riwayat' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Riwayat & Struk ({historyOrders.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('notifikasi')}
          className={`px-4 py-2 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap ${
            activeTab === 'notifikasi' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
          }`}
        >
          Notifikasi ({notifications.filter((n) => !n.isRead).length})
        </button>
      </div>

      {/* Pesanan Aktif */}
      {activeTab === 'aktif' && (
        <div className="space-y-4">
          {activeOrders.length === 0 ? (
            <div className="bg-white border border-slate-200 rounded-2xl p-10 text-center space-y-3">
              <Clock className="w-9 h-9 text-slate-300 mx-auto" />
              <p className="text-sm font-semibold text-slate-800">Belum ada pesanan aktif</p>
              <p className="text-xs text-slate-500">
                Pesan layanan BIKE, FOOD, atau JASTIP sekarang dan pantau pergerakannya secara langsung di sini.
              </p>
            </div>
          ) : (
            activeOrders.map((order) => {
              const stepIdx = ORDER_STATUS_STEPS.indexOf(order.status);
              const contact = driverContacts[order.id];
              return (
                <div
                  key={order.id}
                  className="bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-100">
                    <div>
                      <div className="flex items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0B1F3A]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.serviceName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{order.distanceKm.toFixed(2)} km</span>
                      </div>
                      <h3 className="text-base font-bold text-slate-900 mt-1">
                        {ORDER_STATUS_LABELS[order.status]}
                      </h3>
                    </div>
                    <div className="text-right">
                      <p className="text-xs text-slate-500">Total Estimasi</p>
                      <p className="text-lg font-extrabold font-mono text-orange-600 tabular-nums">
                        {formatRupiah(order.totalFare)}
                      </p>
                    </div>
                  </div>

                  {/* Stepper Progres 6 Langkah Menuju Selesai */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
                    {ORDER_STATUS_STEPS.map((st, idx) => {
                      const done = idx <= stepIdx;
                      return (
                        <div key={st} className="space-y-1">
                          <div
                            className={`h-1.5 rounded-full transition-colors ${
                              done ? 'bg-orange-600' : 'bg-slate-200'
                            }`}
                          />
                          <p
                            className={`text-[11px] leading-tight ${
                              done ? 'font-semibold text-[#0B1F3A]' : 'text-slate-400'
                            }`}
                          >
                            {ORDER_STATUS_LABELS[st]}
                          </p>
                        </div>
                      );
                    })}
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
                    <div className="space-y-1.5 text-xs">
                      <div className="flex items-start gap-2 text-slate-700">
                        <MapPin className="w-4 h-4 text-[#0B1F3A] shrink-0 mt-0.5" />
                        <span>
                          <strong>Jemput:</strong> {order.pickupLabel}
                        </span>
                      </div>
                      <div className="flex items-start gap-2 text-slate-700">
                        <Navigation className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                        <span>
                          <strong>Tujuan:</strong> {order.destinationLabel}
                        </span>
                      </div>
                      {order.warungName && (
                        <p className="text-slate-700">
                          <strong>Warung:</strong> {order.warungName}
                        </p>
                      )}
                      {order.notes && <p className="text-slate-500">Catatan: {order.notes}</p>}
                      <OrderItemsList orderId={order.id} />
                    </div>

                    {/* Informasi Driver & Kontak */}
                    <div className="bg-slate-50 rounded-xl p-4 border border-slate-200/80 space-y-3">
                      {order.driverUid ? (
                        <>
                          <div className="flex items-center justify-between">
                            <div>
                              <p className="text-[11px] text-slate-500">Driver Menangani</p>
                              <p className="text-sm font-bold text-[#0B1F3A]">{order.driverName}</p>
                              <p className="text-xs text-slate-600">
                                {order.driverVehicle} · {order.driverPlate}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCallDriverWa(contact?.driverWhatsapp)}
                              disabled={!contact?.driverWhatsapp}
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 transition-colors disabled:opacity-50"
                            >
                              <PhoneCall className="w-3.5 h-3.5" />
                              Hubungi Driver
                            </button>
                          </div>
                          {contact?.driverWhatsapp && (
                            <p className="text-[11px] text-slate-500 font-mono">
                              WA Driver: {contact.driverWhatsapp}
                            </p>
                          )}
                        </>
                      ) : (
                        <p className="text-xs text-slate-600">
                          Sedang mencarikan driver online BANUAGO di Kabupaten Tanah Bumbu...
                        </p>
                      )}

                      <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                        <span className="text-slate-600">
                          Pembayaran: <strong>Tunai ke Driver</strong>
                        </span>
                        <span className="font-semibold text-amber-700">
                          {order.paymentStatus === 'sudah_dibayar' ? 'Sudah Dibayar' : 'Belum Dibayar'}
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Peringatan FOOD Habis dari Driver */}
                  {order.foodAlertStatus === 'waiting_customer' && (
                    <div className="p-4 rounded-xl bg-amber-50 border border-amber-300 space-y-3">
                      <div className="flex items-start gap-2 text-amber-950">
                        <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                        <div>
                          <p className="text-sm font-bold">Driver Menunggu Keputusan Anda</p>
                          <p className="text-xs mt-0.5">{order.foodAlertMessage}</p>
                        </div>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={foodNewWarung[order.id] || ''}
                          onChange={(e) =>
                            setFoodNewWarung((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Nama warung pengganti (jika pindah warung)"
                          className="px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none"
                        />
                        <input
                          type="text"
                          value={foodChoiceText[order.id] || ''}
                          onChange={(e) =>
                            setFoodChoiceText((prev) => ({ ...prev, [order.id]: e.target.value }))
                          }
                          placeholder="Keputusan menu pengganti Anda..."
                          className="px-3 py-2 text-xs bg-white border border-amber-300 rounded-lg focus:outline-none"
                        />
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            try {
                              await respondToFoodAlert({
                                order,
                                choiceText:
                                  foodChoiceText[order.id] ||
                                  (foodNewWarung[order.id]
                                    ? `Pindah ke ${foodNewWarung[order.id]}`
                                    : 'Lanjutkan menu pengganti yang tersedia'),
                                newWarungName: foodNewWarung[order.id],
                                cancelOrder: false,
                              });
                            } finally {
                              setBusyOrderId(null);
                            }
                          }}
                          className="px-4 py-2 rounded-lg bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54]"
                        >
                          Lanjutkan Pilihan Ini
                        </button>
                        <button
                          type="button"
                          disabled={busyOrderId === order.id}
                          onClick={async () => {
                            setBusyOrderId(order.id);
                            try {
                              await respondToFoodAlert({
                                order,
                                choiceText: 'Batalkan pesanan karena makanan habis',
                                cancelOrder: true,
                              });
                            } finally {
                              setBusyOrderId(null);
                            }
                          }}
                          className="px-4 py-2 rounded-lg border border-red-300 text-red-700 text-xs font-semibold hover:bg-red-50"
                        >
                          Batalkan Pesanan
                        </button>
                      </div>
                    </div>
                  )}

                  {(order.status === 'menunggu_driver' || order.status === 'diterima_driver') && (
                    <div className="flex justify-end">
                      <button
                        type="button"
                        disabled={busyOrderId === order.id}
                        onClick={async () => {
                          setBusyOrderId(order.id);
                          try {
                            await cancelOrderByCustomer(order, 'Dibatalkan oleh pelanggan');
                          } finally {
                            setBusyOrderId(null);
                          }
                        }}
                        className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-red-200 text-red-700 text-xs font-semibold hover:bg-red-50 transition-colors"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Batalkan Pesanan
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>
      )}

      {/* Riwayat & Struk Digital */}
      {activeTab === 'riwayat' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
          {historyOrders.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada riwayat pesanan selesai atau dibatalkan.
            </div>
          ) : (
            <div className="divide-y divide-slate-100">
              {historyOrders.map((order) => {
                const receipt = receipts.find((r) => r.orderId === order.id);
                return (
                  <div
                    key={order.id}
                    className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-slate-50/70 transition-colors"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
                        <span className="font-mono font-semibold text-[#0B1F3A]">
                          {order.orderNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{order.serviceName}</span>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`font-semibold ${
                            order.status === 'selesai' ? 'text-emerald-700' : 'text-red-600'
                          }`}
                        >
                          {ORDER_STATUS_LABELS[order.status]}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-slate-900">
                        {order.pickupLabel} → {order.destinationLabel}
                      </p>
                      <p className="text-xs text-slate-500">
                        Pembayaran: {order.paymentMethod === 'tunai' ? 'Tunai' : 'Digital'} ·{' '}
                        {order.paymentStatus === 'sudah_dibayar' ? 'Sudah Dibayar' : 'Belum Dibayar'}
                      </p>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-4">
                      <div className="text-right">
                        <p className="text-base font-bold font-mono text-[#0B1F3A] tabular-nums">
                          {formatRupiah(order.totalFare)}
                        </p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {order.distanceKm.toFixed(2)} km
                        </p>
                      </div>
                      {receipt && (
                        <button
                          type="button"
                          onClick={() => setSelectedReceipt(receipt)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] transition-colors whitespace-nowrap"
                        >
                          <FileText className="w-3.5 h-3.5" />
                          Struk Digital
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Notifikasi dalam Website */}
      {activeTab === 'notifikasi' && (
        <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden divide-y divide-slate-100">
          {notifications.length === 0 ? (
            <div className="p-10 text-center text-sm text-slate-500">
              Belum ada notifikasi pesanan.
            </div>
          ) : (
            notifications.map((n) => (
              <div
                key={n.id}
                onClick={() => void markNotificationRead(n.id)}
                className={`p-4 flex items-start gap-3 cursor-pointer transition-colors ${
                  n.isRead ? 'bg-white' : 'bg-orange-50/40'
                }`}
              >
                <Bell className="w-4 h-4 text-orange-600 shrink-0 mt-0.5" />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold text-[#0B1F3A]">{n.title}</p>
                    {!n.isRead && (
                      <span className="text-[10px] font-semibold text-orange-600">Baru</span>
                    )}
                  </div>
                  <p className="text-xs text-slate-600 mt-0.5">{n.message}</p>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      <ReceiptModal receipt={selectedReceipt} onClose={() => setSelectedReceipt(null)} />
    </section>
  );
}
