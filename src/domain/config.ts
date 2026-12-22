import type { LadderTier } from "./ladder";
import type { Slot } from "./types";

/**
 * All commercial figures below are ILLUSTRATIVE PILOT HYPOTHESES [A].
 * They are not verified Swiggy commercial rates. Everything is configurable at runtime.
 */
export interface Config {
  basePrice: number;
  ladder: LadderTier[];
  techFeePct: number;
  techFeeMin: number;
  firstPlanFeePct: number;
  firstPlanFeeCap: number;
  guestFeePct: number;
  addonFeePct: number;
  deliveryFee: number;
  runCost: number;
  carryCap: number;
  activationThreshold: number;
  /** Below this share of the threshold a Live offer moves to Watch. */
  watchRatio: number;
  providerStipend: number;
  doorstepCost: number;
  doorstepMargin: number;
  variableCostPerMeal: number;
  deliveryTrackingCost: number;
  refundProcessingCost: number;
  refundProvisionPerSubMonth: number;
  /** Lowest batch size still run by Swiggy and funded from the Delivery Variance Reserve. */
  reserveFloor: number;
  dvrCapPct: number;
  hold: {
    minDays: number;
    maxDays: number;
    maxDaysInstitution: number;
    maxPerPass: number;
    noticeHours: number;
  };
  coolingOffHours: number;
  cutoffs: Record<Slot, { dayOffset: number; time: string }>;
  /** Preparation start / dispatch / delivery-by / window end times by slot (same calendar day as the meal). */
  slotWindows: Record<Slot, { prepStart: string; dispatch: string; deliverBy: string; windowEnd: string }>;
  forecastWindowHours: number;
  settlementLagDays: number;
  faultTerminationThreshold: number;
  goodwillRestoresPer90Days: number;
  /** 0 means a zero-use pass gets a full refund. See abuse guard in docs. */
  minConsumptionChargePct: number;
  graceExtensionDays: number;
  backupCouponValue: number;
  planHorizonDays: number;
  share: {
    minMinutesBeforeDispatch: number;
    maxGivenPerMonth: number;
    maxReceivedNonSubscriberPerMonth: number;
  };
  /** Illustrative confirmation rate used for expectations and the demo only. */
  assumedConfirmRate: number;
  scenario: {
    conservative: ScenarioAssumption;
    realistic: ScenarioAssumption;
    optimistic: ScenarioAssumption;
  };
  cityOverheadPerMonth: number;
  lifetimeMonthsPerCycle: number;
}

export interface ScenarioAssumption {
  label: string;
  mealsPerMonth: number;
  mix: { dineInPickup: number; providerDelivery: number; swiggyDelivery: number };
  swiggyRunSize: number;
  renewalRate: number;
  cacSwiggy: number;
  cacProvider: number;
}

export const ILLUSTRATIVE_LABEL =
  "Concept prototype. Not a live Swiggy product. Commercial figures are illustrative pilot hypotheses, not Swiggy rates.";

export const DEFAULT_CONFIG: Config = {
  basePrice: 75,
  ladder: [
    { size: 7, validityDays: 10, unitPrice: 81 },
    { size: 20, validityDays: 28, unitPrice: 77 },
    { size: 24, validityDays: 32, unitPrice: 76 },
    { size: 26, validityDays: 35, unitPrice: 75 },
    { size: 30, validityDays: 40, unitPrice: 73 },
  ],
  techFeePct: 0.045,
  techFeeMin: 2.5,
  firstPlanFeePct: 0.12,
  firstPlanFeeCap: 200,
  guestFeePct: 0.1,
  addonFeePct: 0.045,
  deliveryFee: 10,
  runCost: 84,
  carryCap: 12,
  activationThreshold: 14,
  watchRatio: 0.8,
  providerStipend: 8,
  doorstepCost: 32,
  doorstepMargin: 3,
  variableCostPerMeal: 2.0,
  deliveryTrackingCost: 0.5,
  refundProcessingCost: 5,
  refundProvisionPerSubMonth: 0.87,
  reserveFloor: 7,
  dvrCapPct: 0.2,
  hold: { minDays: 3, maxDays: 21, maxDaysInstitution: 45, maxPerPass: 2, noticeHours: 48 },
  coolingOffHours: 24,
  cutoffs: {
    breakfast: { dayOffset: -1, time: "21:00" },
    lunch: { dayOffset: 0, time: "08:00" },
    dinner: { dayOffset: 0, time: "14:00" },
  },
  slotWindows: {
    breakfast: { prepStart: "05:30", dispatch: "07:30", deliverBy: "08:15", windowEnd: "10:00" },
    lunch: { prepStart: "09:00", dispatch: "12:00", deliverBy: "12:45", windowEnd: "15:00" },
    dinner: { prepStart: "16:00", dispatch: "19:30", deliverBy: "20:15", windowEnd: "22:30" },
  },
  forecastWindowHours: 24,
  settlementLagDays: 2,
  faultTerminationThreshold: 3,
  goodwillRestoresPer90Days: 2,
  minConsumptionChargePct: 0,
  graceExtensionDays: 7,
  backupCouponValue: 60,
  planHorizonDays: 7,
  share: { minMinutesBeforeDispatch: 30, maxGivenPerMonth: 4, maxReceivedNonSubscriberPerMonth: 2 },
  assumedConfirmRate: 0.8,
  scenario: {
    conservative: {
      label: "Conservative",
      mealsPerMonth: 18,
      mix: { dineInPickup: 0.5, providerDelivery: 0.4, swiggyDelivery: 0.1 },
      swiggyRunSize: 8,
      renewalRate: 0.5,
      cacSwiggy: 250,
      cacProvider: 40,
    },
    realistic: {
      label: "Realistic",
      mealsPerMonth: 22,
      mix: { dineInPickup: 0.4, providerDelivery: 0.35, swiggyDelivery: 0.25 },
      swiggyRunSize: 10,
      renewalRate: 0.65,
      cacSwiggy: 150,
      cacProvider: 40,
    },
    optimistic: {
      label: "Optimistic",
      mealsPerMonth: 25,
      mix: { dineInPickup: 0.35, providerDelivery: 0.3, swiggyDelivery: 0.35 },
      swiggyRunSize: 12,
      renewalRate: 0.75,
      cacSwiggy: 100,
      cacProvider: 30,
    },
  },
  cityOverheadPerMonth: 100_000,
  lifetimeMonthsPerCycle: 1.15,
};

export function cloneConfig(c: Config): Config {
  return JSON.parse(JSON.stringify(c)) as Config;
}

export const MODE_LABEL: Record<string, string> = {
  dine_in: "Dine-in",
  pickup: "Pickup",
  provider_delivery: "Mess delivery",
  swiggy_delivery: "Community delivery",
  doorstep: "Doorstep",
};

export const SLOT_LABEL: Record<Slot, string> = { breakfast: "Breakfast", lunch: "Lunch", dinner: "Dinner" };
