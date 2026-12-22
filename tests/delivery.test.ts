import { describe, expect, it } from "vitest";
import { DEFAULT_CONFIG } from "@/domain/config";
import {
  activationThresholdCalc,
  classifyBatch,
  expectedMargin,
  feeOnlyBreakEven,
  probGreaterThan,
  probLessThan,
  shockTable,
  simulate,
  DEFAULT_SHOCKS,
  techContributionPerMeal,
} from "@/domain/delivery";
import { contributionPerMeal, providerRoi, scenarios } from "@/domain/economics";

const cfg = DEFAULT_CONFIG;
const near = (a: number, b: number, tol: number) => expect(Math.abs(a - b)).toBeLessThanOrEqual(tol);

describe("probability of low confirmation (AC-14)", () => {
  it("14 subscribers at 70%: P(n<7) is about 3.15%", () => near(probLessThan(14, 0.7, 7), 0.0315, 0.0005));
  it("14 subscribers at 80%: P(n<7) is about 0.24%", () => near(probLessThan(14, 0.8, 7), 0.0024, 0.0002));
  it("matches the S=14 table row for q=0.6", () => {
    near(probLessThan(14, 0.6, 7), 0.15, 0.005);
    near(probGreaterThan(14, 0.6, 12), 0.008, 0.002);
  });
  it("matches the S=12 row for q=0.8", () => near(probLessThan(12, 0.8, 7), 0.019, 0.002));
  it("probabilities are monotone in q", () => {
    expect(probLessThan(14, 0.5, 7)).toBeGreaterThan(probLessThan(14, 0.7, 7));
    expect(probLessThan(14, 0.7, 7)).toBeGreaterThan(probLessThan(14, 0.8, 7));
  });
});

describe("delivery cost-recovery classes (AC-13)", () => {
  it("fee-only break-even is 9 meals at 84 / 10", () => expect(feeOnlyBreakEven(cfg)).toBe(9));

  it("tech contribution per Swiggy-delivered meal is 0.875", () => near(techContributionPerMeal(cfg), 0.875, 1e-9));

  it("n=9 is fee-only with +6 run margin", () => {
    const b = classifyBatch(9, cfg);
    expect(b.cls).toBe("fee_only");
    expect(b.deliveryMargin).toBe(6);
  });
  it("n=10 -> +16 and n=12 -> +36 run margin", () => {
    expect(classifyBatch(10, cfg).deliveryMargin).toBe(16);
    expect(classifyBatch(12, cfg).deliveryMargin).toBe(36);
  });
  it("n=8 is contribution-supported (-4 + 7.0 = +3.0)", () => {
    const b = classifyBatch(8, cfg);
    expect(b.cls).toBe("contribution_supported");
    expect(b.deliveryMargin).toBe(-4);
    near(b.netMargin, 3, 1e-9);
  });
  it("n=7 is reserve-funded (-14 + 6.125 = -7.875)", () => {
    const b = classifyBatch(7, cfg);
    expect(b.cls).toBe("reserve_funded");
    near(b.netMargin, -7.875, 1e-9);
    expect(b.fundedBy).toBe("reserve");
  });
  it("n=6 and below resolve to provider-managed when the mess can deliver", () => {
    const b = classifyBatch(6, cfg, { providerCanDeliver: true });
    expect(b.cls).toBe("provider_managed");
    expect(b.deliveryMargin).toBe(12); // (10 - 8) x 6
  });
  it("n=6 for a mess without delivery staff is platform-funded doorstep from the reserve", () => {
    const b = classifyBatch(6, cfg, { providerCanDeliver: false });
    expect(b.cls).toBe("reserve_funded");
    expect(b.deliveryMargin).toBe(60 - 6 * cfg.doorstepCost);
  });
  it("overflow beyond the 12-meal cap is priced by the cheapest allowed option", () => {
    const b = classifyBatch(14, cfg, { providerCanDeliver: true });
    expect(b.runs[0].meals).toBe(12);
    expect(b.overflow?.meals).toBe(2);
    expect(b.overflow?.choice).toBe("provider_stipend");
    expect(b.deliveryCost).toBe(84 + 16);
    const noStaff = classifyBatch(14, cfg, { providerCanDeliver: false });
    expect(noStaff.overflow?.choice).toBe("doorstep");
    expect(noStaff.deliveryCost).toBe(84 + 64);
  });
  it("24 meals schedule two staggered runs", () => {
    const b = classifyBatch(24, cfg);
    expect(b.runs).toHaveLength(2);
    expect(b.deliveryCost).toBe(168);
    expect(b.deliveryMargin).toBe(240 - 168);
  });
  it("large overflow without staff uses a second run when cheaper", () => {
    const b = classifyBatch(12 + 11, cfg, { providerCanDeliver: false });
    expect(b.overflow?.choice).toBe("second_run");
  });
  it("zero meals produce no delivery", () => expect(classifyBatch(0, cfg).cls).toBe("none"));
});

describe("correlated shocks and expected margin", () => {
  it("S=14 expected margin under both policies at q=0.8 and 0.7 (always-run with doorstep overflow)", () => {
    near(expectedMargin("always_swiggy_run", 14, 0.8, cfg), 20.3, 0.2);
    near(expectedMargin("always_swiggy_run", 14, 0.7, cfg), 12.3, 0.2);
    near(expectedMargin("adaptive_provider_fallback", 14, 0.8, cfg), 26.2, 0.2);
    near(expectedMargin("adaptive_provider_fallback", 14, 0.7, cfg), 14.8, 0.3);
    near(expectedMargin("adaptive_provider_fallback", 14, 0.5, cfg), 2.9, 0.2);
    near(expectedMargin("adaptive_provider_fallback", 14, 0.15, cfg), 4.2, 0.2);
  });
  it("always-running Swiggy collapses in an undeclared break; the adaptive policy stays positive", () => {
    expect(expectedMargin("always_swiggy_run", 14, 0.15, cfg)).toBeLessThan(-30);
    expect(expectedMargin("adaptive_provider_fallback", 14, 0.15, cfg)).toBeGreaterThan(0);
  });
  it("the weighted year favours the adaptive policy", () => {
    const t = shockTable(14, cfg, DEFAULT_SHOCKS);
    expect(t.weightedAdaptive).toBeGreaterThan(t.weightedAlways);
  });
  it("seeded Monte Carlo is deterministic and close to the exact expectation", () => {
    const shocks = [{ key: "n", label: "n", q: 0.7, weight: 1 }];
    const a = simulate({ S: 14, days: 4000, seed: 42, policy: "adaptive_provider_fallback", shocks }, cfg);
    const b = simulate({ S: 14, days: 4000, seed: 42, policy: "adaptive_provider_fallback", shocks }, cfg);
    expect(a.meanMargin).toBe(b.meanMargin);
    near(a.meanMargin, expectedMargin("adaptive_provider_fallback", 14, 0.7, cfg), 0.8);
  });
});

describe("activation threshold calculator", () => {
  it("fee-only break-even at q=0.7 is 12 subscribers; the 14 default is not special", () => {
    const r = activationThresholdCalc({ runCost: 84, fee: 10, q: 0.7, cap: 12, tolerance: 2, reserveFloor: 7, epsilon: 0.05 });
    expect(r.feeOnly).toBe(12);
    expect(r.withTolerance).toBe(10);
    expect(r.recommended).toBeGreaterThanOrEqual(r.withTolerance);
  });
  it("responds to inputs", () => {
    const hi = activationThresholdCalc({ runCost: 100, fee: 8, q: 0.7, cap: 12, tolerance: 0, reserveFloor: 7, epsilon: 0.05 });
    const lo = activationThresholdCalc({ runCost: 60, fee: 12, q: 0.7, cap: 12, tolerance: 0, reserveFloor: 7, epsilon: 0.05 });
    expect(hi.feeOnly).toBeGreaterThan(lo.feeOnly);
  });
});

describe("unit economics computed from config (AC-21)", () => {
  it("per-meal contributions match the build plan", () => {
    const rows = Object.fromEntries(contributionPerMeal(cfg).map((r) => [r.mode, r.contribution]));
    near(rows["Dine-in or pickup"], 1.375, 1e-9);
    near(rows["Provider delivery"], 0.875, 1e-9);
    near(rows["Swiggy run, 8 meals"], 0.375, 1e-9);
    near(rows["Swiggy run, 10 meals"], 2.475, 1e-9);
    near(rows["Swiggy run, 12 meals"], 3.875, 1e-9);
    near(rows["Swiggy run, 6 meals"], -3.125, 1e-9);
    near(rows["Guest meal at ₹95"], 7.5, 1e-9);
    near(rows["First plan (Swiggy-acquired), per meal over 26"], 200 / 26 - 2, 1e-9);
  });
  it("scenario contributions round to 18 / 32 / 52", () => {
    const s = scenarios(cfg);
    expect(Math.round(s[0].contributionPerSubMonth)).toBe(18);
    expect(Math.round(s[1].contributionPerSubMonth)).toBe(32);
    expect(Math.round(s[2].contributionPerSubMonth)).toBe(52);
    near(s[0].ltvCacSwiggy, 0.62, 0.02);
    near(s[1].ltvCacSwiggy, 1.44, 0.03);
    near(s[2].ltvCacSwiggy, 3.5, 0.05);
    near(s[0].ltvCacProvider, 1.1, 0.06);
    near(s[1].ltvCacProvider, 2.6, 0.06);
    near(s[2].ltvCacProvider, 7.9, 0.1);
    near(s[1].breakEvenSubscribers, 3200, 100);
  });
  it("recalculates when config changes and the provider ROI example holds", () => {
    const changed = { ...cfg, techFeePct: 0.06 };
    expect(scenarios(changed)[1].contributionPerSubMonth).toBeGreaterThan(scenarios(cfg)[1].contributionPerSubMonth);
    const roi = providerRoi(cfg);
    near(roi.monthlyFee, 4387.5, 1);
    near(roi.neededNoSavings, 8.8, 0.1);
    near(roi.neededWithSavings, 4.0, 0.1);
  });
});
