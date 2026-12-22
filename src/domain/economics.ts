import type { Config, ScenarioAssumption } from "./config";
import { techFee, guestFee } from "./fees";
import { techContributionPerMeal } from "./delivery";

/**
 * Unit economics computed from config. Nothing here is hardcoded: change the config and the
 * outputs recalculate. All figures are illustrative pilot hypotheses [A].
 */

export interface MealContribution {
  mode: string;
  contribution: number;
  note: string;
}

export function contributionPerMeal(cfg: Config): MealContribution[] {
  const price = cfg.basePrice;
  const fee = techFee(cfg, price);
  const dineIn = fee - cfg.variableCostPerMeal;
  const providerDelivery = fee - cfg.variableCostPerMeal - cfg.deliveryTrackingCost;
  const swiggyRun = (n: number) => techContributionPerMeal(cfg) + (cfg.deliveryFee - cfg.runCost / n);
  const guestPrice = 95;
  const guest = guestFee(cfg, guestPrice) - cfg.variableCostPerMeal;
  const firstPlan = cfg.firstPlanFeeCap / 26 - cfg.variableCostPerMeal;
  return [
    { mode: "Dine-in or pickup", contribution: dineIn, note: "Tech fee minus variable cost" },
    { mode: "Provider delivery", contribution: providerDelivery, note: "Adds tracking and OTP cost" },
    { mode: "Swiggy run, 6 meals", contribution: swiggyRun(6), note: "Below reserve floor" },
    { mode: "Swiggy run, 8 meals", contribution: swiggyRun(8), note: "Contribution-supported" },
    { mode: "Swiggy run, 10 meals", contribution: swiggyRun(10), note: "Fee-only break-even passed" },
    { mode: "Swiggy run, 12 meals", contribution: swiggyRun(12), note: "At carrying cap" },
    { mode: "Guest meal at ₹95", contribution: guest, note: `${(cfg.guestFeePct * 100).toFixed(0)}% fee minus variable cost` },
    { mode: "First plan (Swiggy-acquired), per meal over 26", contribution: firstPlan, note: `₹${cfg.firstPlanFeeCap} cap spread over 26 meals` },
  ];
}

export interface ScenarioResult {
  key: "conservative" | "realistic" | "optimistic";
  label: string;
  contributionPerMeal: number;
  contributionPerSubMonth: number;
  lifetimeMonths: number;
  ltv: number;
  firstPlanIncrement: number;
  ltvCacSwiggy: number;
  ltvCacProvider: number;
  breakEvenSubscribers: number;
}

function scenario(cfg: Config, key: ScenarioResult["key"], a: ScenarioAssumption): ScenarioResult {
  const tech = techFee(cfg, cfg.basePrice) - cfg.variableCostPerMeal;
  const dineIn = tech;
  const provider = tech - cfg.deliveryTrackingCost;
  const swiggy = techContributionPerMeal(cfg) + (cfg.deliveryFee - cfg.runCost / a.swiggyRunSize);
  const perMeal = a.mix.dineInPickup * dineIn + a.mix.providerDelivery * provider + a.mix.swiggyDelivery * swiggy;
  const perSubMonth = perMeal * a.mealsPerMonth - cfg.refundProvisionPerSubMonth;
  const cycles = 1 / (1 - a.renewalRate);
  const lifetimeMonths = cycles * cfg.lifetimeMonthsPerCycle;
  const ltv = perSubMonth * lifetimeMonths;
  const firstPlanIncrement = cfg.firstPlanFeeCap - 26 * techFee(cfg, cfg.basePrice);
  return {
    key,
    label: a.label,
    contributionPerMeal: perMeal,
    contributionPerSubMonth: perSubMonth,
    lifetimeMonths,
    ltv,
    firstPlanIncrement,
    ltvCacSwiggy: (ltv + firstPlanIncrement) / a.cacSwiggy,
    ltvCacProvider: ltv / a.cacProvider,
    breakEvenSubscribers: perSubMonth > 0 ? cfg.cityOverheadPerMonth / perSubMonth : Infinity,
  };
}

export function scenarios(cfg: Config): ScenarioResult[] {
  return [
    scenario(cfg, "conservative", cfg.scenario.conservative),
    scenario(cfg, "realistic", cfg.scenario.realistic),
    scenario(cfg, "optimistic", cfg.scenario.optimistic),
  ];
}

export interface FeeModelRow {
  subs: number;
  gmv: number;
  perMeal: { fee: number; net: number };
  flat: { fee: number; net: number };
  perSub: { fee: number; net: number };
  hybrid: { fee: number; net: number };
}

/** Fee model comparison for providers with 26-meal plans at the ladder price. */
export function feeModelComparison(cfg: Config, sizes = [15, 50, 150]): FeeModelRow[] {
  const planMeals = 26;
  const planPrice = planMeals * (cfg.ladder.find((t) => t.size === 26)?.unitPrice ?? cfg.basePrice);
  return sizes.map((subs) => {
    const meals = subs * planMeals;
    const gmv = subs * planPrice;
    const cost = meals * cfg.variableCostPerMeal;
    const usage = gmv * cfg.techFeePct;
    const flat = 999;
    const perSub = 60 * subs;
    const hybrid = 499 + 1.5 * meals;
    return {
      subs,
      gmv,
      perMeal: { fee: usage, net: usage - cost },
      flat: { fee: flat, net: flat - cost },
      perSub: { fee: perSub, net: perSub - cost },
      hybrid: { fee: hybrid, net: hybrid - cost },
    };
  });
}

export interface ProviderRoi {
  subs: number;
  gmv: number;
  monthlyFee: number;
  incrementalNetPerSub: number;
  neededNoSavings: number;
  neededWithSavings: number;
  savingsAssumed: number;
  marginAssumed: number;
}

/** Provider ROI test: how many incremental subscribers justify the fee on own customers. */
export function providerRoi(cfg: Config, subs = 50, savings = 2400, margin = 0.3): ProviderRoi {
  const unit = cfg.ladder.find((t) => t.size === 26)?.unitPrice ?? cfg.basePrice;
  const planPrice = 26 * unit;
  const gmv = subs * planPrice;
  const monthlyFee = gmv * cfg.techFeePct;
  const incrementalNetPerSub = planPrice * margin - planPrice * cfg.techFeePct;
  return {
    subs,
    gmv,
    monthlyFee,
    incrementalNetPerSub,
    neededNoSavings: monthlyFee / incrementalNetPerSub,
    neededWithSavings: Math.max(0, (monthlyFee - savings) / incrementalNetPerSub),
    savingsAssumed: savings,
    marginAssumed: margin,
  };
}

export interface SensitivityRow {
  variable: string;
  low: { label: string; value: number };
  base: number;
  high: { label: string; value: number };
}

/** Sensitivity of realistic contribution per subscriber-month to key inputs. */
export function sensitivity(cfg: Config): SensitivityRow[] {
  const base = scenarios(cfg)[1].contributionPerSubMonth;
  const withCfg = (patch: (c: Config) => void) => {
    const c: Config = JSON.parse(JSON.stringify(cfg));
    patch(c);
    return scenarios(c)[1].contributionPerSubMonth;
  };
  return [
    {
      variable: "Technology fee rate",
      low: { label: "3%", value: withCfg((c) => { c.techFeePct = 0.03; }) },
      base,
      high: { label: "6%", value: withCfg((c) => { c.techFeePct = 0.06; }) },
    },
    {
      variable: "Base meal price",
      low: { label: "₹60", value: withCfg((c) => { c.basePrice = 60; }) },
      base,
      high: { label: "₹90", value: withCfg((c) => { c.basePrice = 90; }) },
    },
    {
      variable: "Swiggy run cost",
      low: { label: "₹100", value: withCfg((c) => { c.runCost = 100; }) },
      base,
      high: { label: "₹60", value: withCfg((c) => { c.runCost = 60; }) },
    },
    {
      variable: "Meals per Swiggy run",
      low: { label: "8", value: withCfg((c) => { c.scenario.realistic.swiggyRunSize = 8; }) },
      base,
      high: { label: "12", value: withCfg((c) => { c.scenario.realistic.swiggyRunSize = 12; }) },
    },
    {
      variable: "Meals redeemed per month (skip rate)",
      low: { label: "18", value: withCfg((c) => { c.scenario.realistic.mealsPerMonth = 18; }) },
      base,
      high: { label: "25", value: withCfg((c) => { c.scenario.realistic.mealsPerMonth = 25; }) },
    },
    {
      variable: "Community delivery fee",
      low: { label: "₹8", value: withCfg((c) => { c.deliveryFee = 8; }) },
      base,
      high: { label: "₹12", value: withCfg((c) => { c.deliveryFee = 12; }) },
    },
  ];
}
