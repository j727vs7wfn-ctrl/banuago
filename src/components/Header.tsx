import React from 'react';
import { Bike, ClipboardList, Home, LogOut, ShieldCheck, ShoppingBag, User } from 'lucide-react';
import type { ProfileRecord, UserRole } from '../types/banuago.ts';

export type ActiveView = 'beranda' | 'pesan' | 'pelanggan' | 'driver' | 'admin';

interface HeaderProps {
  activeView: ActiveView;
  onChangeView: (view: ActiveView) => void;
  userSignedIn: boolean;
  profile: ProfileRecord | null;
  isAdmin: boolean;
  hasDriverProfile: boolean;
  unreadNotifications: number;
  onOpenAuth: (tab?: 'customer' | 'driver' | 'admin') => void;
  onSignOut: () => void;
}

export function Header({
  activeView,
  onChangeView,
  userSignedIn,
  profile,
  isAdmin,
  hasDriverProfile,
  unreadNotifications,
  onOpenAuth,
  onSignOut,
}: HeaderProps) {
  const effectiveRole: UserRole | null = isAdmin
    ? 'admin'
    : hasDriverProfile
    ? 'driver'
    : profile?.role || null;

  const navItems: Array<{ id: ActiveView; label: string; show: boolean }> = [
    { id: 'beranda', label: 'Beranda', show: true },
    { id: 'pesan', label: 'Pesan Layanan', show: true },
    { id: 'pelanggan', label: 'Pesanan Saya', show: userSignedIn },
    { id: 'driver', label: 'Dashboard Driver', show: userSignedIn && (hasDriverProfile || effectiveRole === 'driver' || isAdmin) },
    { id: 'admin', label: 'Panel Admin', show: isAdmin },
  ];

  const visibleNav = navItems.filter((item) => item.show);

  return (
    <>
      <header className="sticky top-0 z-40 bg-white/95 backdrop-blur border-b border-slate-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          {/* Brand Wordmark */}
          <button
            type="button"
            onClick={() => onChangeView('beranda')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <div className="w-9 h-9 rounded-xl bg-[#0B1F3A] text-white flex items-center justify-center font-extrabold text-sm tracking-tight">
              BG
            </div>
            <div className="leading-none">
              <span className="font-display font-extrabold text-lg tracking-tight text-[#0B1F3A] whitespace-nowrap">
                BANUA<span className="text-orange-500">GO</span>
              </span>
              <p className="text-[10px] text-slate-500 font-medium hidden sm:block whitespace-nowrap">
                Tanah Bumbu · Kalsel
              </p>
            </div>
          </button>

          {/* Primary Navigation (Desktop) */}
          <nav className="hidden md:flex items-center gap-1">
            {visibleNav.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onChangeView(item.id)}
                className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-colors whitespace-nowrap shrink-0 relative ${
                  activeView === item.id
                    ? 'bg-[#0B1F3A] text-white'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                {item.label}
                {item.id === 'pelanggan' && unreadNotifications > 0 && (
                  <span className="ml-1.5 inline-flex items-center justify-center min-w-[16px] h-4 px-1 rounded-full bg-orange-500 text-white text-[10px] tabular-nums">
                    {unreadNotifications}
                  </span>
                )}
              </button>
            ))}
          </nav>

          {/* Primary Account CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {userSignedIn ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() =>
                    onChangeView(
                      isAdmin ? 'admin' : hasDriverProfile ? 'driver' : 'pelanggan'
                    )
                  }
                  className="inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-[#0B1F3A] text-xs font-semibold whitespace-nowrap shrink-0"
                >
                  {isAdmin ? (
                    <ShieldCheck className="w-3.5 h-3.5 text-orange-600" />
                  ) : hasDriverProfile ? (
                    <Bike className="w-3.5 h-3.5 text-orange-600" />
                  ) : (
                    <User className="w-3.5 h-3.5 text-[#0B1F3A]" />
                  )}
                  <span className="max-w-[120px] truncate">
                    {profile?.displayName || 'Akun Saya'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  aria-label="Keluar akun"
                  className="p-2 rounded-xl border border-slate-200 text-slate-600 hover:bg-slate-50 transition-colors shrink-0"
                >
                  <LogOut className="w-4 h-4" />
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => onOpenAuth('customer')}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold transition-colors whitespace-nowrap shrink-0"
              >
                <User className="w-3.5 h-3.5" />
                Masuk / Daftar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation (< 768px) */}
      <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 h-14 bg-white border-t border-slate-200 flex items-center justify-around px-2">
        <button
          type="button"
          onClick={() => onChangeView('beranda')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2 py-1 ${
            activeView === 'beranda' ? 'text-[#0B1F3A]' : 'text-slate-500'
          }`}
        >
          <Home className="w-4 h-4" />
          <span>Beranda</span>
        </button>

        <button
          type="button"
          onClick={() => onChangeView('pesan')}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2 py-1 ${
            activeView === 'pesan' ? 'text-orange-600' : 'text-slate-500'
          }`}
        >
          <ShoppingBag className="w-4 h-4" />
          <span>Pesan</span>
        </button>

        <button
          type="button"
          onClick={() => (userSignedIn ? onChangeView('pelanggan') : onOpenAuth('customer'))}
          className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2 py-1 relative ${
            activeView === 'pelanggan' ? 'text-[#0B1F3A]' : 'text-slate-500'
          }`}
        >
          <ClipboardList className="w-4 h-4" />
          <span>Pesanan</span>
          {unreadNotifications > 0 && (
            <span className="absolute top-0.5 right-1 w-2 h-2 rounded-full bg-orange-500" />
          )}
        </button>

        {(hasDriverProfile || !userSignedIn) && (
          <button
            type="button"
            onClick={() => (userSignedIn && hasDriverProfile ? onChangeView('driver') : onOpenAuth('driver'))}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2 py-1 ${
              activeView === 'driver' ? 'text-[#0B1F3A]' : 'text-slate-500'
            }`}
          >
            <Bike className="w-4 h-4" />
            <span>Driver</span>
          </button>
        )}

        {isAdmin && (
          <button
            type="button"
            onClick={() => onChangeView('admin')}
            className={`flex flex-col items-center justify-center gap-0.5 text-[10px] font-semibold px-2 py-1 ${
              activeView === 'admin' ? 'text-orange-600' : 'text-slate-500'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            <span>Admin</span>
          </button>
        )}
      </nav>
    </>
  );
}
