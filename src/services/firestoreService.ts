import {
  collection,
  doc,
  getDoc,
  onSnapshot,
  orderBy,
  query,
  runTransaction,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
  type Unsubscribe,
} from 'firebase/firestore';
import {
  DEFAULT_OPERATIONAL_AREAS,
  DEFAULT_PRICING_RULES,
  DEFAULT_SERVICES,
  DEFAULT_SITE_CONFIG,
} from '../data/tanahBumbu.ts';
import { db, handleFirestoreError, OperationType } from '../lib/firebase.ts';
import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  AuthChannel,
  CustomerRecord,
  DriverLocationRecord,
  DriverPrivateInfo,
  DriverRecord,
  NotificationRecord,
  OrderItemRecord,
  OrderPrivateContact,
  OrderRecord,
  OrderStatus,
  PaymentMethod,
  PaymentStatus,
  PricingRule,
  ProfileRecord,
  ReceiptRecord,
  ServiceItem,
  TransactionRecord,
  UserRole,
} from '../types/banuago.ts';

function generateId(prefix: string): string {
  const rand = Math.random().toString(36).slice(2, 8).toUpperCase();
  return `${prefix}_${Date.now()}_${rand}`;
}

export function generateOrderNumber(): string {
  const now = new Date();
  const y = String(now.getFullYear()).slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `BNG-${y}${m}${d}-${rand}`;
}

export async function seedDefaultAdminData(): Promise<void> {
  try {
    const batch = writeBatch(db);
    for (const svc of DEFAULT_SERVICES) {
      const svcRef = doc(db, 'services', svc.id);
      const snap = await getDoc(svcRef);
      if (!snap.exists()) {
        batch.set(svcRef, {
          ...svc,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    }

    for (const [ruleId, rule] of Object.entries(DEFAULT_PRICING_RULES)) {
      const ruleRef = doc(db, 'pricing_rules', ruleId);
      const snap = await getDoc(ruleRef);
      if (!snap.exists()) {
        batch.set(ruleRef, {
          ...rule,
          updatedAt: serverTimestamp(),
        });
      }
    }

    const siteRef = doc(db, 'admin_settings', 'site_config');
    const siteSnap = await getDoc(siteRef);
    if (!siteSnap.exists()) {
      batch.set(siteRef, {
        ...DEFAULT_SITE_CONFIG,
        updatedAt: serverTimestamp(),
      });
    }

    const areaRef = doc(db, 'admin_settings', 'operational_areas');
    const areaSnap = await getDoc(areaRef);
    if (!areaSnap.exists()) {
      batch.set(areaRef, {
        ...DEFAULT_OPERATIONAL_AREAS,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'services/pricing_rules/admin_settings');
  }
}

export async function upsertCustomerAccount(params: {
  uid: string;
  fullName: string;
  preferredChannel: AuthChannel;
  whatsappNumber?: string;
  instagramHandle?: string;
  tiktokHandle?: string;
  defaultAddress?: string;
  district?: string;
  roleOverride?: UserRole;
}): Promise<void> {
  const {
    uid,
    fullName,
    preferredChannel,
    whatsappNumber,
    instagramHandle,
    tiktokHandle,
    defaultAddress,
    district,
    roleOverride,
  } = params;

  const socialHandle =
    preferredChannel === 'instagram'
      ? instagramHandle || ''
      : preferredChannel === 'tiktok'
      ? tiktokHandle || ''
      : '';

  const profileRef = doc(db, 'profiles', uid);
  const customerRef = doc(db, 'customers', uid);

  try {
    const existingProfile = await getDoc(profileRef);
    if (!existingProfile.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: fullName,
        role: roleOverride || 'customer',
        authChannel: preferredChannel,
        socialHandle,
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const prevRole = existingProfile.data().role as UserRole;
      await updateDoc(profileRef, {
        displayName: fullName,
        role: roleOverride || (prevRole === 'admin' ? 'admin' : 'customer'),
        authChannel: preferredChannel,
        socialHandle,
        updatedAt: serverTimestamp(),
      });
    }

    const existingCustomer = await getDoc(customerRef);
    if (!existingCustomer.exists()) {
      await setDoc(customerRef, {
        uid,
        fullName,
        preferredChannel,
        whatsappNumber: whatsappNumber || '',
        instagramHandle: instagramHandle || '',
        tiktokHandle: tiktokHandle || '',
        defaultAddress: defaultAddress || '',
        district: district || 'Kec. Simpang Empat',
        totalOrders: 0,
        isBlocked: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(customerRef, {
        fullName,
        preferredChannel,
        whatsappNumber: whatsappNumber ?? existingCustomer.data().whatsappNumber ?? '',
        instagramHandle: instagramHandle ?? existingCustomer.data().instagramHandle ?? '',
        tiktokHandle: tiktokHandle ?? existingCustomer.data().tiktokHandle ?? '',
        defaultAddress: defaultAddress ?? existingCustomer.data().defaultAddress ?? '',
        district: district ?? existingCustomer.data().district ?? 'Kec. Simpang Empat',
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `profiles/${uid}`);
  }
}

export async function registerOrUpdateDriverAccount(params: {
  uid: string;
  fullName: string;
  whatsappNumber: string;
  vehicleType: 'motor' | 'mobil';
  vehicleBrand: string;
  plateNumber: string;
  currentDistrict: string;
  homeAddress?: string;
  isAdminCaller?: boolean;
}): Promise<void> {
  const {
    uid,
    fullName,
    whatsappNumber,
    vehicleType,
    vehicleBrand,
    plateNumber,
    currentDistrict,
    homeAddress,
    isAdminCaller,
  } = params;

  const profileRef = doc(db, 'profiles', uid);
  const driverRef = doc(db, 'drivers', uid);
  const privateRef = doc(db, 'drivers', uid, 'private', 'details');

  try {
    const profileSnap = await getDoc(profileRef);
    if (!profileSnap.exists()) {
      await setDoc(profileRef, {
        uid,
        displayName: fullName,
        role: isAdminCaller ? 'admin' : 'driver',
        authChannel: 'whatsapp',
        socialHandle: '',
        isActive: true,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const currentRole = profileSnap.data().role as UserRole;
      await updateDoc(profileRef, {
        displayName: fullName,
        role: currentRole === 'admin' ? 'admin' : 'driver',
        authChannel: 'whatsapp',
        updatedAt: serverTimestamp(),
      });
    }

    const driverSnap = await getDoc(driverRef);
    if (!driverSnap.exists()) {
      await setDoc(driverRef, {
        uid,
        fullName,
        vehicleType,
        vehicleBrand,
        plateNumber: plateNumber.toUpperCase(),
        isOnline: false,
        isVerified: Boolean(isAdminCaller),
        isSuspended: false,
        currentDistrict,
        totalTrips: 0,
        totalEarnings: 0,
        rating: 5,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(driverRef, {
        fullName,
        vehicleBrand,
        plateNumber: plateNumber.toUpperCase(),
        currentDistrict,
        updatedAt: serverTimestamp(),
      });
    }

    await setDoc(privateRef, {
      uid,
      whatsappNumber,
      homeAddress: homeAddress || '',
      identityNote: 'Mitra BANUAGO Tanah Bumbu',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `drivers/${uid}`);
  }
}

export async function createBanuagoOrder(params: {
  service: ServiceItem;
  customerUid: string;
  customerName: string;
  customerWhatsapp: string;
  customerSocialHandle: string;
  customerPreferredChannel: AuthChannel;
  pickupLabel: string;
  pickupFullAddress: string;
  pickupLat: number;
  pickupLng: number;
  destinationLabel: string;
  destinationFullAddress: string;
  destinationLat: number;
  destinationLng: number;
  distanceKm: number;
  durationMinutes: number;
  baseFare: number;
  distanceFare: number;
  weightKg: number;
  weightFee: number;
  totalFare: number;
  driverShare: number;
  warungName?: string;
  notes?: string;
  paymentMethod: PaymentMethod;
  items: Array<{ itemName: string; quantity: number; weightKg?: number; unitNote?: string; photoName?: string }>;
}): Promise<{ orderId: string; orderNumber: string }> {
  const orderId = generateId('ord');
  const orderNumber = generateOrderNumber();

  try {
    const batch = writeBatch(db);
    const orderRef = doc(db, 'orders', orderId);
    const privateRef = doc(db, 'orders', orderId, 'private', 'contact');

    batch.set(orderRef, {
      orderNumber,
      serviceId: params.service.id,
      serviceCode: params.service.code,
      serviceName: params.service.name,
      customerUid: params.customerUid,
      customerName: params.customerName,
      pickupLabel: params.pickupLabel,
      pickupLat: params.pickupLat,
      pickupLng: params.pickupLng,
      destinationLabel: params.destinationLabel,
      destinationLat: params.destinationLat,
      destinationLng: params.destinationLng,
      distanceKm: params.distanceKm,
      durationMinutes: params.durationMinutes,
      baseFare: params.baseFare,
      distanceFare: params.distanceFare,
      waitMinutes: 0,
      waitFee: 0,
      weightKg: params.weightKg,
      weightFee: params.weightFee,
      totalFare: params.totalFare,
      driverShare: params.driverShare,
      warungName: params.warungName || '',
      notes: params.notes || '',
      foodAlertStatus: 'none',
      foodAlertMessage: '',
      foodAlertChoice: '',
      status: 'menunggu_driver',
      paymentMethod: params.paymentMethod,
      paymentStatus: 'belum_dibayar',
      adminVerifiedPayment: false,
      driverUid: null,
      driverName: null,
      driverVehicle: null,
      driverPlate: null,
      customerApprovedFare: true,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
      acceptedAt: null,
      completedAt: null,
    });

    batch.set(privateRef, {
      customerUid: params.customerUid,
      driverUid: null,
      customerWhatsapp: params.customerWhatsapp,
      customerSocialHandle: params.customerSocialHandle,
      customerPreferredChannel: params.customerPreferredChannel,
      pickupFullAddress: params.pickupFullAddress || params.pickupLabel,
      destinationFullAddress: params.destinationFullAddress || params.destinationLabel,
      driverWhatsapp: '',
      updatedAt: serverTimestamp(),
    });

    for (const item of params.items) {
      const itemId = generateId('itm');
      const itemRef = doc(db, 'orders', orderId, 'order_items', itemId);
      batch.set(itemRef, {
        orderId,
        itemName: item.itemName,
        quantity: Math.max(1, Math.round(item.quantity)),
        weightKg: item.weightKg ?? 0,
        unitNote: item.unitNote || '',
        isAvailable: true,
        replacementNote: '',
        photoName: item.photoName || '',
        createdAt: serverTimestamp(),
      });
    }

    const notifId = generateId('ntf');
    batch.set(doc(db, 'notifications', notifId), {
      recipientUid: 'all_online_drivers',
      targetRole: 'driver',
      orderId,
      orderNumber,
      title: `Pesanan Baru ${params.service.code}`,
      message: `${params.pickupLabel} → ${params.destinationLabel} (${params.distanceKm.toFixed(1)} km)`,
      channel: 'in_app',
      isRead: false,
      createdAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', generateId('ntf')), {
      recipientUid: params.customerUid,
      targetRole: 'customer',
      orderId,
      orderNumber,
      title: `Pesanan ${orderNumber} Dibuat`,
      message: `Pesanan ${params.service.name} (${params.distanceKm.toFixed(1)} km) telah masuk dan menunggu driver online.`,
      channel: 'in_app',
      isRead: false,
      createdAt: serverTimestamp(),
    });

    const custSnap = await getDoc(doc(db, 'customers', params.customerUid));
    if (custSnap.exists()) {
      const prevCount = Number(custSnap.data().totalOrders || 0);
      batch.update(doc(db, 'customers', params.customerUid), {
        totalOrders: prevCount + 1,
        updatedAt: serverTimestamp(),
      });
    }

    await batch.commit();

    return { orderId, orderNumber };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export async function acceptOrderAtomic(params: {
  orderId: string;
  driver: DriverRecord;
  driverWhatsapp: string;
}): Promise<void> {
  const { orderId, driver, driverWhatsapp } = params;
  const orderRef = doc(db, 'orders', orderId);
  const privateRef = doc(db, 'orders', orderId, 'private', 'contact');

  try {
    let customerUid = '';
    let orderNumber = '';
    let serviceName = '';

    await runTransaction(db, async (transaction) => {
      const orderSnap = await transaction.get(orderRef);
      if (!orderSnap.exists()) {
        throw new Error('Pesanan tidak ditemukan.');
      }
      const data = orderSnap.data();
      if (data.status !== 'menunggu_driver' || data.driverUid) {
        throw new Error('Pesanan sudah diterima oleh driver lain.');
      }

      customerUid = String(data.customerUid);
      orderNumber = String(data.orderNumber);
      serviceName = String(data.serviceName);

      transaction.update(orderRef, {
        driverUid: driver.uid,
        driverName: driver.fullName,
        driverVehicle: driver.vehicleBrand,
        driverPlate: driver.plateNumber,
        status: 'diterima_driver',
        acceptedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      transaction.update(privateRef, {
        driverUid: driver.uid,
        driverWhatsapp,
        updatedAt: serverTimestamp(),
      });
    });

    await setDoc(doc(db, 'notifications', generateId('ntf')), {
      recipientUid: customerUid,
      targetRole: 'customer',
      orderId,
      orderNumber,
      title: 'Driver Menerima Pesanan',
      message: `${driver.fullName} (${driver.vehicleBrand} · ${driver.plateNumber}) sedang memproses pesanan ${serviceName} Anda.`,
      channel: 'in_app',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    if (error instanceof Error && error.message.includes('driver lain')) {
      throw error;
    }
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateDriverOrderProgress(params: {
  order: OrderRecord;
  nextStatus: OrderStatus;
  waitMinutes?: number;
  rule?: PricingRule;
}): Promise<void> {
  const { order, nextStatus, waitMinutes = order.waitMinutes || 0, rule } = params;
  const orderRef = doc(db, 'orders', order.id);

  let waitFee = order.waitFee || 0;
  let totalFare = order.totalFare;
  let driverShare = order.driverShare || Math.round(order.totalFare * 0.85);

  if (rule && order.serviceCode === 'FOOD' && waitMinutes > rule.freeWaitMinutes) {
    const extraMin = waitMinutes - rule.freeWaitMinutes;
    const blocks = Math.ceil(extraMin / Math.max(1, rule.waitBlockMinutes));
    waitFee = Math.round(blocks * rule.waitFeePerBlock);
    const basePart = (order.baseFare || 0) + (order.distanceFare || 0) + (order.weightFee || 0);
    totalFare = Math.max(rule.minFare, basePart + waitFee);
    driverShare = Math.round((totalFare * rule.driverCommissionPct) / 100);
  }

  try {
    await updateDoc(orderRef, {
      status: nextStatus,
      waitMinutes,
      waitFee,
      totalFare,
      driverShare,
      updatedAt: serverTimestamp(),
    });

    const statusLabelMap: Record<string, string> = {
      menuju_lokasi: 'Driver sedang menuju lokasi penjemputan/warung.',
      tiba_di_lokasi: 'Driver telah tiba di lokasi.',
      sedang_dikerjakan: 'Pesanan Anda sedang dikerjakan/diantar.',
    };

    if (statusLabelMap[nextStatus]) {
      await setDoc(doc(db, 'notifications', generateId('ntf')), {
        recipientUid: order.customerUid,
        targetRole: 'customer',
        orderId: order.id,
        orderNumber: order.orderNumber,
        title: `Pembaruan Status ${order.orderNumber}`,
        message: statusLabelMap[nextStatus],
        channel: 'in_app',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function completeOrderWithReceipt(params: {
  order: OrderRecord;
  driver: DriverRecord;
  waitMinutes: number;
  rule?: PricingRule;
  markPaidNow: boolean;
  customerWhatsapp?: string;
}): Promise<void> {
  const { order, driver, waitMinutes, rule, markPaidNow, customerWhatsapp } = params;

  let waitFee = order.waitFee || 0;
  let totalFare = order.totalFare;
  let driverShare = order.driverShare || Math.round(order.totalFare * 0.85);

  if (rule && order.serviceCode === 'FOOD' && waitMinutes > rule.freeWaitMinutes) {
    const extraMin = waitMinutes - rule.freeWaitMinutes;
    const blocks = Math.ceil(extraMin / Math.max(1, rule.waitBlockMinutes));
    waitFee = Math.round(blocks * rule.waitFeePerBlock);
    const basePart = (order.baseFare || 0) + (order.distanceFare || 0) + (order.weightFee || 0);
    totalFare = Math.max(rule.minFare, basePart + waitFee);
    driverShare = Math.round((totalFare * rule.driverCommissionPct) / 100);
  }

  const paymentStatus: PaymentStatus = markPaidNow ? 'sudah_dibayar' : order.paymentStatus;
  const receiptId = `rcp_${order.id}`;
  const txId = `tx_${order.id}`;
  const receiptNumber = `STR-${order.orderNumber.replace('BNG-', '')}`;

  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      status: 'selesai',
      waitMinutes,
      waitFee,
      totalFare,
      driverShare,
      paymentStatus,
      completedAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'receipts', receiptId), {
      receiptNumber,
      orderId: order.id,
      orderNumber: order.orderNumber,
      serviceName: order.serviceName,
      customerUid: order.customerUid,
      customerName: order.customerName,
      driverUid: driver.uid,
      driverName: driver.fullName,
      distanceKm: order.distanceKm,
      pickupLabel: order.pickupLabel,
      destinationLabel: order.destinationLabel,
      baseFare: order.baseFare || 0,
      distanceFare: order.distanceFare || 0,
      waitFee,
      weightFee: order.weightFee || 0,
      totalAmount: totalFare,
      paymentMethod: order.paymentMethod,
      paymentStatus,
      issuedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'transactions', txId), {
      orderId: order.id,
      orderNumber: order.orderNumber,
      customerUid: order.customerUid,
      driverUid: driver.uid,
      serviceName: order.serviceName,
      amount: totalFare,
      driverEarning: driverShare,
      platformFee: Math.max(0, totalFare - driverShare),
      paymentMethod: order.paymentMethod,
      paymentStatus,
      verifiedByAdmin: false,
      verifiedAt: null,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });

    batch.update(doc(db, 'drivers', driver.uid), {
      totalTrips: (driver.totalTrips || 0) + 1,
      totalEarnings: (driver.totalEarnings || 0) + driverShare,
      updatedAt: serverTimestamp(),
    });

    batch.set(doc(db, 'notifications', generateId('ntf')), {
      recipientUid: order.customerUid,
      targetRole: 'customer',
      orderId: order.id,
      orderNumber: order.orderNumber,
      title: `Pesanan ${order.orderNumber} Selesai`,
      message: `Struk digital ${receiptNumber} telah diterbitkan otomatis. Total: Rp${totalFare.toLocaleString('id-ID')}.`,
      channel: 'in_app',
      isRead: false,
      createdAt: serverTimestamp(),
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `orders/${order.id}`);
  }
}

export async function confirmCashPaymentByDriver(order: OrderRecord): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', order.id), {
      paymentStatus: 'sudah_dibayar',
      updatedAt: serverTimestamp(),
    });
    batch.update(doc(db, 'receipts', `rcp_${order.id}`), {
      paymentStatus: 'sudah_dibayar',
    });
    batch.update(doc(db, 'transactions', `tx_${order.id}`), {
      paymentStatus: 'sudah_dibayar',
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function reportFoodOutOfStock(
  order: OrderRecord,
  message: string
): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      foodAlertStatus: 'waiting_customer',
      foodAlertMessage: message.slice(0, 290),
      updatedAt: serverTimestamp(),
    });
    await setDoc(doc(db, 'notifications', generateId('ntf')), {
      recipientUid: order.customerUid,
      targetRole: 'customer',
      orderId: order.id,
      orderNumber: order.orderNumber,
      title: 'Konfirmasi Menu Makanan Habis',
      message: `Driver melaporkan: ${message.slice(0, 200)}. Silakan pilih warung pengganti atau keputusan lainnya.`,
      channel: 'in_app',
      isRead: false,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function respondToFoodAlert(params: {
  order: OrderRecord;
  choiceText: string;
  newWarungName?: string;
  cancelOrder?: boolean;
}): Promise<void> {
  const { order, choiceText, newWarungName, cancelOrder } = params;
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      foodAlertStatus: 'resolved',
      foodAlertChoice: choiceText.slice(0, 290),
      warungName: newWarungName ? newWarungName.slice(0, 120) : order.warungName || '',
      notes: `${order.notes ? `${order.notes} | ` : ''}Keputusan pelanggan: ${choiceText}`.slice(0, 490),
      status: cancelOrder ? 'dibatalkan' : order.status,
      updatedAt: serverTimestamp(),
    });
    if (order.driverUid) {
      await setDoc(doc(db, 'notifications', generateId('ntf')), {
        recipientUid: order.driverUid,
        targetRole: 'driver',
        orderId: order.id,
        orderNumber: order.orderNumber,
        title: cancelOrder ? 'Pesanan Dibatalkan Pelanggan' : 'Keputusan Pelanggan Diterima',
        message: `${order.orderNumber}: ${choiceText.slice(0, 200)}`,
        channel: 'in_app',
        isRead: false,
        createdAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function cancelOrderByCustomer(order: OrderRecord, reason: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', order.id), {
      status: 'dibatalkan',
      notes: `${order.notes ? `${order.notes} | ` : ''}Dibatalkan pelanggan: ${reason}`.slice(0, 490),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${order.id}`);
  }
}

export async function toggleDriverOnline(
  driverUid: string,
  isOnline: boolean,
  district: string,
  lat: number,
  lng: number,
  activeOrderId: string | null = null
): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'drivers', driverUid), {
      isOnline,
      currentDistrict: district,
      updatedAt: serverTimestamp(),
    });
    batch.set(doc(db, 'driver_locations', driverUid), {
      driverUid,
      lat,
      lng,
      district,
      isOnline,
      activeOrderId,
      updatedAt: serverTimestamp(),
    });
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `drivers/${driverUid}`);
  }
}

export async function getOrderPrivateContact(orderId: string): Promise<OrderPrivateContact | null> {
  try {
    const snap = await getDoc(doc(db, 'orders', orderId, 'private', 'contact'));
    if (!snap.exists()) return null;
    return snap.data() as OrderPrivateContact;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `orders/${orderId}/private/contact`);
  }
}

export async function getDriverPrivateInfo(driverUid: string): Promise<DriverPrivateInfo | null> {
  try {
    const snap = await getDoc(doc(db, 'drivers', driverUid, 'private', 'details'));
    if (!snap.exists()) return null;
    return snap.data() as DriverPrivateInfo;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `drivers/${driverUid}/private/details`);
  }
}

export function subscribeOrderItems(
  orderId: string,
  cb: (items: OrderItemRecord[]) => void
): Unsubscribe {
  const path = `orders/${orderId}/order_items`;
  return onSnapshot(
    collection(db, 'orders', orderId, 'order_items'),
    (snap) => {
      cb(snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<OrderItemRecord, 'id'>) })));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, path)
  );
}

export function subscribeServicesAndPricing(
  onServices: (services: ServiceItem[]) => void,
  onRules: (rules: Record<string, PricingRule>) => void
): Unsubscribe {
  const unsubSvc = onSnapshot(
    query(collection(db, 'services'), orderBy('sortOrder', 'asc')),
    (snap) => {
      if (snap.empty) {
        onServices(DEFAULT_SERVICES);
      } else {
        onServices(snap.docs.map((d) => d.data() as ServiceItem));
      }
    },
    () => {
      onServices(DEFAULT_SERVICES);
    }
  );

  const unsubRules = onSnapshot(
    collection(db, 'pricing_rules'),
    (snap) => {
      if (snap.empty) {
        onRules(DEFAULT_PRICING_RULES);
      } else {
        const mapped: Record<string, PricingRule> = { ...DEFAULT_PRICING_RULES };
        snap.docs.forEach((d) => {
          mapped[d.id] = d.data() as PricingRule;
        });
        onRules(mapped);
      }
    },
    () => {
      onRules(DEFAULT_PRICING_RULES);
    }
  );

  return () => {
    unsubSvc();
    unsubRules();
  };
}

export function subscribeAdminSettings(
  onSite: (site: AdminSettingSiteConfig) => void,
  onAreas: (areas: AdminSettingOperationalAreas) => void
): Unsubscribe {
  return onSnapshot(
    collection(db, 'admin_settings'),
    (snap) => {
      snap.docs.forEach((d) => {
        if (d.id === 'site_config') {
          onSite(d.data() as AdminSettingSiteConfig);
        } else if (d.id === 'operational_areas') {
          onAreas(d.data() as AdminSettingOperationalAreas);
        }
      });
    },
    () => {
      onSite(DEFAULT_SITE_CONFIG);
      onAreas(DEFAULT_OPERATIONAL_AREAS);
    }
  );
}

export function subscribeCustomerOrders(
  customerUid: string,
  cb: (orders: OrderRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'orders'), where('customerUid', '==', customerUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );
}

export function subscribeCustomerReceipts(
  customerUid: string,
  cb: (receipts: ReceiptRecord[]) => void
): Unsubscribe {
  const q = query(collection(db, 'receipts'), where('customerUid', '==', customerUid));
  return onSnapshot(
    q,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<ReceiptRecord, 'id'>) }))
        .sort((a, b) => (b.issuedAt?.toMillis?.() || 0) - (a.issuedAt?.toMillis?.() || 0));
      cb(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'receipts')
  );
}

export function subscribeDriverOrders(
  driverUid: string,
  onAvailable: (orders: OrderRecord[]) => void,
  onMine: (orders: OrderRecord[]) => void
): Unsubscribe {
  const qAvail = query(collection(db, 'orders'), where('status', '==', 'menunggu_driver'));
  const qMine = query(collection(db, 'orders'), where('driverUid', '==', driverUid));

  const u1 = onSnapshot(
    qAvail,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onAvailable(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders/available')
  );

  const u2 = onSnapshot(
    qMine,
    (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
        .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0));
      onMine(list);
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders/mine')
  );

  return () => {
    u1();
    u2();
  };
}

export function subscribeNotifications(
  uid: string,
  isDriver: boolean,
  cb: (items: NotificationRecord[]) => void
): Unsubscribe {
  const qUser = query(collection(db, 'notifications'), where('recipientUid', '==', uid));
  let userItems: NotificationRecord[] = [];
  let driverItems: NotificationRecord[] = [];

  const emit = () => {
    const merged = [...userItems, ...driverItems].sort(
      (a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0)
    );
    cb(merged.slice(0, 30));
  };

  const u1 = onSnapshot(
    qUser,
    (snap) => {
      userItems = snap.docs.map((d) => ({
        id: d.id,
        ...(d.data() as Omit<NotificationRecord, 'id'>),
      }));
      emit();
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'notifications')
  );

  let u2: Unsubscribe | null = null;
  if (isDriver) {
    const qDriver = query(
      collection(db, 'notifications'),
      where('recipientUid', '==', 'all_online_drivers')
    );
    u2 = onSnapshot(
      qDriver,
      (snap) => {
        driverItems = snap.docs.map((d) => ({
          id: d.id,
          ...(d.data() as Omit<NotificationRecord, 'id'>),
        }));
        emit();
      },
      (err) => handleFirestoreError(err, OperationType.LIST, 'notifications/drivers')
    );
  }

  return () => {
    u1();
    if (u2) u2();
  };
}

export async function markNotificationRead(notificationId: string): Promise<void> {
  try {
    await updateDoc(doc(db, 'notifications', notificationId), { isRead: true });
  } catch {
    // Abaikan jika notifikasi broadcast
  }
}

export function subscribeDriverLocation(
  driverUid: string,
  cb: (loc: DriverLocationRecord | null) => void
): Unsubscribe {
  return onSnapshot(
    doc(db, 'driver_locations', driverUid),
    (snap) => {
      cb(snap.exists() ? (snap.data() as DriverLocationRecord) : null);
    },
    () => cb(null)
  );
}

// --- Admin Subscriptions & Mutations ---

export function subscribeAdminData(callbacks: {
  onOrders: (orders: OrderRecord[]) => void;
  onCustomers: (customers: CustomerRecord[]) => void;
  onDrivers: (drivers: DriverRecord[]) => void;
  onTransactions: (txs: TransactionRecord[]) => void;
  onReceipts: (receipts: ReceiptRecord[]) => void;
}): Unsubscribe {
  const u1 = onSnapshot(
    collection(db, 'orders'),
    (snap) => {
      callbacks.onOrders(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<OrderRecord, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'orders')
  );

  const u2 = onSnapshot(
    collection(db, 'customers'),
    (snap) => {
      callbacks.onCustomers(snap.docs.map((d) => d.data() as CustomerRecord));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'customers')
  );

  const u3 = onSnapshot(
    collection(db, 'drivers'),
    (snap) => {
      callbacks.onDrivers(snap.docs.map((d) => d.data() as DriverRecord));
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'drivers')
  );

  const u4 = onSnapshot(
    collection(db, 'transactions'),
    (snap) => {
      callbacks.onTransactions(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<TransactionRecord, 'id'>) }))
          .sort((a, b) => (b.createdAt?.toMillis?.() || 0) - (a.createdAt?.toMillis?.() || 0))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'transactions')
  );

  const u5 = onSnapshot(
    collection(db, 'receipts'),
    (snap) => {
      callbacks.onReceipts(
        snap.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<ReceiptRecord, 'id'>) }))
          .sort((a, b) => (b.issuedAt?.toMillis?.() || 0) - (a.issuedAt?.toMillis?.() || 0))
      );
    },
    (err) => handleFirestoreError(err, OperationType.LIST, 'receipts')
  );

  return () => {
    u1();
    u2();
    u3();
    u4();
    u5();
  };
}

export async function adminSavePricingRule(rule: PricingRule): Promise<void> {
  try {
    await setDoc(doc(db, 'pricing_rules', rule.serviceId), {
      ...rule,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `pricing_rules/${rule.serviceId}`);
  }
}

export async function adminSaveService(service: ServiceItem, rule?: PricingRule): Promise<void> {
  try {
    const batch = writeBatch(db);
    const svcRef = doc(db, 'services', service.id);
    const existing = await getDoc(svcRef);
    batch.set(svcRef, {
      ...service,
      createdAt: existing.exists() ? existing.data().createdAt : serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    if (rule) {
      batch.set(doc(db, 'pricing_rules', service.id), {
        ...rule,
        serviceId: service.id,
        updatedAt: serverTimestamp(),
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `services/${service.id}`);
  }
}

export async function adminUpdateDriverStatus(
  driverUid: string,
  updates: { isVerified?: boolean; isSuspended?: boolean }
): Promise<void> {
  try {
    await updateDoc(doc(db, 'drivers', driverUid), {
      ...updates,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `drivers/${driverUid}`);
  }
}

export async function adminToggleCustomerBlock(customerUid: string, isBlocked: boolean): Promise<void> {
  try {
    await updateDoc(doc(db, 'customers', customerUid), {
      isBlocked,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `customers/${customerUid}`);
  }
}

export async function adminVerifyOrderPayment(orderId: string): Promise<void> {
  try {
    const batch = writeBatch(db);
    batch.update(doc(db, 'orders', orderId), {
      paymentStatus: 'sudah_dibayar',
      adminVerifiedPayment: true,
      updatedAt: serverTimestamp(),
    });
    const txRef = doc(db, 'transactions', `tx_${orderId}`);
    const txSnap = await getDoc(txRef);
    if (txSnap.exists()) {
      batch.update(txRef, {
        paymentStatus: 'sudah_dibayar',
        verifiedByAdmin: true,
        verifiedAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    }
    const rcpRef = doc(db, 'receipts', `rcp_${orderId}`);
    const rcpSnap = await getDoc(rcpRef);
    if (rcpSnap.exists()) {
      batch.update(rcpRef, {
        paymentStatus: 'sudah_dibayar',
      });
    }
    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminUpdateOrderStatus(orderId: string, status: OrderStatus): Promise<void> {
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function adminSaveSiteConfig(config: AdminSettingSiteConfig): Promise<void> {
  try {
    await setDoc(doc(db, 'admin_settings', 'site_config'), {
      ...config,
      key: 'site_config',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admin_settings/site_config');
  }
}

export async function adminSaveOperationalAreas(areas: AdminSettingOperationalAreas): Promise<void> {
  try {
    await setDoc(doc(db, 'admin_settings', 'operational_areas'), {
      ...areas,
      key: 'operational_areas',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'admin_settings/operational_areas');
  }
}

export async function adminGrantAdminRole(uid: string, email: string): Promise<void> {
  try {
    await setDoc(doc(db, 'admins', uid), {
      uid,
      email,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `admins/${uid}`);
  }
}

export async function fetchProfile(uid: string): Promise<ProfileRecord | null> {
  try {
    const snap = await getDoc(doc(db, 'profiles', uid));
    return snap.exists() ? (snap.data() as ProfileRecord) : null;
  } catch {
    return null;
  }
}
