import React, { useMemo, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  CreditCard,
  Database,
  DollarSign,
  FileText,
  Globe,
  Layers,
  Map as MapIcon,
  Plus,
  RefreshCw,
  Save,
  Settings,
  ShieldCheck,
  Users,
} from 'lucide-react';
import { DEFAULT_PRICING_RULES, TANAH_BUMBU_DISTRICTS } from '../data/tanahBumbu.ts';
import { formatRupiah, ORDER_STATUS_LABELS, ORDER_STATUS_STEPS } from '../lib/pricing.ts';
import {
  adminSaveOperationalAreas,
  adminSavePricingRule,
  adminSaveService,
  adminSaveSiteConfig,
  adminToggleCustomerBlock,
  adminUpdateDriverStatus,
  adminUpdateOrderStatus,
  adminVerifyOrderPayment,
  seedDefaultAdminData,
} from '../services/firestoreService.ts';
import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  CustomerRecord,
  DriverRecord,
  IntegrationStatus,
  OrderRecord,
  OrderStatus,
  PricingModel,
  PricingRule,
  ReceiptRecord,
  ServiceCategory,
  ServiceItem,
  TransactionRecord,
  WeightRoundingMode,
} from '../types/banuago.ts';
import { ReceiptModal } from './ReceiptModal.tsx';

interface AdminDashboardProps {
  orders: OrderRecord[];
  customers: CustomerRecord[];
  drivers: DriverRecord[];
  transactions: TransactionRecord[];
  receipts: ReceiptRecord[];
  services: ServiceItem[];
  pricingRules: Record<string, PricingRule>;
  siteConfig: AdminSettingSiteConfig;
  operationalAreas: AdminSettingOperationalAreas;
  integrationStatus: IntegrationStatus | null;
}

type AdminTab = 'ringkasan' | 'tarif' | 'pengguna' | 'wilayah' | 'pengaturan';

export function AdminDashboard({
  orders,
  customers,
  drivers,
  transactions,
  receipts,
  services,
  pricingRules,
  siteConfig,
  operationalAreas,
  integrationStatus,
}: AdminDashboardProps) {
  const [tab, setTab] = useState<AdminTab>('ringkasan');
  const [orderFilter, setOrderFilter] = useState<'semua' | 'aktif' | 'selesai' | 'dibatalkan'>('semua');
  const [feedback, setFeedback] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<ReceiptRecord | null>(null);

  // Editable pricing state synced lazily per service
  const [ruleDrafts, setRuleDrafts] = useState<Record<string, PricingRule>>({});
  const getRuleDraft = (serviceId: string): PricingRule =>
    ruleDrafts[serviceId] ||
    pricingRules[serviceId] ||
    DEFAULT_PRICING_RULES[serviceId] || {
      serviceId,
      baseFare: 15000,
      baseDistanceKm: 3,
      perKmRate: 3500,
      freeWaitMinutes: 0,
      waitFeePerBlock: 0,
      waitBlockMinutes: 5,
      perKgRate: 0,
      weightRoundingMode: 'ceil',
      minFare: 15000,
      driverCommissionPct: 85,
    };

  const updateRuleField = (serviceId: string, patch: Partial<PricingRule>) => {
    const base = getRuleDraft(serviceId);
    setRuleDrafts((prev) => ({
      ...prev,
      [serviceId]: { ...base, ...patch },
    }));
  };

  // New / Edit Service Form
  const [newSvcCode, setNewSvcCode] = useState('');
  const [newSvcName, setNewSvcName] = useState('');
  const [newSvcTagline, setNewSvcTagline] = useState('');
  const [newSvcDesc, setNewSvcDesc] = useState('');
  const [newSvcCategory, setNewSvcCategory] = useState<ServiceCategory>('custom');
  const [newSvcPricingModel, setNewSvcPricingModel] = useState<PricingModel>('distance');
  const [newSvcFields, setNewSvcFields] = useState('');
  const [newSvcBaseFare, setNewSvcBaseFare] = useState(15000);
  const [newSvcPerKm, setNewSvcPerKm] = useState(4000);
  const [newSvcPerKg, setNewSvcPerKg] = useState(0);

  // Operational areas draft
  const [areaDraft, setAreaDraft] = useState<AdminSettingOperationalAreas | null>(null);
  const currentAreas = areaDraft || operationalAreas;

  // Site config draft
  const [siteDraft, setSiteDraft] = useState<AdminSettingSiteConfig | null>(null);
  const currentSite = siteDraft || siteConfig;

  const stats = useMemo(() => {
    const activeOrders = orders.filter(
      (o) => o.status !== 'selesai' && o.status !== 'dibatalkan'
    ).length;
    const completedOrders = orders.filter((o) => o.status === 'selesai').length;
    const cancelledOrders = orders.filter((o) => o.status === 'dibatalkan').length;
    const totalRevenue = transactions.reduce((acc, tx) => acc + (tx.amount || 0), 0);
    const platformRevenue = transactions.reduce((acc, tx) => acc + (tx.platformFee || 0), 0);
    const verifiedDrivers = drivers.filter((d) => d.isVerified && !d.isSuspended).length;
    const onlineDrivers = drivers.filter((d) => d.isOnline).length;
    return {
      totalOrders: orders.length,
      activeOrders,
      completedOrders,
      cancelledOrders,
      totalCustomers: customers.length,
      totalDrivers: drivers.length,
      verifiedDrivers,
      onlineDrivers,
      totalTransactions: transactions.length,
      totalRevenue,
      platformRevenue,
    };
  }, [orders, customers, drivers, transactions]);

  const filteredOrders = useMemo(() => {
    if (orderFilter === 'aktif') {
      return orders.filter((o) => o.status !== 'selesai' && o.status !== 'dibatalkan');
    }
    if (orderFilter === 'selesai') {
      return orders.filter((o) => o.status === 'selesai');
    }
    if (orderFilter === 'dibatalkan') {
      return orders.filter((o) => o.status === 'dibatalkan');
    }
    return orders;
  }, [orders, orderFilter]);

  const notify = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback((curr) => (curr === msg ? null : curr)), 4500);
  };

  const handleSaveRule = async (serviceId: string) => {
    setBusyKey(`rule_${serviceId}`);
    try {
      await adminSavePricingRule(getRuleDraft(serviceId));
      notify(`Tarif layanan ${serviceId.toUpperCase()} berhasil disimpan.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleServiceActive = async (svc: ServiceItem) => {
    setBusyKey(`svc_${svc.id}`);
    try {
      await adminSaveService({ ...svc, isActive: !svc.isActive });
      notify(`Layanan ${svc.name} ${!svc.isActive ? 'diaktifkan' : 'dinonaktifkan'}.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateService = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = newSvcCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    const cleanId = cleanCode.toLowerCase();
    if (!cleanCode || !newSvcName.trim()) {
      notify('Kode dan nama layanan wajib diisi.');
      return;
    }
    setBusyKey('create_svc');
    try {
      const fieldsConfig = newSvcFields
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);

      const svc: ServiceItem = {
        id: cleanId,
        code: cleanCode,
        name: newSvcName.trim(),
        tagline: newSvcTagline.trim() || `Layanan ${newSvcName.trim()} di Tanah Bumbu`,
        description: newSvcDesc.trim() || 'Layanan tambahan yang dikelola langsung oleh admin BANUAGO.',
        category: newSvcCategory,
        pricingModel: newSvcPricingModel,
        isActive: true,
        sortOrder: services.length + 1,
        fieldsConfig,
      };
      const rule: PricingRule = {
        serviceId: cleanId,
        baseFare: Number(newSvcBaseFare) || 15000,
        baseDistanceKm: 3,
        perKmRate: Number(newSvcPerKm) || 3500,
        freeWaitMinutes: newSvcPricingModel === 'distance_wait' ? 10 : 0,
        waitFeePerBlock: newSvcPricingModel === 'distance_wait' ? 2000 : 0,
        waitBlockMinutes: 5,
        perKgRate: Number(newSvcPerKg) || 0,
        weightRoundingMode: 'ceil',
        minFare: Number(newSvcBaseFare) || 15000,
        driverCommissionPct: 85,
      };
      await adminSaveService(svc, rule);
      setNewSvcCode('');
      setNewSvcName('');
      setNewSvcTagline('');
      setNewSvcDesc('');
      setNewSvcFields('');
      notify(`Layanan baru ${svc.name} (${svc.code}) berhasil ditambahkan.`);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveAreas = async () => {
    setBusyKey('areas');
    try {
      await adminSaveOperationalAreas(currentAreas);
      notify('Konfigurasi wilayah operasional Tanah Bumbu berhasil disimpan.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveSiteConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('site');
    try {
      await adminSaveSiteConfig(currentSite);
      notify('Pengaturan website BANUAGO berhasil diperbarui.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSeedDefaults = async () => {
    setBusyKey('seed');
    try {
      await seedDefaultAdminData();
      notify('Data bawaan layanan, tarif, dan wilayah Tanah Bumbu berhasil disinkronkan.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyDriver = async (driver: DriverRecord) => {
    setBusyKey(`drv_${driver.uid}`);
    try {
      await adminUpdateDriverStatus(driver.uid, { isVerified: !driver.isVerified });
      notify(
        `Driver ${driver.fullName} ${!driver.isVerified ? 'telah diverifikasi' : 'dicabut verifikasinya'}.`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleSuspendDriver = async (driver: DriverRecord) => {
    setBusyKey(`drv_s_${driver.uid}`);
    try {
      await adminUpdateDriverStatus(driver.uid, { isSuspended: !driver.isSuspended });
      notify(
        `Status driver ${driver.fullName} diubah menjadi ${!driver.isSuspended ? 'Ditangguhkan' : 'Aktif'}.`
      );
    } finally {
      setBusyKey(null);
    }
  };

  const handleToggleBlockCustomer = async (cust: CustomerRecord) => {
    setBusyKey(`cst_${cust.uid}`);
    try {
      await adminToggleCustomerBlock(cust.uid, !cust.isBlocked);
      notify(
        `Akun pelanggan ${cust.fullName} ${!cust.isBlocked ? 'diblokir' : 'diaktifkan kembali'}.`
      );
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="bg-[#0B1F3A] text-white rounded-2xl p-6 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <p className="text-xs font-semibold text-orange-400">Panel Kendali Admin BANUAGO</p>
          <h2 className="text-2xl font-bold tracking-tight mt-0.5">
            Operasional Kabupaten Tanah Bumbu
          </h2>
          <p className="text-xs text-slate-300 mt-1">
            Kelola pesanan, tarif dinamis, layanan tambahan, mitra driver, dan wilayah kecamatan.
          </p>
        </div>
        <button
          type="button"
          onClick={handleSeedDefaults}
          disabled={busyKey === 'seed'}
          className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/20 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-4 h-4 ${busyKey === 'seed' ? 'animate-spin' : ''}`} />
          Sinkronkan Data Bawaan
        </button>
      </div>

      {feedback && (
        <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-medium flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{feedback}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Pesanan</span>
            <Activity className="w-4 h-4 text-[#0B1F3A]" />
          </div>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-2 tabular-nums">{stats.totalOrders}</p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.activeOrders} aktif · {stats.completedOrders} selesai · {stats.cancelledOrders} batal
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Pelanggan & Driver</span>
            <Users className="w-4 h-4 text-[#0B1F3A]" />
          </div>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-2 tabular-nums">
            {stats.totalCustomers} <span className="text-sm font-medium text-slate-400">/</span>{' '}
            {stats.totalDrivers}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {stats.verifiedDrivers} driver terverifikasi · {stats.onlineDrivers} online
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Total Transaksi</span>
            <CreditCard className="w-4 h-4 text-orange-600" />
          </div>
          <p className="text-2xl font-bold text-[#0B1F3A] mt-2 tabular-nums">
            {stats.totalTransactions}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            {receipts.length} struk digital diterbitkan
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-2xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>Perputaran Omzet</span>
            <DollarSign className="w-4 h-4 text-orange-600" />
          </div>
          <p className="text-xl font-bold text-orange-600 mt-2 tabular-nums">
            {formatRupiah(stats.totalRevenue)}
          </p>
          <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
            Komisi platform: {formatRupiah(stats.platformRevenue)}
          </p>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-3">
        {(
          [
            ['ringkasan', 'Pesanan & Transaksi', Activity],
            ['tarif', 'Tarif & Layanan', Layers],
            ['pengguna', 'Pelanggan & Driver', Users],
            ['wilayah', 'Wilayah Operasional', MapIcon],
            ['pengaturan', 'Pengaturan & API', Settings],
          ] as const
        ).map(([key, label, Icon]) => (
          <button
            key={key}
            type="button"
            onClick={() => setTab(key)}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tab === key
                ? 'bg-[#0B1F3A] text-white'
                : 'bg-white border border-slate-200 text-slate-700 hover:bg-slate-50'
            }`}
          >
            <Icon className="w-4 h-4" />
            {label}
          </button>
        ))}
      </div>

      {/* TAB 1: Pesanan & Transaksi */}
      {tab === 'ringkasan' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#0B1F3A]">Daftar Seluruh Pesanan</h3>
                <p className="text-xs text-slate-500">
                  Pantau status pesanan langsung, ubah status bila diperlukan, atau verifikasi pembayaran.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(['semua', 'aktif', 'selesai', 'dibatalkan'] as const).map((f) => (
                  <button
                    key={f}
                    type="button"
                    onClick={() => setOrderFilter(f)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize transition-colors ${
                      orderFilter === f
                        ? 'bg-orange-500 text-white'
                        : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {filteredOrders.length === 0 ? (
              <p className="text-xs text-slate-500 py-8 text-center">
                Belum ada pesanan pada filter ini.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2.5 pr-3 font-semibold">Nomor & Layanan</th>
                      <th className="py-2.5 pr-3 font-semibold">Rute</th>
                      <th className="py-2.5 pr-3 font-semibold">Pelanggan / Driver</th>
                      <th className="py-2.5 pr-3 font-semibold">Tarif & Status</th>
                      <th className="py-2.5 text-right font-semibold">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {filteredOrders.map((ord) => {
                      const matchedReceipt = receipts.find((r) => r.orderId === ord.id) || null;
                      return (
                        <tr key={ord.id} className="align-top">
                          <td className="py-3 pr-3">
                            <p className="font-mono font-bold text-[#0B1F3A]">{ord.orderNumber}</p>
                            <p className="text-slate-600 mt-0.5">{ord.serviceName}</p>
                            <p className="text-[11px] text-slate-400 tabular-nums mt-0.5">
                              {ord.distanceKm.toFixed(1)} km
                            </p>
                          </td>
                          <td className="py-3 pr-3 max-w-[240px]">
                            <p className="text-slate-800 truncate">Jemput: {ord.pickupLabel}</p>
                            <p className="text-slate-600 truncate mt-0.5">Tujuan: {ord.destinationLabel}</p>
                            {ord.warungName && (
                              <p className="text-[11px] text-orange-700 mt-0.5">Warung: {ord.warungName}</p>
                            )}
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-semibold text-slate-800">{ord.customerName}</p>
                            <p className="text-slate-500 mt-0.5">
                              Driver: {ord.driverName || 'Belum diambil'}
                            </p>
                          </td>
                          <td className="py-3 pr-3">
                            <p className="font-mono font-bold text-[#0B1F3A] tabular-nums">
                              {formatRupiah(ord.totalFare)}
                            </p>
                            <p className="text-[11px] text-slate-600 mt-0.5">
                              {ORDER_STATUS_LABELS[ord.status]}
                            </p>
                            <p
                              className={`text-[11px] font-semibold mt-0.5 ${
                                ord.paymentStatus === 'sudah_dibayar'
                                  ? 'text-emerald-700'
                                  : 'text-amber-700'
                              }`}
                            >
                              {ord.paymentStatus === 'sudah_dibayar' ? 'Lunas' : 'Belum dibayar'}
                              {ord.adminVerifiedPayment ? ' · Terverifikasi Admin' : ''}
                            </p>
                          </td>
                          <td className="py-3 text-right space-y-1.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <select
                                aria-label={`Ubah status ${ord.orderNumber}`}
                                value={ord.status}
                                onChange={(e) =>
                                  void adminUpdateOrderStatus(ord.id, e.target.value as OrderStatus)
                                }
                                className="px-2 py-1 rounded-lg border border-slate-200 bg-white text-[11px]"
                              >
                                {[...ORDER_STATUS_STEPS, 'dibatalkan' as OrderStatus].map((st) => (
                                  <option key={st} value={st}>
                                    {ORDER_STATUS_LABELS[st]}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div className="flex items-center justify-end gap-1.5">
                              {!ord.adminVerifiedPayment && (
                                <button
                                  type="button"
                                  onClick={() => void adminVerifyOrderPayment(ord.id)}
                                  className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                                >
                                  Verifikasi Bayar
                                </button>
                              )}
                              {matchedReceipt && (
                                <button
                                  type="button"
                                  onClick={() => setPreviewReceipt(matchedReceipt)}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 text-slate-700 text-[11px] font-semibold hover:bg-slate-50"
                                >
                                  <FileText className="w-3 h-3" />
                                  Struk
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* Laporan Transaksi */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-3">
            <h3 className="text-base font-bold text-[#0B1F3A]">Riwayat Transaksi Keuangan</h3>
            {transactions.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center">
                Transaksi tercatat otomatis ketika pesanan selesai dikerjakan.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-slate-500">
                      <th className="py-2 pr-3 font-semibold">Order</th>
                      <th className="py-2 pr-3 font-semibold">Layanan</th>
                      <th className="py-2 pr-3 font-semibold">Nominal</th>
                      <th className="py-2 pr-3 font-semibold">Bagian Driver</th>
                      <th className="py-2 pr-3 font-semibold">Komisi</th>
                      <th className="py-2 font-semibold">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {transactions.map((tx) => (
                      <tr key={tx.id}>
                        <td className="py-2.5 pr-3 font-mono font-semibold text-[#0B1F3A]">
                          {tx.orderNumber}
                        </td>
                        <td className="py-2.5 pr-3 text-slate-700">{tx.serviceName}</td>
                        <td className="py-2.5 pr-3 font-mono font-semibold tabular-nums">
                          {formatRupiah(tx.amount)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-emerald-700">
                          {formatRupiah(tx.driverEarning || 0)}
                        </td>
                        <td className="py-2.5 pr-3 font-mono tabular-nums text-slate-600">
                          {formatRupiah(tx.platformFee || 0)}
                        </td>
                        <td className="py-2.5 text-slate-700">
                          {tx.paymentStatus === 'sudah_dibayar' ? 'Lunas' : 'Tertunda'}
                          {tx.verifiedByAdmin ? ' (Terverifikasi)' : ''}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Tarif & Layanan Dinamis */}
      {tab === 'tarif' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
            {services.map((svc) => {
              const rule = getRuleDraft(svc.id);
              return (
                <div key={svc.id} className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="text-xs font-mono font-bold text-orange-600">{svc.code}</p>
                      <h4 className="text-base font-bold text-[#0B1F3A]">{svc.name}</h4>
                      <p className="text-xs text-slate-500">{svc.tagline}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleServiceActive(svc)}
                      disabled={busyKey === `svc_${svc.id}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold ${
                        svc.isActive
                          ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                          : 'bg-slate-100 text-slate-600 border border-slate-200'
                      }`}
                    >
                      {svc.isActive ? 'Aktif' : 'Nonaktif'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Tarif Dasar (Rp)
                      </label>
                      <input
                        type="number"
                        value={rule.baseFare}
                        onChange={(e) =>
                          updateRuleField(svc.id, { baseFare: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Jarak Dasar (km)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        value={rule.baseDistanceKm}
                        onChange={(e) =>
                          updateRuleField(svc.id, { baseDistanceKm: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Tarif per km Berikutnya (Rp)
                      </label>
                      <input
                        type="number"
                        value={rule.perKmRate}
                        onChange={(e) =>
                          updateRuleField(svc.id, { perKmRate: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Tarif Minimum (Rp)
                      </label>
                      <input
                        type="number"
                        value={rule.minFare}
                        onChange={(e) =>
                          updateRuleField(svc.id, { minFare: Number(e.target.value) || 0 })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                      />
                    </div>

                    {(svc.pricingModel === 'distance_wait' || svc.code === 'FOOD') && (
                      <>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Tunggu Gratis Warung (menit)
                          </label>
                          <input
                            type="number"
                            value={rule.freeWaitMinutes}
                            onChange={(e) =>
                              updateRuleField(svc.id, {
                                freeWaitMinutes: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Biaya Tambahan / {rule.waitBlockMinutes || 5} mnt (Rp)
                          </label>
                          <input
                            type="number"
                            value={rule.waitFeePerBlock}
                            onChange={(e) =>
                              updateRuleField(svc.id, {
                                waitFeePerBlock: Number(e.target.value) || 0,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                          />
                        </div>
                      </>
                    )}

                    {(svc.pricingModel === 'weight' || svc.code === 'JASTIP' || rule.perKgRate > 0) && (
                      <>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Tarif per kg (Rp)
                          </label>
                          <input
                            type="number"
                            value={rule.perKgRate}
                            onChange={(e) =>
                              updateRuleField(svc.id, { perKgRate: Number(e.target.value) || 0 })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block font-semibold text-slate-600 mb-1">
                            Pembulatan Berat
                          </label>
                          <select
                            value={rule.weightRoundingMode}
                            onChange={(e) =>
                              updateRuleField(svc.id, {
                                weightRoundingMode: e.target.value as WeightRoundingMode,
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl border border-slate-200 bg-white"
                          >
                            <option value="ceil">Bulatkan ke atas (1 kg)</option>
                            <option value="half_kg">Kelipatan 0,5 kg</option>
                            <option value="exact">Berat persis (desimal)</option>
                          </select>
                        </div>
                      </>
                    )}

                    <div>
                      <label className="block font-semibold text-slate-600 mb-1">
                        Bagian Driver (%)
                      </label>
                      <input
                        type="number"
                        min={50}
                        max={100}
                        value={rule.driverCommissionPct}
                        onChange={(e) =>
                          updateRuleField(svc.id, {
                            driverCommissionPct: Number(e.target.value) || 85,
                          })
                        }
                        className="w-full px-3 py-2 rounded-xl border border-slate-200 font-mono tabular-nums"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleSaveRule(svc.id)}
                    disabled={busyKey === `rule_${svc.id}`}
                    className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] transition-colors"
                  >
                    <Save className="w-4 h-4" />
                    Simpan Aturan Tarif {svc.code}
                  </button>
                </div>
              );
            })}
          </div>

          {/* Tambah Layanan Baru Tanpa Build Ulang */}
          <form
            onSubmit={handleCreateService}
            className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4"
          >
            <div>
              <h3 className="text-base font-bold text-[#0B1F3A]">
                Tambah Layanan Baru (Tanpa Membangun Ulang Website)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Layanan tambahan langsung muncul di halaman pemesanan pelanggan beserta kolom isian khususnya.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kode Layanan</label>
                <input
                  type="text"
                  required
                  value={newSvcCode}
                  onChange={(e) => setNewSvcCode(e.target.value)}
                  placeholder="Contoh: KURIR_KILAT"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono uppercase"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nama Layanan</label>
                <input
                  type="text"
                  required
                  value={newSvcName}
                  onChange={(e) => setNewSvcName(e.target.value)}
                  placeholder="Contoh: BANUAGO Kurir Kilat"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Model Tarif</label>
                <select
                  value={newSvcPricingModel}
                  onChange={(e) => setNewSvcPricingModel(e.target.value as PricingModel)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="distance">Berbasis Jarak (km)</option>
                  <option value="distance_wait">Jarak + Waktu Tunggu</option>
                  <option value="weight">Jarak + Berat Barang (kg)</option>
                  <option value="flat_plus_distance">Tarif Dasar + Jarak</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Kategori</label>
                <select
                  value={newSvcCategory}
                  onChange={(e) => setNewSvcCategory(e.target.value as ServiceCategory)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 bg-white"
                >
                  <option value="custom">Layanan Tambahan</option>
                  <option value="transport">Transportasi</option>
                  <option value="food">Makanan</option>
                  <option value="jastip">Titip Beli / Paket</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tarif Dasar 3 km (Rp)</label>
                <input
                  type="number"
                  value={newSvcBaseFare}
                  onChange={(e) => setNewSvcBaseFare(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tarif / km Lanjutan (Rp)</label>
                <input
                  type="number"
                  value={newSvcPerKm}
                  onChange={(e) => setNewSvcPerKm(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tagline Singkat</label>
                <input
                  type="text"
                  value={newSvcTagline}
                  onChange={(e) => setNewSvcTagline(e.target.value)}
                  placeholder="Pengantaran dokumen atau paket mendesak"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Kolom Tambahan Pelanggan (pisahkan dengan koma)
                </label>
                <input
                  type="text"
                  value={newSvcFields}
                  onChange={(e) => setNewSvcFields(e.target.value)}
                  placeholder="Nama Penerima, Jenis Paket, Instruksi Khusus"
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <div className="sm:col-span-2">
                <label className="block font-semibold text-slate-700 mb-1">Deskripsi Layanan</label>
                <input
                  type="text"
                  value={newSvcDesc}
                  onChange={(e) => setNewSvcDesc(e.target.value)}
                  placeholder="Penjelasan singkat layanan untuk pelanggan."
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tarif / kg (Opsional Rp)</label>
                <input
                  type="number"
                  value={newSvcPerKg}
                  onChange={(e) => setNewSvcPerKg(Number(e.target.value) || 0)}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busyKey === 'create_svc'}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-semibold hover:bg-orange-600 transition-colors"
            >
              <Plus className="w-4 h-4" />
              Tambahkan Layanan ke Sistem
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: Pelanggan & Driver */}
      {tab === 'pengguna' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Drivers */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0B1F3A]">Mitra Driver ({drivers.length})</h3>
              <p className="text-xs text-slate-500">
                Verifikasi mitra driver agar dapat mengaktifkan status online dan mengambil pesanan.
              </p>
            </div>
            {drivers.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Belum ada mitra driver terdaftar.</p>
            ) : (
              <div className="space-y-3">
                {drivers.map((drv) => (
                  <div
                    key={drv.uid}
                    className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-[#0B1F3A]">{drv.fullName}</p>
                      <p className="text-slate-600 mt-0.5">
                        {drv.vehicleBrand} · {drv.plateNumber} · {drv.currentDistrict || 'Tanah Bumbu'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {drv.totalTrips} trip · Penghasilan: {formatRupiah(drv.totalEarnings || 0)} ·{' '}
                        {drv.isOnline ? 'Online' : 'Offline'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => void handleVerifyDriver(drv)}
                        disabled={busyKey === `drv_${drv.uid}`}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          drv.isVerified
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : 'bg-[#0B1F3A] text-white'
                        }`}
                      >
                        <ShieldCheck className="w-3.5 h-3.5" />
                        {drv.isVerified ? 'Terverifikasi' : 'Verifikasi'}
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleSuspendDriver(drv)}
                        disabled={busyKey === `drv_s_${drv.uid}`}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold ${
                          drv.isSuspended
                            ? 'bg-red-600 text-white'
                            : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                        }`}
                      >
                        <Ban className="w-3.5 h-3.5" />
                        {drv.isSuspended ? 'Ditangguhkan' : 'Bekukan'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Customers */}
          <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
            <div>
              <h3 className="text-base font-bold text-[#0B1F3A]">Pelanggan ({customers.length})</h3>
              <p className="text-xs text-slate-500">
                Daftar akun pelanggan berdasarkan kanal WhatsApp, Instagram, atau TikTok.
              </p>
            </div>
            {customers.length === 0 ? (
              <p className="text-xs text-slate-500 py-6 text-center">Belum ada pelanggan terdaftar.</p>
            ) : (
              <div className="space-y-3">
                {customers.map((cst) => (
                  <div
                    key={cst.uid}
                    className="p-3.5 rounded-xl border border-slate-200 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3"
                  >
                    <div className="text-xs">
                      <p className="font-bold text-[#0B1F3A]">{cst.fullName}</p>
                      <p className="text-slate-600 mt-0.5">
                        Kanal: <span className="uppercase font-semibold">{cst.preferredChannel}</span> ·{' '}
                        {cst.whatsappNumber || cst.instagramHandle || cst.tiktokHandle || 'Terhubung'}
                      </p>
                      <p className="text-[11px] text-slate-500 mt-1 tabular-nums">
                        {cst.district || 'Tanah Bumbu'} · {cst.totalOrders || 0} pesanan
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleBlockCustomer(cst)}
                      disabled={busyKey === `cst_${cst.uid}`}
                      className={`px-3 py-1.5 rounded-lg text-xs font-semibold shrink-0 ${
                        cst.isBlocked
                          ? 'bg-red-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {cst.isBlocked ? 'Diblokir (Aktifkan)' : 'Blokir Akun'}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: Wilayah Operasional */}
      {tab === 'wilayah' && (
        <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-5">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-[#0B1F3A]">
                Wilayah Operasional {currentAreas.regency}, {currentAreas.province}
              </h3>
              <p className="text-xs text-slate-500">
                Aktifkan atau nonaktifkan cakupan kecamatan serta batasi jarak maksimal layanan.
              </p>
            </div>
            <button
              type="button"
              onClick={() => void handleSaveAreas()}
              disabled={busyKey === 'areas'}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] whitespace-nowrap shrink-0"
            >
              <Save className="w-4 h-4" />
              Simpan Wilayah
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
            <label className="flex items-center justify-between p-3.5 rounded-xl border border-slate-200 cursor-pointer">
              <div>
                <p className="font-semibold text-[#0B1F3A]">Batasi Area Kabupaten Tanah Bumbu</p>
                <p className="text-slate-500 mt-0.5">Tolak titik peta di luar koordinat kabupaten.</p>
              </div>
              <input
                type="checkbox"
                checked={currentAreas.enforceBounds}
                onChange={(e) =>
                  setAreaDraft({ ...currentAreas, enforceBounds: e.target.checked })
                }
                className="w-4 h-4 accent-[#0B1F3A]"
              />
            </label>
            <div className="p-3.5 rounded-xl border border-slate-200">
              <label className="block font-semibold text-[#0B1F3A] mb-1">
                Batas Jarak Maksimal Layanan (km)
              </label>
              <input
                type="number"
                value={currentAreas.maxDistanceKm}
                onChange={(e) =>
                  setAreaDraft({
                    ...currentAreas,
                    maxDistanceKm: Number(e.target.value) || 75,
                  })
                }
                className="w-full px-3 py-2 rounded-lg border border-slate-200 font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3">
            {(currentAreas.districts || TANAH_BUMBU_DISTRICTS).map((dist) => (
              <label
                key={dist.id}
                className={`p-3 rounded-xl border flex items-center justify-between cursor-pointer text-xs ${
                  dist.active
                    ? 'border-[#0B1F3A]/30 bg-slate-50 text-[#0B1F3A]'
                    : 'border-slate-200 bg-white text-slate-400'
                }`}
              >
                <span className="font-semibold">{dist.name}</span>
                <input
                  type="checkbox"
                  checked={dist.active}
                  onChange={() => {
                    const nextDistricts = currentAreas.districts.map((d) =>
                      d.id === dist.id ? { ...d, active: !d.active } : d
                    );
                    setAreaDraft({ ...currentAreas, districts: nextDistricts });
                  }}
                  className="w-4 h-4 accent-[#0B1F3A]"
                />
              </label>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: Pengaturan Website & Status Integrasi API */}
      {tab === 'pengaturan' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          <form
            onSubmit={handleSaveSiteConfig}
            className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs"
          >
            <div className="flex items-center gap-2">
              <Globe className="w-4 h-4 text-[#0B1F3A]" />
              <h3 className="text-base font-bold text-[#0B1F3A]">Pengaturan Website BANUAGO</h3>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Nama Aplikasi</label>
              <input
                type="text"
                value={currentSite.appName}
                onChange={(e) => setSiteDraft({ ...currentSite, appName: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">Slogan</label>
              <input
                type="text"
                value={currentSite.slogan}
                onChange={(e) => setSiteDraft({ ...currentSite, slogan: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  WhatsApp Layanan Pelanggan
                </label>
                <input
                  type="text"
                  value={currentSite.supportWhatsapp}
                  onChange={(e) =>
                    setSiteDraft({ ...currentSite, supportWhatsapp: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200 font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Jam Operasional</label>
                <input
                  type="text"
                  value={currentSite.operatingHours}
                  onChange={(e) =>
                    setSiteDraft({ ...currentSite, operatingHours: e.target.value })
                  }
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
                />
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Pengumuman Beranda
              </label>
              <textarea
                rows={2}
                value={currentSite.announcement}
                onChange={(e) => setSiteDraft({ ...currentSite, announcement: e.target.value })}
                className="w-full px-3 py-2.5 rounded-xl border border-slate-200"
              />
            </div>

            <label className="flex items-center justify-between p-3 rounded-xl border border-slate-200 cursor-pointer">
              <span className="font-semibold text-slate-700">
                Aktifkan Opsi Pembayaran Digital (QRIS / Transfer)
              </span>
              <input
                type="checkbox"
                checked={currentSite.digitalPaymentEnabled}
                onChange={(e) =>
                  setSiteDraft({ ...currentSite, digitalPaymentEnabled: e.target.checked })
                }
                className="w-4 h-4 accent-[#0B1F3A]"
              />
            </label>

            <button
              type="submit"
              disabled={busyKey === 'site'}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 rounded-xl bg-[#0B1F3A] text-white font-semibold hover:bg-[#122E54]"
            >
              <Save className="w-4 h-4" />
              Simpan Pengaturan Website
            </button>
          </form>

          {/* Status Sistem & Layanan Aktif */}
          <div className="bg-white border border-slate-200 rounded-2xl p-6 space-y-4 text-xs">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#0B1F3A]" />
              <h3 className="text-base font-bold text-[#0B1F3A]">
                Status Layanan Sistem BANUAGO
              </h3>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0B1F3A]">Database & Autentikasi Firebase</span>
                <span className="font-semibold text-emerald-700">Aktif</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Seluruh pesanan, struk digital, tarif, data driver, dan pengaturan disimpan langsung
                di Cloud Firestore dengan aturan keamanan peran (RBAC).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0B1F3A]">Peta & Perhitungan Rute Jalan</span>
                <span className="font-semibold text-emerald-700">
                  Aktif Otomatis (Tanpa API Key)
                </span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Pencarian lokasi, pin penjemputan/tujuan, dan perhitungan jarak tempuh rute jalan
                berjalan langsung menggunakan OpenStreetMap Nominatim & OSRM (
                {integrationStatus?.mapsProvider || 'openstreetmap_osrm'}).
              </p>
            </div>

            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
              <div className="flex items-center justify-between">
                <span className="font-bold text-[#0B1F3A]">Notifikasi Langsung Dalam Website</span>
                <span className="font-semibold text-emerald-700">Aktif Otomatis</span>
              </div>
              <p className="text-slate-600 leading-relaxed">
                Seluruh pemberitahuan pesanan baru, penerimaan driver, perubahan status, konfirmasi
                warung FOOD, hingga penerbitan struk digital dikirim secara real-time di dalam
                website ({integrationStatus?.notificationsProvider || 'in_app_firestore'}) tanpa
                memerlukan kredensial API tambahan.
              </p>
            </div>
          </div>
        </div>
      )}

      <ReceiptModal receipt={previewReceipt} onClose={() => setPreviewReceipt(null)} />
    </div>
  );
}
