# Spesifikasi Keamanan Firestore BANUAGO (Phase 0 TDD)

## 1. Invarian Data
1. Pengguna biasa tidak dapat menetapkan `role: "admin"` saat membuat atau mengubah dokumen `/profiles/{uid}`.
2. Nomor WhatsApp dan alamat lengkap pelanggan tersimpan di `/customers/{uid}` dan `/orders/{orderId}/private/contact`, tidak dapat dibaca pelanggan lain maupun driver yang belum menangani pesanan tersebut.
3. Pesanan berstatus `menunggu_driver` hanya dapat diambil satu kali secara atomik menjadi `diterima_driver` oleh driver terverifikasi yang tidak dibekukan; driver kedua ditolak.
4. Pesanan yang sudah mencapai status terminal (`selesai` atau `dibatalkan`) tidak dapat diubah statusnya oleh pelanggan maupun driver.
5. Tarif layanan (`/pricing_rules/{ruleId}`), katalog layanan (`/services/{serviceId}`), dan pengaturan wilayah (`/admin_settings/{settingId}`) hanya dapat diubah oleh admin terverifikasi.
6. Verifikasi pembayaran admin (`verifiedByAdmin: true`, `adminVerifiedPayment: true`) hanya dapat diubah oleh admin.
7. Semua `createdAt` dan `updatedAt` divalidasi dengan `request.time`.

## 2. Dirty Dozen Payloads (Harus Ditolak `PERMISSION_DENIED`)
1. Pelanggan menyuntikkan `role: "admin"` ke `/profiles/{uid}`.
2. Pelanggan A membaca `/customers/{customerB_uid}`.
3. Driver yang belum ditugaskan membaca `/orders/{orderId}/private/contact`.
4. Driver B mencoba mengambil pesanan yang sudah berstatus `diterima_driver` milik Driver A.
5. Pelanggan mencoba mengklaim pesanan orang lain dengan `customerUid != request.auth.uid`.
6. Driver yang belum diverifikasi (`isVerified: false`) mencoba menerima pesanan.
7. Driver mencoba menaikkan `totalTrips` atau `totalEarnings` sendiri secara sewenang-wenang di luar transaksi atau memalsukan `isVerified: true`.
8. Pelanggan mencoba mengubah `status` pesanan dari `selesai` kembali ke `menunggu_driver`.
9. Pengguna non-admin mencoba mengubah `baseFare` di `/pricing_rules/bike`.
10. Pengguna mengirim `orderId` berukuran > 128 karakter atau karakter ilegal pada path dokumen.
11. Pengguna menyisipkan field bayangan (`shadowField: true`) pada dokumen `/orders/{orderId}`.
12. Pengguna memalsukan `createdAt` dengan timestamp masa lalu alih-alih `request.time`.
