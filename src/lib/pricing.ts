import type { OrderStatus, PricingRule, ServiceItem, WeightRoundingMode } from '../types/banuago.ts';

export interface PricingCalculationInput {
  distanceKm: number;
  weightKg?: number;
  waitMinutes?: number;
}

export interface PricingBreakdown {
  baseFare: number;
  distanceFare: number;
  waitFee: number;
  weightFee: number;
  roundedWeightKg: number;
  totalFare: number;
  driverShare: number;
  extraDistanceKm: number;
  billableWaitMinutes: number;
}

export function roundWeightByMode(weightKg: number, mode: WeightRoundingMode): number {
  const safeWeight = Math.max(0, weightKg);
  if (safeWeight === 0) return 0;
  if (mode === 'ceil') {
    return Math.ceil(safeWeight);
  }
  if (mode === 'half_kg') {
    return Math.ceil(safeWeight * 2) / 2;
  }
  return Number(safeWeight.toFixed(2));
}

export function calculateOrderPricing(
  service: ServiceItem,
  rule: PricingRule,
  input: PricingCalculationInput
): PricingBreakdown {
  const safeDistance = Math.max(0, input.distanceKm);
  const extraDistanceKm = Math.max(0, safeDistance - rule.baseDistanceKm);
  const baseFare = Math.round(rule.baseFare);
  const distanceFare = Math.round(extraDistanceKm * rule.perKmRate);

  let waitFee = 0;
  let billableWaitMinutes = 0;
  if (service.pricingModel === 'distance_wait' && (input.waitMinutes ?? 0) > rule.freeWaitMinutes) {
    billableWaitMinutes = (input.waitMinutes ?? 0) - rule.freeWaitMinutes;
    const blocks = Math.ceil(billableWaitMinutes / Math.max(1, rule.waitBlockMinutes));
    waitFee = Math.round(blocks * rule.waitFeePerBlock);
  }

  let weightFee = 0;
  const roundedWeightKg = roundWeightByMode(input.weightKg ?? 0, rule.weightRoundingMode);
  if (service.pricingModel === 'weight' || rule.perKgRate > 0) {
    weightFee = Math.round(roundedWeightKg * rule.perKgRate);
  }

  const rawTotal = baseFare + distanceFare + waitFee + weightFee;
  const totalFare = Math.max(Math.round(rule.minFare), rawTotal);
  const driverShare = Math.round((totalFare * rule.driverCommissionPct) / 100);

  return {
    baseFare,
    distanceFare,
    waitFee,
    weightFee,
    roundedWeightKg,
    totalFare,
    driverShare,
    extraDistanceKm: Number(extraDistanceKm.toFixed(2)),
    billableWaitMinutes,
  };
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Math.round(amount));
}

export const ORDER_STATUS_LABELS: Record<OrderStatus, string> = {
  menunggu_driver: 'Menunggu driver',
  diterima_driver: 'Driver menerima pesanan',
  menuju_lokasi: 'Driver menuju lokasi',
  tiba_di_lokasi: 'Driver tiba di lokasi',
  sedang_dikerjakan: 'Pesanan sedang dikerjakan',
  selesai: 'Pesanan selesai',
  dibatalkan: 'Pesanan dibatalkan',
};

export const ORDER_STATUS_STEPS: OrderStatus[] = [
  'menunggu_driver',
  'diterima_driver',
  'menuju_lokasi',
  'tiba_di_lokasi',
  'sedang_dikerjakan',
  'selesai',
];

export function isPointInTanahBumbu(lat: number, lng: number): boolean {
  return lat >= -4.05 && lat <= -2.85 && lng >= 115.05 && lng <= 116.35;
}
