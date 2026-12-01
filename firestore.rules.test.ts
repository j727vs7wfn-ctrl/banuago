/**
 * Spesifikasi & verifikasi skenario "Dirty Dozen" untuk Firestore Security Rules BANUAGO.
 */

export interface SecurityTestCase {
  id: string;
  description: string;
  targetPath: string;
  operation: 'get' | 'list' | 'create' | 'update' | 'delete';
  expected: 'PERMISSION_DENIED' | 'ALLOWED';
  payload?: Record<string, unknown>;
}

export const DIRTY_DOZEN_CASES: SecurityTestCase[] = [
  {
    id: 'DD-01',
    description: 'Privilege escalation: user mencoba membuat profile dengan role admin',
    targetPath: '/profiles/user_1',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { uid: 'user_1', displayName: 'Attacker', role: 'admin', authChannel: 'google', isActive: true },
  },
  {
    id: 'DD-02',
    description: 'PII leak: pelanggan A mencoba membaca /customers/user_2',
    targetPath: '/customers/user_2',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-03',
    description: 'PII leak: driver tidak ditugaskan membaca /orders/ord_1/private/contact',
    targetPath: '/orders/ord_1/private/contact',
    operation: 'get',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-04',
    description: 'Race hijack: driver B mengambil order yang sudah berstatus diterima_driver',
    targetPath: '/orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'diterima_driver', driverUid: 'driver_B' },
  },
  {
    id: 'DD-05',
    description: 'Identity spoofing: user membuat order atas nama customerUid lain',
    targetPath: '/orders/ord_2',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { customerUid: 'victim_uid', status: 'menunggu_driver' },
  },
  {
    id: 'DD-06',
    description: 'Unverified driver mencoba menerima pesanan',
    targetPath: '/orders/ord_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'diterima_driver', driverUid: 'unverified_driver' },
  },
  {
    id: 'DD-07',
    description: 'Driver mencoba memodifikasi isVerified menjadi true sendiri',
    targetPath: '/drivers/driver_1',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { isVerified: true },
  },
  {
    id: 'DD-08',
    description: 'Terminal state tamper: mengubah order yang sudah selesai ke dibatalkan',
    targetPath: '/orders/ord_done',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { status: 'dibatalkan' },
  },
  {
    id: 'DD-09',
    description: 'Unauthorized pricing edit: pelanggan mengubah tarif /pricing_rules/bike',
    targetPath: '/pricing_rules/bike',
    operation: 'update',
    expected: 'PERMISSION_DENIED',
    payload: { baseFare: 100 },
  },
  {
    id: 'DD-10',
    description: 'ID poisoning: path ID tidak valid / mengandung spasi',
    targetPath: '/orders/bad id with spaces',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
  },
  {
    id: 'DD-11',
    description: 'Shadow field injection pada dokumen order',
    targetPath: '/orders/ord_3',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { shadowBypass: true },
  },
  {
    id: 'DD-12',
    description: 'Timestamp forgery: createdAt tidak sama dengan request.time',
    targetPath: '/orders/ord_4',
    operation: 'create',
    expected: 'PERMISSION_DENIED',
    payload: { createdAt: '2020-01-01T00:00:00Z' },
  },
];
