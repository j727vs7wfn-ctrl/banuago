import type {
  AdminSettingOperationalAreas,
  AdminSettingSiteConfig,
  DistrictConfig,
  PricingRule,
  ServiceItem,
} from '../types/banuago.ts';

export const TANAH_BUMBU_CENTER = {
  lat: -3.4472,
  lng: 115.9975,
};

export const TANAH_BUMBU_BOUNDS = {
  south: -3.95,
  north: -2.95,
  west: 115.15,
  east: 116.25,
};

export const TANAH_BUMBU_DISTRICTS: DistrictConfig[] = [
  { id: 'simpang-empat', name: 'Kec. Simpang Empat', lat: -3.4435, lng: 115.9935, active: true },
  { id: 'batulicin', name: 'Kec. Batulicin', lat: -3.4581, lng: 116.0046, active: true },
  { id: 'kusan-hilir', name: 'Kec. Kusan Hilir (Pagatan)', lat: -3.6114, lng: 115.9439, active: true },
  { id: 'kusan-tengah', name: 'Kec. Kusan Tengah', lat: -3.575, lng: 115.91, active: true },
  { id: 'kusan-hulu', name: 'Kec. Kusan Hulu', lat: -3.479, lng: 115.724, active: true },
  { id: 'karang-bintang', name: 'Kec. Karang Bintang', lat: -3.412, lng: 115.897, active: true },
  { id: 'mantewe', name: 'Kec. Mantewe', lat: -3.283, lng: 115.802, active: true },
  { id: 'sungai-loban', name: 'Kec. Sungai Loban', lat: -3.671, lng: 115.727, active: true },
  { id: 'angsana', name: 'Kec. Angsana', lat: -3.729, lng: 115.619, active: true },
  { id: 'satui', name: 'Kec. Satui', lat: -3.771, lng: 115.424, active: true },
  { id: 'kuranji', name: 'Kec. Kuranji', lat: -3.591, lng: 115.649, active: true },
  { id: 'teluk-kepayang', name: 'Kec. Teluk Kepayang', lat: -3.489, lng: 115.601, active: true },
];

export const TANAH_BUMBU_LANDMARKS = [
  { name: 'Pasar Minggu Simpang Empat', district: 'Kec. Simpang Empat', lat: -3.4398, lng: 115.9878 },
  { name: 'Pelabuhan Samudera Batulicin', district: 'Kec. Batulicin', lat: -3.4622, lng: 116.0114 },
  { name: 'Kantor Bupati Tanah Bumbu (Gunung Tinggi)', district: 'Kec. Batulicin', lat: -3.4487, lng: 115.9612 },
  { name: 'Terminal Kersik Putih', district: 'Kec. Batulicin', lat: -3.4532, lng: 115.9854 },
  { name: 'Pantai Pagatan (Kusan Hilir)', district: 'Kec. Kusan Hilir (Pagatan)', lat: -3.6215, lng: 115.9482 },
  { name: 'Pasar Sungai Danau (Satui)', district: 'Kec. Satui', lat: -3.7764, lng: 115.4281 },
  { name: 'RSUD dr. H. Andi Abdurrahman Noor', district: 'Kec. Simpang Empat', lat: -3.4281, lng: 115.9711 },
  { name: 'Bandara Bersujud Batulicin', district: 'Kec. Simpang Empat', lat: -3.4092, lng: 115.9951 },
];

export const DEFAULT_SERVICES: ServiceItem[] = [
  {
    id: 'bike',
    code: 'BIKE',
    name: 'BANUAGO Bike',
    tagline: 'Antar jemput motor cepat di seluruh Tanah Bumbu',
    description:
      'Transportasi penumpang dengan sepeda motor yang menghitung jarak rute secara akurat melalui peta sebelum Anda menyetujui tarif.',
    category: 'transport',
    pricingModel: 'distance',
    imageUrl: '/src/assets/images/service_bike_ride_1796078399543.jpg',
    isActive: true,
    sortOrder: 1,
    fieldsConfig: [],
  },
  {
    id: 'food',
    code: 'FOOD',
    name: 'BANUAGO Food',
    tagline: 'Beli dan antar makanan dari warung pilihan Anda',
    description:
      'Tulis nama warung dan daftar menu. Driver mengonfirmasi ketersediaan langsung serta menikmati 10 menit waktu tunggu gratis di setiap warung.',
    category: 'food',
    pricingModel: 'distance_wait',
    imageUrl: '/src/assets/images/service_food_warung_1796078399654.jpg',
    isActive: true,
    sortOrder: 2,
    fieldsConfig: [],
  },
  {
    id: 'jastip',
    code: 'JASTIP',
    name: 'BANUAGO Jastip',
    tagline: 'Jasa titip beli barang & kirim antar kecamatan',
    description:
      'Titip beli kebutuhan harian, paket toko, atau perlengkapan lainnya dengan tarif transparan berbasis berat barang per kilogram.',
    category: 'jastip',
    pricingModel: 'weight',
    imageUrl: '/src/assets/images/service_jastip_parcel_1796078399644.jpg',
    isActive: true,
    sortOrder: 3,
    fieldsConfig: [],
  },
];

export const DEFAULT_PRICING_RULES: Record<string, PricingRule> = {
  bike: {
    serviceId: 'bike',
    baseFare: 15000,
    baseDistanceKm: 3,
    perKmRate: 4000,
    freeWaitMinutes: 0,
    waitFeePerBlock: 0,
    waitBlockMinutes: 5,
    perKgRate: 0,
    weightRoundingMode: 'ceil',
    minFare: 15000,
    driverCommissionPct: 85,
  },
  food: {
    serviceId: 'food',
    baseFare: 12000,
    baseDistanceKm: 3,
    perKmRate: 3500,
    freeWaitMinutes: 10,
    waitFeePerBlock: 2000,
    waitBlockMinutes: 5,
    perKgRate: 0,
    weightRoundingMode: 'ceil',
    minFare: 12000,
    driverCommissionPct: 85,
  },
  jastip: {
    serviceId: 'jastip',
    baseFare: 10000,
    baseDistanceKm: 3,
    perKmRate: 3000,
    freeWaitMinutes: 0,
    waitFeePerBlock: 0,
    waitBlockMinutes: 5,
    perKgRate: 2000,
    weightRoundingMode: 'ceil',
    minFare: 12000,
    driverCommissionPct: 85,
  },
};

export const DEFAULT_SITE_CONFIG: AdminSettingSiteConfig = {
  key: 'site_config',
  appName: 'BANUAGO',
  slogan: 'Solusi Perjalanan dan Pengantaran Anda.',
  supportWhatsapp: '08115000999',
  operatingHours: '06.00 – 23.00 WITA',
  announcement: 'Layanan aktif di seluruh 12 kecamatan Kabupaten Tanah Bumbu.',
  digitalPaymentEnabled: false,
};

export const DEFAULT_OPERATIONAL_AREAS: AdminSettingOperationalAreas = {
  key: 'operational_areas',
  regency: 'Kabupaten Tanah Bumbu',
  province: 'Kalimantan Selatan',
  enforceBounds: true,
  maxDistanceKm: 75,
  districts: TANAH_BUMBU_DISTRICTS,
};
