import React from 'react';
import { CheckCircle2, Clock, Printer, X } from 'lucide-react';
import { formatRupiah } from '../lib/pricing.ts';
import type { ReceiptRecord } from '../types/banuago.ts';

interface ReceiptModalProps {
  receipt: ReceiptRecord | null;
  onClose: () => void;
}

export function ReceiptModal({ receipt, onClose }: ReceiptModalProps) {
  if (!receipt) return null;

  const issuedDate = receipt.issuedAt?.toDate
    ? receipt.issuedAt.toDate().toLocaleString('id-ID', {
        dateStyle: 'medium',
        timeStyle: 'short',
      })
    : 'Baru saja diterbitkan';

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="bg-white border border-slate-200 rounded-2xl max-w-md w-full overflow-hidden shadow-xl">
        <div className="bg-[#0B1F3A] text-white px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-slate-300">Struk Digital Resmi</p>
            <h3 className="text-lg font-bold tracking-tight">BANUAGO</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup struk"
            className="p-2 rounded-xl hover:bg-white/10 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 space-y-4 text-sm">
          <div className="flex items-center justify-between pb-3 border-b border-slate-200">
            <div>
              <p className="text-xs text-slate-500">Nomor Struk</p>
              <p className="font-mono font-semibold text-slate-900">{receipt.receiptNumber}</p>
            </div>
            <div className="text-right">
              <p className="text-xs text-slate-500">Nomor Pesanan</p>
              <p className="font-mono font-semibold text-slate-900">{receipt.orderNumber}</p>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <p className="text-slate-500">Layanan</p>
              <p className="font-semibold text-slate-900 mt-0.5">{receipt.serviceName}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Waktu Terbit</p>
              <p className="font-medium text-slate-900 mt-0.5">{issuedDate}</p>
            </div>
            <div>
              <p className="text-slate-500">Pelanggan</p>
              <p className="font-medium text-slate-900 mt-0.5">{receipt.customerName || '-'}</p>
            </div>
            <div className="text-right">
              <p className="text-slate-500">Driver</p>
              <p className="font-medium text-slate-900 mt-0.5">{receipt.driverName || '-'}</p>
            </div>
          </div>

          <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 shrink-0">Jemput:</span>
              <span className="text-slate-800 font-medium text-right">{receipt.pickupLabel || '-'}</span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 shrink-0">Tujuan:</span>
              <span className="text-slate-800 font-medium text-right">{receipt.destinationLabel || '-'}</span>
            </div>
            {typeof receipt.distanceKm === 'number' && (
              <div className="flex justify-between gap-2 pt-1 border-t border-slate-200/80">
                <span className="text-slate-500">Jarak Perjalanan:</span>
                <span className="font-mono font-semibold text-slate-900 tabular-nums">
                  {receipt.distanceKm.toFixed(2)} km
                </span>
              </div>
            )}
          </div>

          <div className="space-y-2 pt-1">
            <p className="text-xs font-semibold text-slate-500">Rincian Biaya</p>
            <div className="flex justify-between text-slate-700">
              <span>Tarif Dasar</span>
              <span className="font-mono tabular-nums">{formatRupiah(receipt.baseFare || 0)}</span>
            </div>
            {(receipt.distanceFare || 0) > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Biaya Jarak Tambahan</span>
                <span className="font-mono tabular-nums">{formatRupiah(receipt.distanceFare || 0)}</span>
              </div>
            )}
            {(receipt.waitFee || 0) > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Biaya Waktu Tunggu Warung</span>
                <span className="font-mono tabular-nums">{formatRupiah(receipt.waitFee || 0)}</span>
              </div>
            )}
            {(receipt.weightFee || 0) > 0 && (
              <div className="flex justify-between text-slate-700">
                <span>Biaya Berat Barang</span>
                <span className="font-mono tabular-nums">{formatRupiah(receipt.weightFee || 0)}</span>
              </div>
            )}
            <div className="flex justify-between items-center pt-3 border-t border-slate-200 text-base font-bold text-[#0B1F3A]">
              <span>Total Pembayaran</span>
              <span className="font-mono tabular-nums text-orange-600">
                {formatRupiah(receipt.totalAmount)}
              </span>
            </div>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
            <span className="text-slate-600">
              Metode: <strong>{receipt.paymentMethod === 'tunai' ? 'Tunai ke Driver' : 'Digital'}</strong>
            </span>
            <span
              className={`inline-flex items-center gap-1 font-semibold ${
                receipt.paymentStatus === 'sudah_dibayar' ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {receipt.paymentStatus === 'sudah_dibayar' ? (
                <>
                  <CheckCircle2 className="w-3.5 h-3.5" /> Sudah Dibayar
                </>
              ) : (
                <>
                  <Clock className="w-3.5 h-3.5" /> Belum Dibayar
                </>
              )}
            </span>
          </div>

          <div className="flex gap-2 pt-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="flex-1 inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-xl border border-slate-200 text-slate-800 text-xs font-semibold hover:bg-slate-50 transition-colors"
            >
              <Printer className="w-4 h-4" />
              Cetak Struk
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 px-4 rounded-xl bg-[#0B1F3A] text-white text-xs font-semibold hover:bg-[#122E54] transition-colors"
            >
              Selesai
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
