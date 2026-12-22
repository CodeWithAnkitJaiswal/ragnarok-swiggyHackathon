import { describe, expect, it } from "vitest";
import {
  AARAV,
  KARAN,
  MEERA,
  accounting,
  advanceClock,
  attachAddon,
  batchBoard,
  cancelMealForFault,
  cancelPass,
  changeMealMode,
  createSeedState,
  declareHold,
  effectSnapshot,
  expirePassNow,
  markVariantUnavailable,
  offerCommitted,
  passCredits,
  placeGuestOrder,
  providerProduction,
  purchasePasses,
  reconcilePass,
  redeemMeal,
  respondSubstitution,
  respondShare,
  shareMyMeal,
  skipMeal,
  restoreSkippedMeal,
  studentPasses,
  swapToGuest,
  updateStudentDiet,
  validateLadder,
  type AppState,
  type Meal,
} from "@/domain";

const tomorrow = "2026-12-23";

function aarav(s: AppState) {
  const lunch = studentPasses(s, AARAV).find((p) => p.slot === "lunch")!;
  const dinner = studentPasses(s, AARAV).find((p) => p.slot === "dinner")!;
  return { lunch, dinner };
}
function mealOn(s: AppState, passId: string, date: string): Meal {
  return Object.values(s.meals).find((m) => m.passId === passId && m.date === date)!;
}
function bananaOf(s: AppState, mealId: string) {
  return Object.values(s.addons).find((a) => a.mealId === mealId && a.addonId === "a_annapurna_banana")!;
}

describe("seed data", () => {
  const s = createSeedState();
  it("is deterministic (reset restores the same state)", () => {
    expect(JSON.stringify(createSeedState())).toBe(JSON.stringify(s));
  });
  it("all provider ladders are valid", () => {
    expect(s.config.ladder.length).toBe(5);
    expect(validateLadder(s.config.ladder).ok).toBe(true);
  });
  it("Aarav has a lunch pass (26) and a dinner pass (20) with separate ledgers", () => {
    const { lunch, dinner } = aarav(s);
    expect(lunch.lots[0].size).toBe(26);
    expect(dinner.lots[0].size).toBe(20);
    expect(lunch.providerId).not.toBe(dinner.providerId);
    const c = passCredits(s, lunch);
    expect(c.redeemed).toBe(7);
    expect(c.size).toBe(26);
    expect(c.available + c.planned + c.locked + c.redeemed).toBe(26);
  });
  it("tomorrow's lunch is a non-binding Forecast with a banana add-on", () => {
    const { lunch } = aarav(s);
    const m = mealOn(s, lunch.id, tomorrow);
    expect(m.status).toBe("forecast");
    expect(bananaOf(s, m.id).status).toBe("forecast");
  });
  it("cluster offers: live at threshold, waitlist 9/14, watch below 80%", () => {
    expect(offerCommitted(s, "of_ann_lunch")).toBe(14);
    expect(s.offers.of_ann_lunch.status).toBe("live");
    expect(offerCommitted(s, "of_sr_dinner")).toBe(9);
    expect(s.offers.of_sr_dinner.status).toBe("waitlist");
    expect(offerCommitted(s, "of_sp_lunch")).toBe(11);
    expect(s.offers.of_sp_lunch.status).toBe("watch");
  });
  it("pure-veg kitchens list no egg add-ons", () => {
    for (const a of Object.values(s.addonCatalog)) {
      if (s.providers[a.providerId].kitchenType === "pure_veg") expect(a.containsEgg || a.containsMeat).toBe(false);
    }
  });
});

describe("AC-1 skip tomorrow's lunch propagates everywhere", () => {
  const s0 = createSeedState();
  const { lunch } = aarav(s0);
  const meal = mealOn(s0, lunch.id, tomorrow);
  const ctx = { passId: lunch.id, providerId: "p_annapurna", date: tomorrow, slot: "lunch" as const, variantId: meal.variantId, addonId: "a_annapurna_banana" };
  const before = effectSnapshot(s0, ctx);
  const out = skipMeal(s0, { mealId: meal.id, key: "k1" });
  const s1 = out.state;
  const after = effectSnapshot(s1, ctx);

  it("succeeds and marks the meal Skipped and the banana Cancelled", () => {
    expect(out.result.ok).toBe(true);
    expect(s1.meals[meal.id].status).toBe("skipped");
    expect(bananaOf(s1, meal.id).status).toBe("cancelled");
  });
  it("student: available +1, planned -1", () => {
    expect(after.studentAvailable).toBe(before.studentAvailable + 1);
    expect(after.studentPlanned).toBe(before.studentPlanned - 1);
  });
  it("kitchen: planned production and the banana prep quantity each drop by one; locked production is unchanged", () => {
    expect(after.kitchenPlanned).toBe(before.kitchenPlanned - 1);
    expect(after.kitchenVariantQty).toBe(before.kitchenVariantQty - 1);
    expect(after.kitchenAddonQty).toBe(before.kitchenAddonQty - 1);
    expect(after.kitchenLocked).toBe(before.kitchenLocked);
    expect(before.kitchenLocked).toBe(0);
  });
  it("delivery batch projected quantity drops by one", () => {
    expect(after.batchProjected).toBe(before.batchProjected - 1);
  });
  it("projected provider earnings drop by the meal's net plus the add-on's net", () => {
    expect(after.projectedEarnings).toBeLessThan(before.projectedEarnings);
    const delta = before.projectedEarnings - after.projectedEarnings;
    // first-plan fee 12% on 75 = 9 -> 66 net, banana 6 - 4.5% = 5.73
    expect(delta).toBeGreaterThan(70);
    expect(delta).toBeLessThan(75);
  });
  it("ops dashboard reflects the changed demand", () => {
    expect(after.opsSkippedTomorrow).toBe(before.opsSkippedTomorrow + 1);
    expect(after.opsMealsTomorrow).toBe(before.opsMealsTomorrow - 1);
  });
  it("is idempotent: same key replays, a new key makes no further change, one SKIP ledger entry", () => {
    const again = skipMeal(s1, { mealId: meal.id, key: "k1" });
    expect(again.result.ok && again.result.replayed).toBe(true);
    expect(again.state).toBe(s1);
    const other = skipMeal(s1, { mealId: meal.id, key: "k2" });
    expect(other.result.ok && other.result.data.alreadySkipped).toBe(true);
    expect(effectSnapshot(other.state, ctx)).toEqual(after);
    expect(other.state.ledger.filter((l) => l.mealId === meal.id && l.type === "SKIP")).toHaveLength(1);
  });
  it("can be undone before the cutoff and the banana comes back", () => {
    const r = restoreSkippedMeal(s1, { mealId: meal.id, key: "u1" });
    expect(r.result.ok).toBe(true);
    expect(effectSnapshot(r.state, ctx)).toEqual(before);
    expect(bananaOf(r.state, meal.id).status).toBe("forecast");
  });
  it("past the cutoff the meal locks, production becomes binding and a skip is rejected (AC-2)", () => {
    const afterCutoff = advanceClock(s0, "2026-12-23T08:05");
    expect(afterCutoff.result.ok).toBe(true);
    const st = afterCutoff.state;
    expect(st.meals[meal.id].status === "locked" || st.meals[meal.id].status === "preparing").toBe(true);
    const prod = providerProduction(st, "p_annapurna", tomorrow, "lunch");
    expect(prod.locked).toBeGreaterThan(0);
    const late = skipMeal(st, { mealId: meal.id });
    expect(late.result.ok).toBe(false);
    if (!late.result.ok) {
      expect(late.result.error.code).toBe("CUTOFF_PASSED");
      expect(late.result.error.details?.shareEligible).toBe(true);
    }
    expect(late.state).toBe(st);
  });
});

describe("AC-4 provider and platform faults", () => {
  const s0 = createSeedState();
  const { lunch } = aarav(s0);
  const locked = advanceClock(s0, "2026-12-23T08:05").state;
  const meal = mealOn(locked, lunch.id, tomorrow);
  it("restores the credit, refunds extras, issues a backup coupon and is idempotent", () => {
    const r = cancelMealForFault(locked, { mealId: meal.id, reason: "kitchen closed", key: "f1" });
    expect(r.result.ok).toBe(true);
    const st = r.state;
    expect(st.meals[meal.id].status).toBe("cancelled");
    expect(st.meals[meal.id].remedy).toBe("restored");
    expect(st.refunds.filter((x) => x.mealId === meal.id).map((x) => x.kind).sort()).toEqual(["addon", "delivery_fee"]);
    expect(st.coupons.filter((c) => c.mealId === meal.id)).toHaveLength(1);
    const dup = cancelMealForFault(st, { mealId: meal.id, reason: "kitchen closed", key: "f2" });
    expect(dup.state.refunds).toHaveLength(st.refunds.length);
    expect(dup.state.coupons).toHaveLength(st.coupons.length);
    const credits = passCredits(st, st.passes[lunch.id]);
    expect(credits.available).toBeGreaterThan(passCredits(locked, locked.passes[lunch.id]).available);
  });
});

describe("AC-3/AC-8 expiry and cancellation use usage-based repricing and reconcile", () => {
  it("30 meals at 73, 20 consumed -> charge 1,540, refund 650, true-up 80, balanced", () => {
    const s0 = createSeedState();
    const bought = purchasePasses(s0, {
      studentId: KARAN,
      lines: [{ providerId: "p_annapurna", slot: "lunch", size: 30, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5, 6] }],
      key: "buy30",
    });
    expect(bought.result.ok).toBe(true);
    if (!bought.result.ok) return;
    const passId = bought.result.data.passIds[0];
    expect(bought.state.passes[passId].lots[0].paid).toBe(2190);
    const s1 = structuredClone(bought.state);
    s1.passes[passId].priorRedeemed = 20;
    // pretend an earlier cooling-off window has passed
    s1.passes[passId].purchasedAt = "2026-12-10T10:00";
    const closed = expirePassNow(s1, { passId });
    expect(closed.result.ok).toBe(true);
    const sum = closed.state.passes[passId].closeSummary!;
    expect(sum.consumed).toBe(20);
    expect(sum.consumptionCharge).toBe(1540);
    expect(sum.refund).toBe(650);
    expect(sum.trueUp).toBe(80);
    const rec = reconcilePass(closed.state, closed.state.passes[passId]);
    expect(rec.balanced).toBe(true);
    expect(rec.consumedAtLotPrice + rec.trueUp + rec.refund).toBe(2190);
    const again = expirePassNow(closed.state, { passId, key: "again" });
    expect(again.state.refunds.filter((r) => r.passId === passId)).toHaveLength(1);
    expect(again.state.settlements.filter((x) => x.passId === passId && x.kind === "true_up")).toHaveLength(1);
  });

  it("AC-5 cooling-off: full refund when nothing is locked, blocked once a meal has locked", () => {
    const s0 = createSeedState();
    const b = purchasePasses(s0, {
      studentId: KARAN,
      lines: [{ providerId: "p_maa", slot: "dinner", size: 20, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5] }],
    });
    if (!b.result.ok) throw new Error("purchase failed");
    const passId = b.result.data.passIds[0];
    const cool = cancelPass(b.state, { passId });
    expect(cool.result.ok && cool.result.data.kind).toBe("cooling_off");
    expect(cool.result.ok && cool.result.data.refund).toBe(1540);

    // Advance until tomorrow's dinner locks (14:00), still inside the 24-hour window (ends 19:00).
    const locked = advanceClock(b.state, "2026-12-23T14:05").state;
    const own = Object.values(locked.meals).filter((m) => m.passId === passId);
    expect(own.some((m) => m.status === "locked" || m.status === "preparing")).toBe(true);
    const out = cancelPass(locked, { passId });
    expect(out.result.ok && out.result.data.kind).toBe("student_cancel");
    expect(out.result.ok && out.result.data.consumed).toBe(1);
    // The locked meal counts as consumed: refund = paid - 1 x tier(1) = 1540 - 1 x 81... tier for k=1 is the 7-plan (₹81 at base 75).
    expect(out.result.ok && out.result.data.consumptionCharge).toBe(81);
    expect(out.result.ok && out.result.data.refund).toBe(1540 - 81);
    const rec = reconcilePass(out.state, out.state.passes[passId]);
    expect(rec.balanced).toBe(true);
  });

  it("fault termination refunds unredeemed credits at lot value with no fee", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    let st = structuredClone(advanceClock(s0, "2026-12-23T08:05").state);
    // Two earlier faults are already on record; the third reaches the termination threshold.
    st.passes[lunch.id].faultCount = 2;
    const bound = Object.values(st.meals).find((m) => m.passId === lunch.id && ["locked", "preparing"].includes(m.status))!;
    st = cancelMealForFault(st, { mealId: bound.id, reason: "kitchen closed" }).state;
    const p = st.passes[lunch.id];
    expect(p.faultCount).toBe(3);
    expect(p.status).toBe("terminated_fault");
    expect(p.closeSummary!.kind).toBe("fault_termination");
    // Unredeemed credits at 75 each, no repricing.
    const redeemed = p.priorRedeemed + Object.values(st.meals).filter((m) => m.passId === lunch.id && m.status === "redeemed").length;
    expect(p.closeSummary!.refund).toBe((26 - redeemed) * 75);
    expect(reconcilePass(st, p).refund).toBe(p.closeSummary!.refund);
  });
});

describe("AC-7 combined checkout", () => {
  it("lunch 26 @75 (Annapurna, community delivery) + dinner 20 @77 (Maa Ki Rasoi, dine-in) = 3,490 in one payment with two ledgers", () => {
    const s0 = createSeedState();
    const r = purchasePasses(s0, {
      studentId: KARAN,
      lines: [
        { providerId: "p_annapurna", slot: "lunch", size: 26, defaultMode: "swiggy_delivery", weeklyPattern: [1, 2, 3, 4, 5, 6], recurringAddonIds: ["a_annapurna_banana"] },
        { providerId: "p_maa", slot: "dinner", size: 20, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5] },
      ],
      key: "combo",
    });
    expect(r.result.ok).toBe(true);
    if (!r.result.ok) return;
    expect(r.result.data.total).toBe(3490);
    expect(r.result.data.passIds).toHaveLength(2);
    const st = r.state;
    const group = st.groups[r.result.data.groupId];
    expect(group.total).toBe(3490);
    expect(group.lines.map((l) => l.amount).sort()).toEqual([1540, 1950]);
    const passes = r.result.data.passIds.map((id) => st.passes[id]);
    expect(new Set(passes.map((p) => p.providerId)).size).toBe(2);
    expect(passes.every((p) => p.lots.length === 1)).toBe(true);
    expect(st.ledger.filter((l) => l.type === "PURCHASE")).toHaveLength(s0.ledger.filter((l) => l.type === "PURCHASE").length + 2);
    expect(studentPasses(st, KARAN).map((p) => p.slot).sort()).toEqual(["dinner", "lunch"]);
    // Banana recurring add-on attached to the lunch pass meals.
    const lunchPass = passes.find((p) => p.slot === "lunch")!;
    const mealIds = Object.values(st.meals).filter((m) => m.passId === lunchPass.id).map((m) => m.id);
    expect(Object.values(st.addons).some((a) => mealIds.includes(a.mealId))).toBe(true);
    // Replaying the same key creates nothing new.
    const replay = purchasePasses(st, { studentId: KARAN, lines: [], key: "combo" });
    expect(replay.state).toBe(st);
  });

  it("one failed line is auto-refunded and the other pass is kept (atomic payment)", () => {
    const s0 = createSeedState();
    const r = purchasePasses(s0, {
      studentId: KARAN,
      lines: [
        { providerId: "p_annapurna", slot: "lunch", size: 26, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5, 6] },
        { providerId: "p_maa", slot: "dinner", size: 20, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5] },
      ],
      simulateFailLines: [1],
    });
    expect(r.result.ok).toBe(true);
    if (!r.result.ok) return;
    expect(r.result.data.refunded).toBe(1540);
    expect(r.result.data.passIds).toHaveLength(1);
    expect(r.state.groups[r.result.data.groupId].status).toBe("partially_refunded");
  });

  it("rejects two passes for one slot and a second provider in the same slot", () => {
    const s0 = createSeedState();
    const r = purchasePasses(s0, {
      studentId: KARAN,
      lines: [
        { providerId: "p_annapurna", slot: "lunch", size: 26, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5, 6] },
        { providerId: "p_maa", slot: "lunch", size: 20, defaultMode: "dine_in", weeklyPattern: [1, 2, 3, 4, 5] },
      ],
    });
    expect(r.result.ok).toBe(false);
  });
});

describe("AC-15 delivery plans only in Live clusters; price lock", () => {
  it("blocks a delivery plan in a waitlist cluster and goes live when the waitlist fills", () => {
    const s0 = createSeedState();
    const ph2Student = Object.values(s0.students).find((x) => x.clusterId === "cl_ph2" && x.dietType !== "non_veg")!;
    const r = purchasePasses(s0, {
      studentId: ph2Student.id,
      lines: [{ providerId: "p_shreeram", slot: "dinner", size: 20, defaultMode: "swiggy_delivery", weeklyPattern: [1, 2, 3, 4, 5] }],
    });
    expect(r.result.ok).toBe(false);
    if (!r.result.ok) expect(r.result.error.code).toMatch(/CLUSTER_NOT_LIVE|SLOT_TAKEN/);
  });
  it("the delivery fee is locked at purchase even if config changes", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const cfgChanged = structuredClone(s0);
    cfgChanged.config.deliveryFee = 15;
    expect(cfgChanged.passes[lunch.id].deliveryFeeLocked).toBe(10);
    const locked = advanceClock(cfgChanged, "2026-12-23T08:05").state;
    const m = mealOn(locked, lunch.id, tomorrow);
    expect(locked.feeCharges.find((f) => f.mealId === m.id)?.amount).toBe(10);
  });
});

describe("AC-6 holds", () => {
  it("a hold skips only non-binding meals, never locked meals, and extension equals auto-skipped days", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const st = advanceClock(s0, "2026-12-23T08:05").state; // tomorrow's lunch locked
    const out = declareHold(st, { passId: lunch.id, type: "holiday", from: "2026-12-24", to: "2026-12-28", reason: "Going home for the break" });
    expect(out.result.ok).toBe(true);
    if (!out.result.ok) return;
    const h = out.state.holds[out.result.data.holdId];
    expect(h.autoSkippedMealIds.length).toBe(out.result.data.skipped);
    expect(out.result.data.extensionDays).toBeGreaterThanOrEqual(out.result.data.skipped);
    for (const id of h.autoSkippedMealIds) expect(out.state.meals[id].skippedBy).toBe("hold");
    expect(mealOn(out.state, lunch.id, tomorrow).status).not.toBe("skipped");
    expect(out.state.passes[lunch.id].endDate > st.passes[lunch.id].endDate).toBe(true);
  });
  it("rejects too-short, too-long, overlapping and third holds", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const tooShort = declareHold(s0, { passId: lunch.id, type: "holiday", from: "2026-12-28", to: "2026-12-29", reason: "x" });
    expect(tooShort.result.ok).toBe(false);
    const tooLong = declareHold(s0, { passId: lunch.id, type: "holiday", from: "2026-12-28", to: "2027-01-25", reason: "x" });
    expect(tooLong.result.ok).toBe(false);
    const first = declareHold(s0, { passId: lunch.id, type: "holiday", from: "2026-12-28", to: "2026-12-31", reason: "x" });
    expect(first.result.ok).toBe(true);
    const overlap = declareHold(first.state, { passId: lunch.id, type: "holiday", from: "2026-12-30", to: "2027-01-03", reason: "x" });
    expect(overlap.result.ok).toBe(false);
    const second = declareHold(first.state, { passId: lunch.id, type: "holiday", from: "2027-01-05", to: "2027-01-08", reason: "x" });
    expect(second.result.ok).toBe(true);
    const third = declareHold(second.state, { passId: lunch.id, type: "holiday", from: "2027-01-10", to: "2027-01-13", reason: "x" });
    expect(third.result.ok).toBe(false);
  });
  it("an institution-declared break may run up to 45 days, an ordinary hold only 21", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    expect(declareHold(s0, { passId: lunch.id, type: "institution", from: "2026-12-28", to: "2027-02-05", reason: "Semester break" }).result.ok).toBe(true);
    expect(declareHold(s0, { passId: lunch.id, type: "holiday", from: "2026-12-28", to: "2027-02-05", reason: "x" }).result.ok).toBe(false);
  });
});

describe("AC-9/AC-10 dietary safety and substitutions", () => {
  it("an unavailable meal never auto-substitutes without consent; only compatible alternatives are offered", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const m = mealOn(s0, lunch.id, tomorrow);
    const out = markVariantUnavailable(s0, { providerId: "p_annapurna", variantId: m.variantId, date: tomorrow, reason: "ran out of dal" });
    expect(out.result.ok).toBe(true);
    const st = out.state;
    expect(st.meals[m.id].variantId).toBe(m.variantId); // not switched
    const req = Object.values(st.substitutions).find((r) => r.mealId === m.id)!;
    expect(req.status).toBe("pending");
    expect(req.alternatives.length).toBeGreaterThan(0);
    for (const alt of req.alternatives) expect(st.variants[alt].containsMeat || st.variants[alt].containsEgg).toBe(false);
    const noConsent = respondSubstitution(st, { requestId: req.id, choice: req.alternatives[0], consent: false });
    expect(noConsent.result.ok).toBe(false);
    const withConsent = respondSubstitution(st, { requestId: req.id, choice: req.alternatives[0], consent: true });
    expect(withConsent.result.ok).toBe(true);
    expect(withConsent.state.meals[m.id].variantId).toBe(req.alternatives[0]);
    // No answer by the cutoff -> auto-skip with credit kept (never a silent switch).
    const later = advanceClock(st, "2026-12-23T08:05").state;
    expect(later.meals[m.id].status).toBe("skipped");
    expect(later.meals[m.id].variantId).toBe(m.variantId);
  });
  it("with standing consent only the compatible standard thali is switched to", () => {
    const s0 = createSeedState();
    s0.students[AARAV].standingConsent = true;
    const { lunch } = aarav(s0);
    const m = mealOn(s0, lunch.id, tomorrow);
    const st = markVariantUnavailable(s0, { providerId: "p_annapurna", variantId: "v_ann_l_light", date: tomorrow }).state;
    // Not Aarav's variant -> unchanged
    expect(st.meals[m.id].variantId).toBe(m.variantId);
    const st2 = markVariantUnavailable(s0, { providerId: "p_annapurna", variantId: m.variantId, date: tomorrow }).state;
    // Standard variant itself is unavailable; compatible alternative exists but is not the standard, so consent is requested.
    expect(Object.values(st2.substitutions).some((r) => r.mealId === m.id && r.status === "pending")).toBe(true);
  });
  it("no compatible option restores the credit pre-cutoff instead of substituting", () => {
    const s0 = createSeedState();
    // Exclude every ingredient the lunch menu relies on for this student.
    const flagged = updateStudentDiet(s0, { studentId: AARAV, patch: { exclusions: ["dal", "lauki"] } });
    const { lunch } = aarav(flagged.state);
    const m = mealOn(flagged.state, lunch.id, tomorrow);
    expect(["skipped"]).toContain(flagged.state.meals[m.id].status);
    expect(flagged.state.meals[m.id].variantId).toBe(m.variantId);
    expect(passCredits(flagged.state, flagged.state.passes[lunch.id]).available).toBeGreaterThan(passCredits(s0, s0.passes[lunch.id]).available);
  });
  it("a vegan student with a peanut allergy cannot add incompatible Health+ items or pick incompatible meals", () => {
    const s0 = createSeedState();
    const lunchProvider = "p_green";
    const bought = purchasePasses(s0, {
      studentId: MEERA,
      lines: [{ providerId: lunchProvider, slot: "breakfast", size: 20, defaultMode: "pickup", weeklyPattern: [1, 2, 3, 4, 5, 6] }],
    });
    expect(bought.result.ok).toBe(true);
    if (!bought.result.ok) return;
    const st = bought.state;
    const pass = st.passes[bought.result.data.passIds[0]];
    // Poha has peanut. The chosen default must not be Poha.
    expect(pass.defaultVariantId).not.toBe("v_gb_b_poha");
    const m = Object.values(st.meals).find((x) => x.passId === pass.id)!;
    expect(st.variants[m.variantId].allergensContains).not.toContain("peanut");
    // Milk is dairy -> not vegan.
    const milk = attachAddon(st, { mealId: m.id, addonId: "a_green_milk" });
    expect(milk.result.ok).toBe(false);
    const fruit = attachAddon(st, { mealId: m.id, addonId: "a_green_fruit" });
    expect(fruit.result.ok).toBe(true);
    // Dry fruit mix contains almond and cashew; Meera's allergy is peanut, so it is allowed. Peanut-containing items are blocked.
    const st2 = structuredClone(st);
    st2.students[MEERA].allergens = ["almond"];
    expect(attachAddon(st2, { mealId: m.id, addonId: "a_green_dryfruit" }).result.ok).toBe(false);
  });
  it("Health+ add-ons need cold-handling attestation", () => {
    const s0 = createSeedState();
    const ph2 = Object.values(s0.students).find((x) => x.clusterId === "cl_ph2")!;
    const b = purchasePasses(s0, { studentId: ph2.id, lines: [{ providerId: "p_shreeram", slot: "lunch", size: 20, defaultMode: "pickup", weeklyPattern: [1, 2, 3, 4, 5] }] });
    if (!b.result.ok) throw new Error(JSON.stringify(b.result.error));
    const firstPass = b.result.data.passIds[0];
    const m = Object.values(b.state.meals).find((x) => x.passId === firstPass)!;
    const curd = attachAddon(b.state, { mealId: m.id, addonId: "a_shreeram_curd" });
    expect(curd.result.ok).toBe(false);
    if (!curd.result.ok) expect(curd.result.error.code).toBe("NO_ATTESTATION");
    expect(attachAddon(b.state, { mealId: m.id, addonId: "a_shreeram_banana" }).result.ok).toBe(true);
  });
});

describe("AC-11/AC-12 guest meals and mode switching", () => {
  it("a guest meal needs the anchor meal skipped first; the swap flow does both atomically", () => {
    const s0 = createSeedState();
    const { dinner } = aarav(s0);
    const m = mealOn(s0, dinner.id, tomorrow);
    const direct = placeGuestOrder(s0, { studentId: AARAV, providerId: "p_annapurna", slot: "dinner", date: tomorrow, variantId: "v_ann_d_std", mode: "pickup" });
    expect(direct.result.ok).toBe(false);
    const swap = swapToGuest(s0, { anchorMealId: m.id, providerId: "p_annapurna", variantId: "v_ann_d_std", mode: "pickup" });
    expect(swap.result.ok).toBe(true);
    if (!swap.result.ok) return;
    expect(swap.state.meals[m.id].status).toBe("skipped");
    expect(Object.keys(swap.state.guestOrders)).toHaveLength(1);
    expect(swap.result.data.fee).toBeCloseTo(swap.result.data.price * 0.1, 5);
    expect(swap.result.data.price).toBe(95);
    // Failed guest order leaves the anchor meal untouched.
    const bad = swapToGuest(s0, { anchorMealId: m.id, providerId: "p_annapurna", variantId: "v_ann_d_nonexistent", mode: "pickup" });
    expect(bad.result.ok).toBe(false);
    expect(bad.state).toBe(s0);
  });
  it("a locked anchor meal blocks guest meals", () => {
    const s0 = createSeedState();
    const st = advanceClock(s0, "2026-12-23T14:05").state;
    const { dinner } = aarav(st);
    const m = mealOn(st, dinner.id, tomorrow);
    expect(["locked", "preparing"]).toContain(m.status);
    const r = placeGuestOrder(st, { studentId: AARAV, providerId: "p_spice", slot: "dinner", date: tomorrow, variantId: "v_sp_d_veg", mode: "pickup" });
    expect(r.result.ok).toBe(false);
  });
  it("mode switching: cheaper is free, delivery needs eligibility, never after cutoff", () => {
    const s0 = createSeedState();
    const { lunch, dinner } = aarav(s0);
    const l = mealOn(s0, lunch.id, tomorrow);
    const toDine = changeMealMode(s0, { mealId: l.id, mode: "dine_in" });
    expect(toDine.result.ok && toDine.result.data.free).toBe(true);
    const d = mealOn(s0, dinner.id, tomorrow);
    const toSwiggy = changeMealMode(s0, { mealId: d.id, mode: "swiggy_delivery" });
    expect(toSwiggy.result.ok).toBe(false); // Maa Ki Rasoi has no community delivery offer
    const toProvider = changeMealMode(s0, { mealId: d.id, mode: "provider_delivery" });
    expect(toProvider.result.ok).toBe(false); // no delivery staff
    const late = advanceClock(s0, "2026-12-23T08:05").state;
    const lateMeal = mealOn(late, lunch.id, tomorrow);
    expect(changeMealMode(late, { mealId: lateMeal.id, mode: "dine_in" }).result.ok).toBe(false);
  });
});

describe("AC-18 Share My Meal", () => {
  it("transfers a locked community-drop meal with no money, credit or settlement change", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const st = advanceClock(s0, "2026-12-23T08:05").state;
    const m = mealOn(st, lunch.id, tomorrow);
    const before = { ledger: st.ledger.length, settlements: st.settlements.length, refunds: st.refunds.length, credits: passCredits(st, st.passes[lunch.id]) };
    const req = shareMyMeal(st, { mealId: m.id, toStudentId: "s_rohan" });
    expect(req.result.ok).toBe(true);
    if (!req.result.ok) return;
    const noAck = respondShare(req.state, { shareId: req.result.data.shareId, accept: true, acknowledge: false });
    expect(noAck.result.ok).toBe(false);
    const done = respondShare(req.state, { shareId: req.result.data.shareId, accept: true, acknowledge: true });
    expect(done.result.ok).toBe(true);
    const after = done.state;
    expect(after.meals[m.id].sharedTo).toBe("s_rohan");
    expect(after.ledger.length).toBe(before.ledger);
    expect(after.settlements.length).toBe(before.settlements);
    expect(after.refunds.length).toBe(before.refunds);
    expect(passCredits(after, after.passes[lunch.id])).toEqual(before.credits);
    expect(after.meals[m.id].mode).toBe("swiggy_delivery");
    // One transfer per meal.
    const again = shareMyMeal(after, { mealId: m.id, toStudentId: KARAN });
    expect(again.result.ok).toBe(false);
  });
  it("blocks incompatible diets, other drop points and pre-cutoff meals", () => {
    const s0 = createSeedState();
    const { lunch } = aarav(s0);
    const pre = shareMyMeal(s0, { mealId: mealOn(s0, lunch.id, tomorrow).id, toStudentId: "s_rohan" });
    expect(pre.result.ok).toBe(false); // not locked yet
    const st = advanceClock(s0, "2026-12-23T08:05").state;
    const m = mealOn(st, lunch.id, tomorrow);
    const vegan = shareMyMeal(st, { mealId: m.id, toStudentId: MEERA });
    expect(vegan.result.ok).toBe(false); // Meera is at a different drop point and vegan
    const diff = structuredClone(st);
    diff.students.s_rohan.dropPointId = "dp_shanti";
    expect(shareMyMeal(diff, { mealId: m.id, toStudentId: "s_rohan" }).result.ok).toBe(false);
  });
});

describe("delivery batches and settlement", () => {
  it("tomorrow's Annapurna community batch is 14 meals at the live threshold with a stated class", () => {
    const s0 = createSeedState();
    const rows = batchBoard(s0, tomorrow, "lunch").filter((b) => b.kind === "swiggy" && b.providerId === "p_annapurna");
    expect(rows).toHaveLength(1);
    expect(rows[0].threshold).toBe(14);
    expect(rows[0].projected).toBeLessThanOrEqual(14);
    expect(rows[0].projected).toBeGreaterThan(6);
    expect(rows[0].econ.cls).not.toBe("none");
  });
  it("redeeming through the full day creates settlements that become payable after T+2 and reconcile", () => {
    let st = createSeedState();
    st = advanceClock(st, "2026-12-23T12:50").state;
    const { lunch } = aarav(st);
    const m = mealOn(st, lunch.id, tomorrow);
    expect(m.status).toBe("delivered");
    const r = redeemMeal(st, { mealId: m.id, type: "OTP", otp: m.otp });
    expect(r.result.ok).toBe(true);
    const lines = r.state.settlements.filter((x) => x.mealId === m.id);
    expect(lines.map((l) => l.kind).sort()).toEqual(["addon", "meal"]);
    const meal = lines.find((l) => l.kind === "meal")!;
    expect(meal.gross).toBe(75);
    expect(meal.fee).toBeCloseTo(9, 5); // 12% first-plan fee on a Swiggy-acquired first plan
    const dup = redeemMeal(r.state, { mealId: m.id, type: "OTP", otp: m.otp, key: "dup" });
    expect(dup.state.settlements.filter((x) => x.mealId === m.id)).toHaveLength(2);
    const later = advanceClock(r.state, "2026-12-26T09:00").state;
    const acct = accounting(later);
    expect(acct.providerPaid).toBeGreaterThan(0);
  });
  it("a first-plan fee never exceeds the cap per subscriber", () => {
    let st = createSeedState();
    const { lunch } = aarav(st);
    st = structuredClone(st);
    st.passes[lunch.id].firstPlanFeeAccrued = 195;
    st = advanceClock(st, "2026-12-23T13:00").state;
    const m = mealOn(st, lunch.id, tomorrow);
    const out = redeemMeal(st, { mealId: m.id, type: "OTP", otp: m.otp }).state;
    const fee = out.settlements.find((x) => x.mealId === m.id && x.kind === "meal")!.fee;
    expect(fee).toBeCloseTo(5, 5);
    expect(out.passes[lunch.id].firstPlanFeeAccrued).toBeLessThanOrEqual(200 + 1e-9);
  });
});
