import type { Config } from "./config";

/** Base technology fee on one served meal: pct of price with a floor. */
export function techFee(cfg: Pick<Config, "techFeePct" | "techFeeMin">, price: number): number {
  return Math.max(cfg.techFeeMin, price * cfg.techFeePct);
}

export function addonFee(cfg: Pick<Config, "addonFeePct">, price: number): number {
  return price * cfg.addonFeePct;
}

export function guestFee(cfg: Pick<Config, "guestFeePct">, price: number): number {
  return price * cfg.guestFeePct;
}

export interface MealFee {
  fee: number;
  /** Fee actually charged under the first-plan cap, for tracking accrual. */
  firstPlanPortion: number;
}

/**
 * Fee on one served pass meal.
 * Swiggy-acquired, first plan: firstPlanFeePct per served meal until the per-subscriber cap is reached
 * (replaces the base fee for that plan). Otherwise the base technology fee.
 */
export function passMealFee(
  cfg: Config,
  price: number,
  opts: { firstPlanSwiggyAcquired: boolean; accrued: number },
): MealFee {
  if (opts.firstPlanSwiggyAcquired) {
    const remaining = Math.max(0, cfg.firstPlanFeeCap - opts.accrued);
    const fee = Math.min(price * cfg.firstPlanFeePct, remaining);
    return { fee, firstPlanPortion: fee };
  }
  return { fee: techFee(cfg, price), firstPlanPortion: 0 };
}

export const round2 = (n: number) => Math.round(n * 100) / 100;
export const rupee = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const rupee2 = (n: number) => `₹${round2(n).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;
