import type { Timestamp } from 'firebase/firestore';

export type UserRole = 'customer' | 'driver' | 'admin';
export type AuthChannel = 'whatsapp' | 'instagram' | 'tiktok' | 'google';
export type ServiceCategory = 'transport' | 'food' | 'jastip' | 'custom';
export type PricingModel = 'distance' | 'distance_wait' | 'weight' | 'flat_plus_distance';
export type WeightRoundingMode = 'ceil' | 'half_kg' | 'exact';

export type OrderStatus =
  | 'menunggu_driver'
  | 'diterima_driver'
  | 'menuju_lokasi'
  | 'tiba_di_lokasi'
  | 'sedang_dikerjakan'
  | 'selesai'
  | 'dibatalkan';

export type PaymentMethod = 'tunai' | 'digital_pending';
export type PaymentStatus = 'belum_dibayar' | 'sudah_dibayar';
export type FoodAlertStatus = 'none' | 'waiting_customer' | 'resolved';

export interface ProfileRecord {
  uid: string;
  displayName: string;
  role: UserRole;
  authChannel: AuthChannel;
  socialHandle?: string;
  isActive: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface CustomerRecord {
  uid: string;
  fullName: string;
  preferredChannel: AuthChannel;
  whatsappNumber?: string;
  instagramHandle?: string;
  tiktokHandle?: string;
  defaultAddress?: string;
  district?: string;
  totalOrders: number;
  isBlocked: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DriverRecord {
  uid: string;
  fullName: string;
  vehicleType: 'motor' | 'mobil';
  vehicleBrand: string;
  plateNumber: string;
  isOnline: boolean;
  isVerified: boolean;
  isSuspended: boolean;
  currentDistrict?: string;
  totalTrips: number;
  totalEarnings: number;
  rating?: number;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface DriverPrivateInfo {
  uid: string;
  whatsappNumber: string;
  homeAddress?: string;
  identityNote?: string;
  updatedAt?: Timestamp;
}

export interface DriverLocationRecord {
  driverUid: string;
  lat: number;
  lng: number;
  district?: string;
  isOnline: boolean;
  activeOrderId?: string | null;
  updatedAt?: Timestamp;
}

export interface ServiceItem {
  id: string;
  code: string;
  name: string;
  tagline?: string;
  description?: string;
  category: ServiceCategory;
  pricingModel: PricingModel;
  imageUrl?: string;
  isActive: boolean;
  sortOrder: number;
  fieldsConfig?: string[];
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface PricingRule {
  serviceId: string;
  baseFare: number;
  baseDistanceKm: number;
  perKmRate: number;
  freeWaitMinutes: number;
  waitFeePerBlock: number;
  waitBlockMinutes: number;
  perKgRate: number;
  weightRoundingMode: WeightRoundingMode;
  minFare: number;
  driverCommissionPct: number;
  updatedAt?: Timestamp;
}

export interface OrderRecord {
  id: string;
  orderNumber: string;
  serviceId: string;
  serviceCode: string;
  serviceName: string;
  customerUid: string;
  customerName: string;
  pickupLabel: string;
  pickupLat: number;
  pickupLng: number;
  destinationLabel: string;
  destinationLat: number;
  destinationLng: number;
  distanceKm: number;
  durationMinutes?: number;
  baseFare?: number;
  distanceFare?: number;
  waitMinutes?: number;
  waitFee?: number;
  weightKg?: number;
  weightFee?: number;
  totalFare: number;
  driverShare?: number;
  warungName?: string;
  notes?: string;
  foodAlertStatus?: FoodAlertStatus;
  foodAlertMessage?: string;
  foodAlertChoice?: string;
  status: OrderStatus;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  adminVerifiedPayment: boolean;
  driverUid?: string | null;
  driverName?: string | null;
  driverVehicle?: string | null;
  driverPlate?: string | null;
  customerApprovedFare: boolean;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
  acceptedAt?: Timestamp | null;
  completedAt?: Timestamp | null;
}

export interface OrderPrivateContact {
  customerUid: string;
  driverUid?: string | null;
  customerWhatsapp?: string;
  customerSocialHandle?: string;
  customerPreferredChannel?: AuthChannel;
  pickupFullAddress: string;
  destinationFullAddress: string;
  driverWhatsapp?: string;
  updatedAt?: Timestamp;
}

export interface OrderItemRecord {
  id: string;
  orderId: string;
  itemName: string;
  quantity: number;
  weightKg?: number;
  unitNote?: string;
  isAvailable: boolean;
  replacementNote?: string;
  photoName?: string;
  createdAt?: Timestamp;
}

export interface TransactionRecord {
  id: string;
  orderId: string;
  orderNumber: string;
  customerUid: string;
  driverUid?: string | null;
  serviceName: string;
  amount: number;
  driverEarning?: number;
  platformFee?: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  verifiedByAdmin: boolean;
  verifiedAt?: Timestamp | null;
  createdAt?: Timestamp;
  updatedAt?: Timestamp;
}

export interface ReceiptRecord {
  id: string;
  receiptNumber: string;
  orderId: string;
  orderNumber: string;
  serviceName: string;
  customerUid: string;
  customerName?: string;
  driverUid: string;
  driverName?: string;
  distanceKm?: number;
  pickupLabel?: string;
  destinationLabel?: string;
  baseFare?: number;
  distanceFare?: number;
  waitFee?: number;
  weightFee?: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  issuedAt?: Timestamp;
}

export interface NotificationRecord {
  id: string;
  recipientUid: string;
  targetRole: UserRole;
  orderId?: string;
  orderNumber?: string;
  title: string;
  message: string;
  channel: 'in_app';
  isRead: boolean;
  createdAt?: Timestamp;
}

export interface DistrictConfig {
  id: string;
  name: string;
  lat: number;
  lng: number;
  active: boolean;
}

export interface AdminSettingSiteConfig {
  key: 'site_config';
  appName: string;
  slogan: string;
  supportWhatsapp: string;
  operatingHours: string;
  announcement: string;
  digitalPaymentEnabled: boolean;
}

export interface AdminSettingOperationalAreas {
  key: 'operational_areas';
  regency: string;
  province: string;
  enforceBounds: boolean;
  maxDistanceKm: number;
  districts: DistrictConfig[];
}

export interface IntegrationStatus {
  mapsProvider: string;
  notificationsProvider: string;
  requiresApiKey: boolean;
  projectId?: string;
}

export interface LatLngPoint {
  lat: number;
  lng: number;
  label?: string;
}
