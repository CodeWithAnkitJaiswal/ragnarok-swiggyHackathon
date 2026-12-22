import type { Config } from "./config";
import { techFee } from "./fees";

/**
 * Delivery economics. Pure functions only.
 *
 * Four cost-recovery classes are kept apart on purpose:
 *  - fee_only: the delivery fee alone covers the run cost
 *  - contribution_supported: the fee falls short, the technology-fee contribution covers the gap
 *  - reserve_funded: net negative, funded from the Delivery Variance Reserve (DVR)
 *  - provider_managed: the mess delivers for a stipend instead of a Swiggy run
 */

export type DeliveryClass = "none" | "fee_only" | "contribution_supported" | "reserve_funded" | "provider_managed";

export const CLASS_LABEL: Record<DeliveryClass, string> = {
  none: "No delivery",
  fee_only: "Fee-only break-even",
  contribution_supported: "Contribution-supported",
  reserve_funded: "Reserve-funded",
  provider_managed: "Provider-managed fulfilment",
};

export const CLASS_HELP: Record<DeliveryClass, string> = {
  none: "No confirmed meals.",
  fee_only: "Delivery fees alone recover the run cost.",
  contribution_supported: "Delivery fees fall short. The technology-fee contribution covers the gap.",
  reserve_funded: "Net negative. Funded from the Delivery Variance Reserve, never charged to students.",
  provider_managed: "The mess delivers and is paid a per-meal stipend. Cheaper than a Swiggy run at small batch sizes.",
};

export interface RunPlan {
  meals: number;
  cost: number;
}

export interface OverflowPlan {
  meals: number;
  choice: "provider_stipend" | "doorstep" | "second_run";
  cost: number;
}

export interface BatchEconomics {
  n: number;
  cls: DeliveryClass;
  runs: RunPlan[];
  overflow?: OverflowPlan;
  feeRevenue: number;
  deliveryCost: number;
  /** Fees minus delivery cost. Excludes the technology-fee contribution. */
  deliveryMargin: number;
  techContribution: number;
  netMargin: number;
  fundedBy: "fees" | "contribution" | "reserve" | "provider_stipend";
  /** Fallback ladder steps in order of preference, with the one this batch resolves to. */
  fallback: string[];
  notes: string[];
}

export function feeOnlyBreakEven(cfg: Pick<Config, "runCost" | "deliveryFee">): number {
  return Math.ceil(cfg.runCost / cfg.deliveryFee - 1e-9);
}

export function techContributionPerMeal(cfg: Config, price = cfg.basePrice): number {
  return techFee(cfg, price) - cfg.variableCostPerMeal - cfg.deliveryTrackingCost;
}

export interface ClassifyOptions {
  providerCanDeliver: boolean;
  price?: number;
}

export function classifyBatch(n: number, cfg: Config, opts: ClassifyOptions = { providerCanDeliver: true }): BatchEconomics {
  const tech = techContributionPerMeal(cfg, opts.price ?? cfg.basePrice);
  if (n <= 0) {
    return {
      n: 0,
      cls: "none",
      runs: [],
      feeRevenue: 0,
      deliveryCost: 0,
      deliveryMargin: 0,
      techContribution: 0,
      netMargin: 0,
      fundedBy: "fees",
      fallback: [],
      notes: [],
    };
  }
  const notes: string[] = [];
  const feeRevenue = cfg.deliveryFee * n;
  const fullRuns = Math.floor(n / cfg.carryCap);
  const remainder = n - fullRuns * cfg.carryCap;
  const runs: RunPlan[] = [];
  let overflow: OverflowPlan | undefined;
  let deliveryCost = 0;

  const feeOnlyN = feeOnlyBreakEven(cfg);
  const providerManagedCost = (m: number) => cfg.providerStipend * m;
  const doorstepCostFn = (m: number) => cfg.doorstepCost * m;

  // Small batch: not worth a Swiggy run. Resolve to provider-managed or platform-funded doorstep.
  const smallBatch = fullRuns === 0 && remainder < cfg.reserveFloor;
  const netIfRun = (r: number) => cfg.deliveryFee * r - cfg.runCost + tech * r;

  if (smallBatch) {
    if (opts.providerCanDeliver) {
      deliveryCost = providerManagedCost(n);
      runs.push({ meals: n, cost: deliveryCost });
      const deliveryMargin = feeRevenue - deliveryCost;
      notes.push(`Mess delivers at a ₹${cfg.providerStipend}/meal stipend. Cheaper than a Swiggy run below ~${(cfg.runCost / cfg.providerStipend).toFixed(1)} meals.`);
      return {
        n,
        cls: "provider_managed",
        runs,
        feeRevenue,
        deliveryCost,
        deliveryMargin,
        techContribution: tech * n,
        netMargin: deliveryMargin + tech * n,
        fundedBy: "provider_stipend",
        fallback: ["Provider-managed delivery"],
        notes,
      };
    }
    deliveryCost = doorstepCostFn(n);
    runs.push({ meals: n, cost: deliveryCost });
    const deliveryMargin = feeRevenue - deliveryCost;
    notes.push("This mess has no delivery staff. Platform-funded doorstep delivery from the reserve (capped). Students pay nothing extra.");
    return {
      n,
      cls: "reserve_funded",
      runs,
      feeRevenue,
      deliveryCost,
      deliveryMargin,
      techContribution: tech * n,
      netMargin: deliveryMargin + tech * n,
      fundedBy: "reserve",
      fallback: ["Consolidate with a nearby route", "Alternative scheduled Swiggy route", "Platform-funded doorstep delivery"],
      notes,
    };
  }

  // One or more Swiggy runs.
  for (let i = 0; i < fullRuns; i++) {
    runs.push({ meals: cfg.carryCap, cost: cfg.runCost });
    deliveryCost += cfg.runCost;
  }
  if (remainder > 0) {
    const secondRunCost = cfg.runCost;
    const options: OverflowPlan[] = [];
    if (opts.providerCanDeliver) options.push({ meals: remainder, choice: "provider_stipend", cost: providerManagedCost(remainder) });
    options.push({ meals: remainder, choice: "doorstep", cost: doorstepCostFn(remainder) });
    if (remainder >= feeOnlyN || fullRuns === 0) options.push({ meals: remainder, choice: "second_run", cost: secondRunCost });
    if (fullRuns === 0) {
      // First run, not overflow.
      runs.push({ meals: remainder, cost: cfg.runCost });
      deliveryCost += cfg.runCost;
    } else {
      overflow = options.sort((a, b) => a.cost - b.cost)[0];
      deliveryCost += overflow.cost;
      runs.push({ meals: remainder, cost: overflow.cost });
      notes.push(
        `Over the ${cfg.carryCap}-meal carrying cap by ${remainder}. Overflow served by ${overflow.choice.replace("_", " ")} (₹${overflow.cost}).`,
      );
    }
  } else if (fullRuns > 1) {
    notes.push(`${fullRuns} staggered runs of ${cfg.carryCap} meals.`);
  }

  const deliveryMargin = feeRevenue - deliveryCost;
  const net = deliveryMargin + tech * n;
  const firstRunMeals = Math.min(n, cfg.carryCap);
  let cls: DeliveryClass;
  let fundedBy: BatchEconomics["fundedBy"];
  if (deliveryMargin >= 0 && firstRunMeals >= feeOnlyN) {
    cls = "fee_only";
    fundedBy = "fees";
  } else if (net >= 0 && netIfRun(firstRunMeals) >= 0) {
    cls = "contribution_supported";
    fundedBy = "contribution";
    notes.push(`Fees short by ₹${Math.abs(deliveryMargin).toFixed(0)}. Covered by ₹${(tech * n).toFixed(1)} technology-fee contribution.`);
  } else {
    cls = "reserve_funded";
    fundedBy = "reserve";
    notes.push(`Net ₹${net.toFixed(1)}. Funded from the Delivery Variance Reserve. Students are never charged extra.`);
  }
  return {
    n,
    cls,
    runs,
    overflow,
    feeRevenue,
    deliveryCost,
    deliveryMargin,
    techContribution: tech * n,
    netMargin: net,
    fundedBy,
    fallback: ["Swiggy scheduled run"],
    notes,
  };
}

// ---------------------------------------------------------------------------
// Probability: independent confirmations
// ---------------------------------------------------------------------------

function logFactorial(n: number): number {
  let s = 0;
  for (let i = 2; i <= n; i++) s += Math.log(i);
  return s;
}

export function binomialPmf(S: number, q: number, k: number): number {
  if (k < 0 || k > S) return 0;
  if (q <= 0) return k === 0 ? 1 : 0;
  if (q >= 1) return k === S ? 1 : 0;
  const lc = logFactorial(S) - logFactorial(k) - logFactorial(S - k);
  return Math.exp(lc + k * Math.log(q) + (S - k) * Math.log(1 - q));
}

/** P(n < k) where n ~ Binomial(S, q). */
export function probLessThan(S: number, q: number, k: number): number {
  let p = 0;
  for (let i = 0; i < k && i <= S; i++) p += binomialPmf(S, q, i);
  return Math.min(1, p);
}

/** P(n > k). */
export function probGreaterThan(S: number, q: number, k: number): number {
  let p = 0;
  for (let i = k + 1; i <= S; i++) p += binomialPmf(S, q, i);
  return Math.min(1, p);
}

export interface ProbabilityRow {
  S: number;
  q: number;
  belowReserveFloor: number;
  belowFeeOnly: number;
  aboveCap: number;
}

export function probabilityTable(cfg: Config, subscribers: number[], qs: number[]): ProbabilityRow[] {
  const rows: ProbabilityRow[] = [];
  for (const S of subscribers) {
    for (const q of qs) {
      rows.push({
        S,
        q,
        belowReserveFloor: probLessThan(S, q, cfg.reserveFloor),
        belowFeeOnly: probLessThan(S, q, feeOnlyBreakEven(cfg)),
        aboveCap: probGreaterThan(S, q, cfg.carryCap),
      });
    }
  }
  return rows;
}

// ---------------------------------------------------------------------------
// Policies and expected margin
// ---------------------------------------------------------------------------

export type DeliveryPolicy = "always_swiggy_run" | "adaptive_provider_fallback";

export const POLICY_LABEL: Record<DeliveryPolicy, string> = {
  always_swiggy_run: "Always run Swiggy (overflow by doorstep)",
  adaptive_provider_fallback: "Swiggy run at or above the floor, otherwise mess delivers (overflow by mess)",
};

/** Delivery-line margin: delivery fees minus delivery cost. Excludes tech contribution. */
export function policyMargin(policy: DeliveryPolicy, n: number, cfg: Config): number {
  if (n <= 0) return 0;
  const run = Math.min(n, cfg.carryCap);
  const over = n - run;
  if (policy === "always_swiggy_run") {
    return cfg.deliveryFee * run - cfg.runCost + over * (cfg.deliveryFee - cfg.doorstepCost);
  }
  if (run >= cfg.reserveFloor) {
    return cfg.deliveryFee * run - cfg.runCost + over * (cfg.deliveryFee - cfg.providerStipend);
  }
  return n * (cfg.deliveryFee - cfg.providerStipend);
}

export function expectedMargin(policy: DeliveryPolicy, S: number, q: number, cfg: Config): number {
  let e = 0;
  for (let n = 0; n <= S; n++) e += binomialPmf(S, q, n) * policyMargin(policy, n, cfg);
  return e;
}

export interface Shock {
  key: string;
  label: string;
  q: number;
  weight: number;
}

/** Correlated demand shocks: holidays, exams, festivals and semester breaks break independence. */
export const DEFAULT_SHOCKS: Shock[] = [
  { key: "normal", label: "Normal weeks", q: 0.7, weight: 0.7 },
  { key: "exam_festival", label: "Exams and festivals", q: 0.5, weight: 0.2 },
  { key: "break", label: "Undeclared break", q: 0.15, weight: 0.1 },
];

export interface ShockRow {
  label: string;
  q: number;
  weight: number;
  always: number;
  adaptive: number;
}

export function shockTable(S: number, cfg: Config, shocks: Shock[] = DEFAULT_SHOCKS): { rows: ShockRow[]; weightedAlways: number; weightedAdaptive: number } {
  const rows = shocks.map((s) => ({
    label: s.label,
    q: s.q,
    weight: s.weight,
    always: expectedMargin("always_swiggy_run", S, s.q, cfg),
    adaptive: expectedMargin("adaptive_provider_fallback", S, s.q, cfg),
  }));
  return {
    rows,
    weightedAlways: rows.reduce((a, r) => a + r.weight * r.always, 0),
    weightedAdaptive: rows.reduce((a, r) => a + r.weight * r.adaptive, 0),
  };
}

// ---------------------------------------------------------------------------
// Seeded Monte Carlo
// ---------------------------------------------------------------------------

export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export interface SimulationInput {
  S: number;
  days: number;
  seed: number;
  policy: DeliveryPolicy;
  shocks: Shock[];
}

export interface SimulationResult {
  days: number;
  meanMargin: number;
  meanConfirmed: number;
  worstDay: number;
  shareBelowFloor: number;
  classShare: Record<DeliveryClass, number>;
  /** Cumulative reserve draw: sum of negative daily margins. */
  reserveDraw: number;
}

export function simulate(input: SimulationInput, cfg: Config): SimulationResult {
  const rnd = mulberry32(input.seed);
  const total = input.shocks.reduce((a, s) => a + s.weight, 0);
  let margin = 0;
  let confirmed = 0;
  let worst = Infinity;
  let below = 0;
  let reserve = 0;
  const cls: Record<DeliveryClass, number> = { none: 0, fee_only: 0, contribution_supported: 0, reserve_funded: 0, provider_managed: 0 };
  for (let d = 0; d < input.days; d++) {
    let u = rnd() * total;
    let q = input.shocks[input.shocks.length - 1].q;
    for (const s of input.shocks) {
      if (u < s.weight) {
        q = s.q;
        break;
      }
      u -= s.weight;
    }
    let n = 0;
    for (let i = 0; i < input.S; i++) if (rnd() < q) n++;
    const m = policyMargin(input.policy, n, cfg);
    margin += m;
    confirmed += n;
    if (m < worst) worst = m;
    if (n < cfg.reserveFloor) below++;
    if (m < 0) reserve += -m;
    cls[classifyBatch(n, cfg).cls]++;
  }
  const classShare = Object.fromEntries(Object.entries(cls).map(([k, v]) => [k, v / input.days])) as Record<DeliveryClass, number>;
  return {
    days: input.days,
    meanMargin: margin / input.days,
    meanConfirmed: confirmed / input.days,
    worstDay: worst === Infinity ? 0 : worst,
    shareBelowFloor: below / input.days,
    classShare,
    reserveDraw: reserve,
  };
}

// ---------------------------------------------------------------------------
// Activation threshold calculator (configurable, NOT validated)
// ---------------------------------------------------------------------------

export interface ThresholdInput {
  runCost: number;
  fee: number;
  q: number;
  cap: number;
  /** Tolerated shortfall per meal, funded from the DVR. */
  tolerance: number;
  reserveFloor: number;
  /** Max acceptable probability of a batch below the reserve floor. */
  epsilon: number;
}

export interface ThresholdResult {
  feeOnly: number;
  withTolerance: number;
  riskBased: number | null;
  recommended: number;
  expectedMeals: number;
  capacityNote: string | null;
}

export function activationThresholdCalc(i: ThresholdInput): ThresholdResult {
  const ceil = (x: number) => Math.ceil(x - 1e-9);
  const feeOnly = ceil(i.runCost / (i.fee * i.q));
  const withTolerance = ceil(i.runCost / ((i.fee + i.tolerance) * i.q));
  let riskBased: number | null = null;
  for (let S = i.reserveFloor; S <= 80; S++) {
    if (probLessThan(S, i.q, i.reserveFloor) <= i.epsilon) {
      riskBased = S;
      break;
    }
  }
  const recommended = Math.max(withTolerance, riskBased ?? withTolerance);
  const expectedMeals = recommended * i.q;
  const capacityNote =
    expectedMeals > i.cap
      ? `Expected ${expectedMeals.toFixed(1)} meals exceeds the ${i.cap}-meal carrying cap. Plan two staggered runs or a provider stipend for overflow.`
      : null;
  return { feeOnly, withTolerance, riskBased, recommended, expectedMeals, capacityNote };
}
