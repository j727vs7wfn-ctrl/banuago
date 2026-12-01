import React, { useEffect, useState } from 'react';
import { onAuthStateChanged, signOut, type User } from 'firebase/auth';
import { doc, onSnapshot } from 'firebase/firestore';
import { AuthModal } from './components/AuthModal.tsx';
import { AdminDashboard } from './components/AdminDashboard.tsx';
import { CustomerDashboard } from './components/CustomerDashboard.tsx';
import { DriverDashboard } from './components/DriverDashboard.tsx';
import { Header, type ActiveView } from './components/Header.tsx';
import { LandingHero } from './components/LandingHero.tsx';
import { OrderFlow } from './components/OrderFlow.tsx';
import {
  DEFAULT_OPERATIONAL_AREAS,
  DEFAULT_PRICING_RULES,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from './data/tanahBumbu.ts';
import { ADMIN_BOOTSTRAP_EMAIL, auth, db } from './lib/firebase.ts';
import {
  seedDefaultAdminData,
  subscribeAdminData,
  subscribeAdminSettings,
  subscribeCustomerOrders,
  subscribeCustomerReceipts,
  subscribeDriverOrders,
  subscribeNotifications,
  subscribeServicesAndPricing,
} from './services/firestoreService.ts';
import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  CustomerRecord,
  DriverRecord,
  IntegrationStatus,
  NotificationRecord,
  OrderRecord,
  PricingRule,
  ProfileRecord,
  ReceiptRecord,
  ServiceItem,
  TransactionRecord,
} from './types/banuago.ts';

export default function App() {
  const [activeView, setActiveView] = useState<ActiveView>('beranda');
  const [selectedServiceId, setSelectedServiceId] = useState<string>('bike');

  // Auth & Role States
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [profile, setProfile] = useState<ProfileRecord | null>(null);
  const [customer, setCustomer] = useState<CustomerRecord | null>(null);
  const [driver, setDriver] = useState<DriverRecord | null>(null);
  const [hasAdminDoc, setHasAdminDoc] = useState(false);

  // Auth Modal
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'customer' | 'driver' | 'admin'>('customer');

  // Shared Public Config
  const [services, setServices] = useState<ServiceItem[]>(DEFAULT_SERVICES);
  const [pricingRules, setPricingRules] = useState<Record<string, PricingRule>>(DEFAULT_PRICING_RULES);
  const [siteConfig, setSiteConfig] = useState<AdminSettingSiteConfig>(DEFAULT_SITE_CONFIG);
  const [operationalAreas, setOperationalAreas] = useState<AdminSettingOperationalAreas>(
    DEFAULT_OPERATIONAL_AREAS
  );
  const [integrationStatus, setIntegrationStatus] = useState<IntegrationStatus | null>(null);

  // User Data
  const [customerOrders, setCustomerOrders] = useState<OrderRecord[]>([]);
  const [customerReceipts, setCustomerReceipts] = useState<ReceiptRecord[]>([]);
  const [notifications, setNotifications] = useState<NotificationRecord[]>([]);
  const [availableOrders, setAvailableOrders] = useState<OrderRecord[]>([]);
  const [driverMyOrders, setDriverMyOrders] = useState<OrderRecord[]>([]);

  // Admin Data
  const [adminOrders, setAdminOrders] = useState<OrderRecord[]>([]);
  const [adminCustomers, setAdminCustomers] = useState<CustomerRecord[]>([]);
  const [adminDrivers, setAdminDrivers] = useState<DriverRecord[]>([]);
  const [adminTransactions, setAdminTransactions] = useState<TransactionRecord[]>([]);
  const [adminReceipts, setAdminReceipts] = useState<ReceiptRecord[]>([]);

  const isAdmin = Boolean(
    firebaseUser &&
      ((firebaseUser.email &&
        firebaseUser.email.toLowerCase() === ADMIN_BOOTSTRAP_EMAIL.toLowerCase()) ||
        hasAdminDoc ||
        profile?.role === 'admin')
  );

  // Cek status layanan server (peta OSRM & notifikasi dalam website)
  useEffect(() => {
    fetch('/api/integrations/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: IntegrationStatus | null) => {
        if (data) setIntegrationStatus(data);
      })
      .catch(() => {
        // Abaikan jika offline
      });
  }, []);

  // Layanan, aturan tarif, dan pengaturan publik
  useEffect(() => {
    const u1 = subscribeServicesAndPricing(setServices, setPricingRules);
    const u2 = subscribeAdminSettings(setSiteConfig, setOperationalAreas);
    return () => {
      u1();
      u2();
    };
  }, []);

  // Auth listener
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setCustomer(null);
        setDriver(null);
        setHasAdminDoc(false);
        setCustomerOrders([]);
        setCustomerReceipts([]);
        setNotifications([]);
        setAvailableOrders([]);
        setDriverMyOrders([]);
      }
    });
    return () => unsub();
  }, []);

  // Subscribe profile, customer, driver, admin doc untuk user aktif
  useEffect(() => {
    if (!firebaseUser) return;
    const uid = firebaseUser.uid;

    const uProfile = onSnapshot(
      doc(db, 'profiles', uid),
      (snap) => setProfile(snap.exists() ? (snap.data() as ProfileRecord) : null),
      () => setProfile(null)
    );
    const uCust = onSnapshot(
      doc(db, 'customers', uid),
      (snap) => setCustomer(snap.exists() ? (snap.data() as CustomerRecord) : null),
      () => setCustomer(null)
    );
    const uDrv = onSnapshot(
      doc(db, 'drivers', uid),
      (snap) => setDriver(snap.exists() ? (snap.data() as DriverRecord) : null),
      () => setDriver(null)
    );
    const uAdm = onSnapshot(
      doc(db, 'admins', uid),
      (snap) => setHasAdminDoc(snap.exists()),
      () => setHasAdminDoc(false)
    );

    return () => {
      uProfile();
      uCust();
      uDrv();
      uAdm();
    };
  }, [firebaseUser]);

  // Subscribe data pesanan pelanggan & notifikasi
  useEffect(() => {
    if (!firebaseUser) return;
    const uOrd = subscribeCustomerOrders(firebaseUser.uid, setCustomerOrders);
    const uRcp = subscribeCustomerReceipts(firebaseUser.uid, setCustomerReceipts);
    const uNtf = subscribeNotifications(firebaseUser.uid, Boolean(driver), setNotifications);
    return () => {
      uOrd();
      uRcp();
      uNtf();
    };
  }, [firebaseUser, driver]);

  // Subscribe pesanan driver jika memiliki profil driver
  useEffect(() => {
    if (!firebaseUser || !driver) return;
    return subscribeDriverOrders(firebaseUser.uid, setAvailableOrders, setDriverMyOrders);
  }, [firebaseUser, driver]);

  // Subscribe data admin & seed default data sekali saat admin masuk
  useEffect(() => {
    if (!firebaseUser || !isAdmin) return;
    void seedDefaultAdminData();
    return subscribeAdminData({
      onOrders: setAdminOrders,
      onCustomers: setAdminCustomers,
      onDrivers: setAdminDrivers,
      onTransactions: setAdminTransactions,
      onReceipts: setAdminReceipts,
    });
  }, [firebaseUser, isAdmin]);

  const unreadNotifications = notifications.filter((n) => !n.isRead).length;

  const openAuth = (tab: 'customer' | 'driver' | 'admin' = 'customer') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleStartOrder = (serviceId: string) => {
    setSelectedServiceId(serviceId);
    setActiveView('pesan');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSignOut = async () => {
    await signOut(auth);
    setActiveView('beranda');
  };

  const handleSuccessRole = (role: 'customer' | 'driver' | 'admin') => {
    if (role === 'admin') {
      setActiveView('admin');
    } else if (role === 'driver') {
      setActiveView('driver');
    } else if (activeView === 'beranda') {
      setActiveView('pesan');
    }
  };

  const cleanSupportPhone = siteConfig.supportWhatsapp.replace(/[^0-9]/g, '').replace(/^0/, '62');

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 flex flex-col pb-16 md:pb-0">
      <Header
        activeView={activeView}
        onChangeView={(v) => {
          setActiveView(v);
          window.scrollTo({ top: 0, behavior: 'smooth' });
        }}
        userSignedIn={Boolean(firebaseUser)}
        profile={profile}
        isAdmin={isAdmin}
        hasDriverProfile={Boolean(driver)}
        unreadNotifications={unreadNotifications}
        onOpenAuth={openAuth}
        onSignOut={() => void handleSignOut()}
      />

      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 py-8">
        {!authReady ? (
          <div className="py-24 text-center text-xs text-slate-500">
            Memuat sistem BANUAGO Tanah Bumbu...
          </div>
        ) : (
          <>
            {activeView === 'beranda' && (
              <LandingHero
                siteConfig={siteConfig}
                services={services}
                pricingRules={pricingRules}
                operationalAreas={operationalAreas}
                onStartOrder={handleStartOrder}
                onJoinDriver={() => {
                  if (firebaseUser && driver) {
                    setActiveView('driver');
                  } else {
                    openAuth('driver');
                  }
                }}
              />
            )}

            {activeView === 'pesan' && (
              <OrderFlow
                services={services}
                pricingRules={pricingRules}
                siteConfig={siteConfig}
                operationalAreas={operationalAreas}
                selectedServiceId={selectedServiceId}
                onSelectServiceId={setSelectedServiceId}
                customer={customer}
                customerUid={firebaseUser?.uid || null}
                onRequireAuth={() => openAuth('customer')}
                onOrderCreated={() => {
                  setActiveView('pelanggan');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
              />
            )}

            {activeView === 'pelanggan' && (
              <>
                {firebaseUser ? (
                  <CustomerDashboard
                    customer={customer}
                    orders={customerOrders}
                    receipts={customerReceipts}
                    notifications={notifications}
                    onCreateNewOrder={() => setActiveView('pesan')}
                  />
                ) : (
                  <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
                    <h2 className="text-lg font-bold text-[#0B1F3A]">Masuk Akun Pelanggan</h2>
                    <p className="text-xs text-slate-600">
                      Masuk menggunakan WhatsApp, Instagram, atau TikTok untuk memantau pesanan dan riwayat transaksi Anda.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuth('customer')}
                      className="px-5 py-2.5 rounded-xl bg-orange-500 text-white text-xs font-bold hover:bg-orange-600"
                    >
                      Masuk / Daftar Pelanggan
                    </button>
                  </div>
                )}
              </>
            )}

            {activeView === 'driver' && (
              <>
                {firebaseUser && driver ? (
                  <DriverDashboard
                    driver={driver}
                    availableOrders={availableOrders}
                    myOrders={driverMyOrders}
                    pricingRules={pricingRules}
                  />
                ) : (
                  <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 text-center space-y-4">
                    <h2 className="text-lg font-bold text-[#0B1F3A]">Portal Mitra Driver</h2>
                    <p className="text-xs text-slate-600">
                      Daftarkan atau masuk ke akun driver BANUAGO Anda untuk menerima pesanan di Tanah Bumbu.
                    </p>
                    <button
                      type="button"
                      onClick={() => openAuth('driver')}
                      className="px-5 py-2.5 rounded-xl bg-[#0B1F3A] text-white text-xs font-bold hover:bg-[#122E54]"
                    >
                      Masuk / Daftar Mitra Driver
                    </button>
                  </div>
                )}
              </>
            )}

            {activeView === 'admin' && isAdmin && (
              <AdminDashboard
                orders={adminOrders}
                customers={adminCustomers}
                drivers={adminDrivers}
                transactions={adminTransactions}
                receipts={adminReceipts}
                services={services}
                pricingRules={pricingRules}
                siteConfig={siteConfig}
                operationalAreas={operationalAreas}
                integrationStatus={integrationStatus}
              />
            )}
          </>
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="bg-white border-t border-slate-200 mt-12">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-8 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 text-xs text-slate-500">
          <div>
            <p className="font-bold text-[#0B1F3A]">
              {siteConfig.appName} — {siteConfig.slogan}
            </p>
            <p className="mt-0.5">
              Wilayah Layanan: Kabupaten Tanah Bumbu, Kalimantan Selatan · {siteConfig.operatingHours}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-4">
            <a
              href={`https://wa.me/${cleanSupportPhone}`}
              target="_blank"
              rel="noreferrer"
              className="font-semibold text-[#0B1F3A] hover:text-orange-600 transition-colors"
            >
              Bantuan WhatsApp: {siteConfig.supportWhatsapp}
            </a>
            <button
              type="button"
              onClick={() => openAuth('driver')}
              className="font-semibold text-slate-600 hover:text-[#0B1F3A]"
            >
              Portal Driver
            </button>
            <button
              type="button"
              onClick={() => (isAdmin ? setActiveView('admin') : openAuth('admin'))}
              className="font-semibold text-slate-600 hover:text-[#0B1F3A]"
            >
              Admin
            </button>
          </div>
        </div>
      </footer>

      <AuthModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        currentUser={firebaseUser}
        onClose={() => setAuthModalOpen(false)}
        onSuccessRole={handleSuccessRole}
      />
    </div>
  );
}
