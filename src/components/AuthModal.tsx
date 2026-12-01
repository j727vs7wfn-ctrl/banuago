import React, { useState } from 'react';
import { signInWithPopup, type User } from 'firebase/auth';
import { Bike, Loader2, ShieldCheck, User as UserIcon, X } from 'lucide-react';
import { TANAH_BUMBU_DISTRICTS } from '../data/tanahBumbu.ts';
import { ADMIN_BOOTSTRAP_EMAIL, auth, googleAuthProvider } from '../lib/firebase.ts';
import { registerOrUpdateDriverAccount, upsertCustomerAccount } from '../services/firestoreService.ts';
import type { AuthChannel } from '../types/banuago.ts';

interface AuthModalProps {
  isOpen: boolean;
  initialTab?: 'customer' | 'driver' | 'admin';
  currentUser: User | null;
  onClose: () => void;
  onSuccessRole: (role: 'customer' | 'driver' | 'admin') => void;
}

export function AuthModal({
  isOpen,
  initialTab = 'customer',
  currentUser,
  onClose,
  onSuccessRole,
}: AuthModalProps) {
  const [tab, setTab] = useState<'customer' | 'driver' | 'admin'>(initialTab);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Customer fields
  const [channel, setChannel] = useState<AuthChannel>('whatsapp');
  const [fullName, setFullName] = useState('');
  const [whatsappNumber, setWhatsappNumber] = useState('');
  const [instagramHandle, setInstagramHandle] = useState('');
  const [tiktokHandle, setTiktokHandle] = useState('');
  const [district, setDistrict] = useState(TANAH_BUMBU_DISTRICTS[0].name);
  const [defaultAddress, setDefaultAddress] = useState('');

  // Driver fields
  const [driverName, setDriverName] = useState('');
  const [driverWa, setDriverWa] = useState('');
  const [vehicleType, setVehicleType] = useState<'motor' | 'mobil'>('motor');
  const [vehicleBrand, setVehicleBrand] = useState('Honda Beat');
  const [plateNumber, setPlateNumber] = useState('DA ');
  const [driverDistrict, setDriverDistrict] = useState(TANAH_BUMBU_DISTRICTS[0].name);

  if (!isOpen) return null;

  const ensureFirebaseUser = async (): Promise<User> => {
    if (currentUser) return currentUser;
    const cred = await signInWithPopup(auth, googleAuthProvider);
    return cred.user;
  };

  const handleCustomerSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!fullName.trim()) {
      setErrorMsg('Silakan isi nama lengkap Anda.');
      return;
    }
    if (channel === 'whatsapp' && whatsappNumber.trim().length < 8) {
      setErrorMsg('Masukkan nomor WhatsApp aktif Anda.');
      return;
    }
    if (channel === 'instagram' && !instagramHandle.trim()) {
      setErrorMsg('Masukkan username Instagram Anda.');
      return;
    }
    if (channel === 'tiktok' && !tiktokHandle.trim()) {
      setErrorMsg('Masukkan username TikTok Anda.');
      return;
    }

    setLoading(true);
    try {
      const user = await ensureFirebaseUser();
      await upsertCustomerAccount({
        uid: user.uid,
        fullName: fullName.trim(),
        preferredChannel: channel,
        whatsappNumber: whatsappNumber.trim(),
        instagramHandle: instagramHandle.trim(),
        tiktokHandle: tiktokHandle.trim(),
        defaultAddress: defaultAddress.trim(),
        district,
      });
      onSuccessRole('customer');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal masuk ke akun pelanggan. Silakan coba lagi.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleDriverSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    if (!driverName.trim() || driverWa.trim().length < 8 || plateNumber.trim().length < 3) {
      setErrorMsg('Lengkapi nama driver, nomor WhatsApp, dan plat nomor kendaraan.');
      return;
    }

    setLoading(true);
    try {
      const user = await ensureFirebaseUser();
      await registerOrUpdateDriverAccount({
        uid: user.uid,
        fullName: driverName.trim(),
        whatsappNumber: driverWa.trim(),
        vehicleType,
        vehicleBrand: vehicleBrand.trim(),
        plateNumber: plateNumber.trim(),
        currentDistrict: driverDistrict,
        isAdminCaller: user.email === ADMIN_BOOTSTRAP_EMAIL,
      });
      onSuccessRole('driver');
      onClose();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : 'Gagal mendaftarkan / masuk akun driver.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAdminSignIn = async () => {
    setErrorMsg(null);
    setLoading(true);
    try {
      const user = await ensureFirebaseUser();
      await upsertCustomerAccount({
        uid: user.uid,
        fullName: user.displayName || 'Admin BANUAGO',
        preferredChannel: 'google',
        roleOverride: user.email === ADMIN_BOOTSTRAP_EMAIL ? 'admin' : 'customer',
      });
      onSuccessRole('admin');
      onClose();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal masuk sebagai Admin.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full overflow-hidden shadow-xl my-8">
        <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold tracking-tight">Masuk ke BANUAGO</h2>
            <p className="text-xs text-slate-300 mt-0.5">
              Pilih portal sesuai peran Anda di Kabupaten Tanah Bumbu
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal masuk"
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6">
          <div className="grid grid-cols-3 gap-1 p-1 bg-slate-100 rounded-xl mb-5">
            <button
              type="button"
              onClick={() => {
                setTab('customer');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'customer' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <UserIcon className="w-3.5 h-3.5" />
              Pelanggan
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('driver');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'driver' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <Bike className="w-3.5 h-3.5" />
              Driver
            </button>
            <button
              type="button"
              onClick={() => {
                setTab('admin');
                setErrorMsg(null);
              }}
              className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors ${
                tab === 'admin' ? 'bg-white text-[#0B1F3A] shadow-sm' : 'text-slate-600'
              }`}
            >
              <ShieldCheck className="w-3.5 h-3.5" />
              Admin
            </button>
          </div>

          {errorMsg && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 font-medium">
              {errorMsg}
            </div>
          )}

          {tab === 'customer' && (
            <form onSubmit={handleCustomerSubmit} className="space-y-4">
              <div>
                <p className="text-xs font-semibold text-slate-700 mb-2">
                  Masuk Menggunakan Identitas (Tidak Wajib Mengisi Email)
                </p>
                <div className="grid grid-cols-3 gap-2">
                  {(['whatsapp', 'instagram', 'tiktok'] as const).map((ch) => (
                    <button
                      key={ch}
                      type="button"
                      onClick={() => setChannel(ch)}
                      className={`py-2 px-3 rounded-xl border text-xs font-semibold capitalize transition-colors ${
                        channel === ch
                          ? 'bg-[#0B1F3A] text-white border-[#0B1F3A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {ch === 'whatsapp' ? 'WhatsApp' : ch === 'instagram' ? 'Instagram' : 'TikTok'}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Nama Lengkap
                </label>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  placeholder="Contoh: Rahmad Hidayat"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              {channel === 'whatsapp' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor WhatsApp Aktif
                  </label>
                  <input
                    type="tel"
                    required
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              )}

              {channel === 'instagram' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username Instagram
                  </label>
                  <input
                    type="text"
                    required
                    value={instagramHandle}
                    onChange={(e) => setInstagramHandle(e.target.value)}
                    placeholder="@username_anda"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              )}

              {channel === 'tiktok' && (
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Username TikTok
                  </label>
                  <input
                    type="text"
                    required
                    value={tiktokHandle}
                    onChange={(e) => setTiktokHandle(e.target.value)}
                    placeholder="@akun_tiktok"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Kecamatan
                  </label>
                  <select
                    value={district}
                    onChange={(e) => setDistrict(e.target.value)}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#0B1F3A]"
                  >
                    {TANAH_BUMBU_DISTRICTS.map((d) => (
                      <option key={d.id} value={d.name}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor WA Tambahan (Opsional)
                  </label>
                  <input
                    type="tel"
                    value={whatsappNumber}
                    onChange={(e) => setWhatsappNumber(e.target.value)}
                    placeholder="Untuk dihubungi driver"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Alamat Rumah / Patokan Utama (Opsional)
                </label>
                <input
                  type="text"
                  value={defaultAddress}
                  onChange={(e) => setDefaultAddress(e.target.value)}
                  placeholder="Jl. Kodeco Km 2, Simpang Empat"
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                />
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                Nomor WhatsApp dan alamat lengkap Anda terlindungi secara privat dan hanya dapat diakses oleh driver yang menangani pesanan Anda serta admin berwenang.
              </p>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-orange-600 text-white text-sm font-semibold hover:bg-orange-700 transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                {currentUser ? 'Simpan & Masuk Sebagai Pelanggan' : 'Verifikasi & Masuk Pelanggan'}
              </button>
            </form>
          )}

          {tab === 'driver' && (
            <form onSubmit={handleDriverSubmit} className="space-y-4">
              <p className="text-xs text-slate-600 bg-slate-50 border border-slate-200 rounded-xl p-3">
                Masuk menggunakan identitas akun driver terdaftar atau daftarkan kendaraan Anda di Kabupaten Tanah Bumbu. Akun baru memerlukan verifikasi admin sebelum dapat menerima pesanan.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nama Driver
                  </label>
                  <input
                    type="text"
                    required
                    value={driverName}
                    onChange={(e) => setDriverName(e.target.value)}
                    placeholder="Nama sesuai KTP/SIM"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nomor WhatsApp Driver
                  </label>
                  <input
                    type="tel"
                    required
                    value={driverWa}
                    onChange={(e) => setDriverWa(e.target.value)}
                    placeholder="0812xxxxxxxx"
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Jenis
                  </label>
                  <select
                    value={vehicleType}
                    onChange={(e) => setVehicleType(e.target.value as 'motor' | 'mobil')}
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#0B1F3A]"
                  >
                    <option value="motor">Motor</option>
                    <option value="mobil">Mobil</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Merek / Tipe
                  </label>
                  <input
                    type="text"
                    required
                    value={vehicleBrand}
                    onChange={(e) => setVehicleBrand(e.target.value)}
                    placeholder="Honda Vario"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Plat Nomor
                  </label>
                  <input
                    type="text"
                    required
                    value={plateNumber}
                    onChange={(e) => setPlateNumber(e.target.value)}
                    placeholder="DA 1234 ZZ"
                    className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl uppercase focus:outline-none focus:border-[#0B1F3A]"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Kecamatan Mangkal Utama
                </label>
                <select
                  value={driverDistrict}
                  onChange={(e) => setDriverDistrict(e.target.value)}
                  className="w-full px-3 py-2.5 text-sm border border-slate-200 rounded-xl bg-white focus:outline-none focus:border-[#0B1F3A]"
                >
                  {TANAH_BUMBU_DISTRICTS.map((d) => (
                    <option key={d.id} value={d.name}>
                      {d.name}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-3 px-4 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#122E54] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Masuk / Daftar Dashboard Driver
              </button>
            </form>
          )}

          {tab === 'admin' && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 leading-relaxed">
                Akses Dashboard Admin hanya tersedia untuk akun administrator resmi BANUAGO yang terverifikasi.
              </p>
              <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700">
                Akun administrator utama yang terdaftar: <strong className="font-mono">{ADMIN_BOOTSTRAP_EMAIL}</strong>
              </div>
              <button
                type="button"
                disabled={loading}
                onClick={() => void handleAdminSignIn()}
                className="w-full py-3 px-4 rounded-xl bg-[#0B1F3A] text-white text-sm font-semibold hover:bg-[#122E54] transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading && <Loader2 className="w-4 h-4 animate-spin" />}
                Masuk dengan Akun Admin Google
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
