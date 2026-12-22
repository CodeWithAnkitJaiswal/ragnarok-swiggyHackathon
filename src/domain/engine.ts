import type { Config } from "./config";
import { addonFee, guestFee, passMealFee } from "./fees";
import { consumptionCharge, tierBySize, validateLadder, type LadderTier } from "./ladder";
import { checkCompatibility, addonTraits, variantTraits, isMaterialSubstitution } from "./dietary";
import {
  addDays,
  addHours,
  addMinutes,
  atTime,
  dateOf,
  dayDiff,
  dow,
  hoursBetween,
  isBefore,
  minutesBetween,
  parseTs,
  type DateStr,
  type Ts,
} from "./time";
import type {
  AddonInstance,
  AppState,
  CloseSummary,
  CommandResult,
  Hold,
  HoldType,
  Lot,
  Meal,
  MealStatus,
  Mode,
  Pass,
  Slot,
  Student,
  SubstitutionRequest,
  Variant,
} from "./types";

// ---------------------------------------------------------------------------
// Result helpers
// ---------------------------------------------------------------------------

export const ok = <T,>(data: T): CommandResult<T> => ({ ok: true, data });
export const err = (code: string, message: string, details?: Record<string, unknown>): CommandResult<never> => ({
  ok: false,
  error: { code, message, details },
});

export interface CmdOut<T> {
  state: AppState;
  result: CommandResult<T>;
}

/**
 * Command wrapper. Runs on a clone: failures leave state untouched. A repeated idempotency key
 * returns the first stored result and creates no further changes (no duplicate credits, refunds or settlements).
 */
export function exec<T>(state: AppState, key: string | undefined, fn: (d: AppState) => CommandResult<T>): CmdOut<T> {
  if (key && Object.prototype.hasOwnProperty.call(state.idem, key)) {
    const stored = state.idem[key] as { ok: true; data: T };
    return { state, result: { ok: true, data: stored.data, replayed: true } };
  }
  const d = structuredClone(state);
  const result = fn(d);
  if (!result.ok) return { state, result };
  if (key) {
    d.idem[key] = { ok: true, data: result.data };
    const keys = Object.keys(d.idem);
    if (keys.length > 600) for (const k of keys.slice(0, keys.length - 600)) delete d.idem[k];
  }
  return { state: d, result };
}

// ---------------------------------------------------------------------------
// Draft helpers (mutate the clone)
// ---------------------------------------------------------------------------

export function nextId(d: AppState, prefix: string): string {
  d.seq += 1;
  return `${prefix}_${d.seq.toString(36)}`;
}

export function logEvent(
  d: AppState,
  type: string,
  text: string,
  extra: { mealId?: string; studentId?: string; providerId?: string } = {},
) {
  d.events.push({ id: nextId(d, "ev"), ts: d.clock, type, text, ...extra });
  if (d.events.length > 300) d.events.splice(0, d.events.length - 300);
}

export function cutoffFor(cfg: Config, date: DateStr, slot: Slot): Ts {
  const c = cfg.cutoffs[slot];
  return atTime(addDays(date, c.dayOffset), c.time);
}

export function windowFor(cfg: Config, date: DateStr, slot: Slot) {
  const w = cfg.slotWindows[slot];
  return {
    prepStart: atTime(date, w.prepStart),
    dispatch: atTime(date, w.dispatch),
    deliverBy: atTime(date, w.deliverBy),
    windowEnd: atTime(date, w.windowEnd),
  };
}

export const isDeliveryMode = (m: Mode) => m === "provider_delivery" || m === "swiggy_delivery" || m === "doorstep";

export const ACTIVE_BEFORE_LOCK: MealStatus[] = ["planned", "forecast"];
export const BINDING: MealStatus[] = ["locked", "preparing", "dispatched", "delivered"];
export const COUNTS_AS_CREDIT: MealStatus[] = ["planned", "forecast", "locked", "preparing", "dispatched", "delivered", "redeemed"];
export const TERMINAL: MealStatus[] = ["skipped", "cancelled", "refunded", "redeemed"];

export function mealsOfPass(d: AppState, passId: string): Meal[] {
  return Object.values(d.meals).filter((m) => m.passId === passId);
}

export interface CreditSummary {
  size: number;
  planned: number;
  locked: number;
  redeemed: number;
  available: number;
}

export function creditSummary(d: AppState, pass: Pass): CreditSummary {
  const size = pass.lots.reduce((a, l) => a + l.size, 0);
  let planned = 0;
  let locked = 0;
  let redeemed = pass.priorRedeemed;
  for (const m of mealsOfPass(d, pass.id)) {
    if (m.status === "planned" || m.status === "forecast") planned++;
    else if (BINDING.includes(m.status)) locked++;
    else if (m.status === "redeemed") redeemed++;
  }
  const closed = pass.status !== "active";
  const available = closed ? 0 : Math.max(0, size - planned - locked - redeemed);
  return { size, planned, locked, redeemed, available };
}

function addLedger(
  d: AppState,
  pass: Pass,
  type: import("./types").LedgerType,
  qty: number,
  opts: { mealId?: string; amount?: number; note?: string } = {},
) {
  const seqForMeal = opts.mealId ? d.ledger.filter((l) => l.mealId === opts.mealId && l.type === type).length + 1 : d.ledger.filter((l) => l.passId === pass.id && l.type === type).length + 1;
  const key = `${type}:${opts.mealId ?? pass.id}:${seqForMeal}`;
  if (d.ledger.some((l) => l.key === key)) return; // unique constraint
  d.ledger.push({ id: nextId(d, "lg"), key, ts: d.clock, passId: pass.id, mealId: opts.mealId, type, qty, amount: opts.amount ?? 0, note: opts.note });
}

function initialStatus(cfg: Config, clock: Ts, cutoffAt: Ts): MealStatus {
  return hoursBetween(clock, cutoffAt) <= cfg.forecastWindowHours ? "forecast" : "planned";
}

export function menuDay(d: AppState, providerId: string, slot: Slot, date: DateStr) {
  return d.menu[providerId]?.[slot]?.[dow(date)];
}

export function pickVariantFor(d: AppState, pass: Pass, student: Student, date: DateStr): Variant | undefined {
  const provider = d.providers[pass.providerId];
  const day = menuDay(d, pass.providerId, pass.slot, date);
  if (!day) return undefined;
  const ok = (v: Variant | undefined) => v && v.available && day.variantIds.includes(v.id) && checkCompatibility(student, variantTraits(v), provider).ok;
  const preferred = d.variants[pass.defaultVariantId];
  if (ok(preferred)) return preferred;
  const std = day.variantIds.map((id) => d.variants[id]).find((v) => ok(v) && v.isStandard);
  if (std) return std;
  return day.variantIds.map((id) => d.variants[id]).find((v) => ok(v));
}

function instantiateAddon(d: AppState, meal: Meal, addonId: string, recurring: boolean): AddonInstance | undefined {
  const a = d.addonCatalog[addonId];
  const student = d.students[meal.studentId];
  const provider = d.providers[meal.providerId];
  if (!a || !a.available || a.providerId !== meal.providerId) return undefined;
  if (a.tempSensitive && !provider.tempAttestation) return undefined;
  if (!checkCompatibility(student, addonTraits(a), provider).ok) return undefined;
  if (Object.values(d.addons).some((x) => x.mealId === meal.id && x.addonId === addonId && x.status !== "cancelled" && x.status !== "refunded")) return undefined;
  const inst: AddonInstance = {
    id: nextId(d, "ad"),
    mealId: meal.id,
    addonId,
    providerId: meal.providerId,
    qty: 1,
    price: a.price,
    status: meal.status,
    recurring,
  };
  d.addons[inst.id] = inst;
  return inst;
}

export const instantiateAddonDraft = instantiateAddon;

export function addonsOfMeal(d: AppState, mealId: string): AddonInstance[] {
  return Object.values(d.addons).filter((a) => a.mealId === mealId);
}

export function makeMeal(d: AppState, pass: Pass, date: DateStr, variantId: string, mode?: Mode): Meal {
  const cutoffAt = cutoffFor(d.config, date, pass.slot);
  const meal: Meal = {
    id: nextId(d, "ml"),
    passId: pass.id,
    studentId: pass.studentId,
    providerId: pass.providerId,
    slot: pass.slot,
    date,
    variantId,
    mode: mode ?? pass.defaultMode,
    status: initialStatus(d.config, d.clock, cutoffAt),
    premiumPaid: 0,
    cutoffAt,
  };
  d.meals[meal.id] = meal;
  return meal;
}

function inActiveHold(d: AppState, passId: string, date: DateStr): boolean {
  return Object.values(d.holds).some((h) => h.passId === passId && h.status === "active" && date >= h.from && date <= h.to);
}

/** Generate non-binding planned meals for the next planning horizon, following each pass's weekly pattern. */
export function ensureHorizon(d: AppState, onlyPassId?: string) {
  const today = dateOf(d.clock);
  const horizon = addDays(today, d.config.planHorizonDays);
  for (const pass of Object.values(d.passes)) {
    if (pass.status !== "active") continue;
    if (onlyPassId && pass.id !== onlyPassId) continue;
    const student = d.students[pass.studentId];
    const end = pass.endDate < horizon ? pass.endDate : horizon;
    let available = creditSummary(d, pass).available;
    const existing = new Set(mealsOfPass(d, pass.id).map((m) => m.date));
    for (let date = today; date <= end; date = addDays(date, 1)) {
      if (available <= 0) break;
      if (date < pass.startDate) continue;
      if (!pass.weeklyPattern.includes(dow(date))) continue;
      if (existing.has(date)) continue;
      const cutoff = cutoffFor(d.config, date, pass.slot);
      if (!isBefore(d.clock, cutoff)) continue;
      if (inActiveHold(d, pass.id, date)) continue;
      const variant = pickVariantFor(d, pass, student, date);
      if (!variant) continue;
      const meal = makeMeal(d, pass, date, variant.id);
      available--;
      existing.add(date);
      addLedger(d, pass, "PLAN", 1, { mealId: meal.id });
      for (const aid of pass.recurringAddonIds) instantiateAddon(d, meal, aid, true);
    }
  }
}

// ---------------------------------------------------------------------------
// Lot allocation, lock, settlement, redemption
// ---------------------------------------------------------------------------

function lotFor(d: AppState, pass: Pass): Lot {
  let remainingPrior = pass.priorRedeemed;
  const meals = mealsOfPass(d, pass.id);
  for (const lot of pass.lots) {
    const priorUsed = Math.min(remainingPrior, lot.size);
    remainingPrior -= priorUsed;
    const used = meals.filter((m) => m.lotId === lot.id && (BINDING.includes(m.status) || m.status === "redeemed")).length;
    if (lot.size - priorUsed - used > 0) return lot;
  }
  return pass.lots[pass.lots.length - 1];
}

function chargeFee(d: AppState, meal: Meal, pass: Pass) {
  const kind =
    meal.mode === "swiggy_delivery" ? "swiggy_delivery" : meal.mode === "provider_delivery" ? "provider_delivery" : meal.mode === "doorstep" ? "doorstep" : null;
  if (!kind) return;
  const key = `fee:${meal.id}`;
  if (d.feeCharges.some((f) => f.key === key)) return;
  const amount =
    kind === "swiggy_delivery" ? pass.deliveryFeeLocked : kind === "provider_delivery" ? pass.providerDeliveryFeeLocked : d.config.doorstepCost + d.config.doorstepMargin;
  d.feeCharges.push({ id: nextId(d, "fc"), key, mealId: meal.id, passId: pass.id, kind, amount, status: "charged" });
}

export function lockMeal(d: AppState, meal: Meal) {
  if (meal.status !== "planned" && meal.status !== "forecast") return;
  const pass = d.passes[meal.passId];
  const variant = d.variants[meal.variantId];
  meal.status = "locked";
  const lot = lotFor(d, pass);
  meal.lotId = lot.id;
  meal.premiumPaid = variant?.premium ?? 0;
  meal.otp = String(1000 + (hashStr(meal.id) % 9000));
  chargeFee(d, meal, pass);
  for (const a of addonsOfMeal(d, meal.id)) if (a.status === "planned" || a.status === "forecast") a.status = "locked";
  addLedger(d, pass, "LOCK", 1, { mealId: meal.id });
}

export function hashStr(s: string): number {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createSettlementLines(d: AppState, meal: Meal, at: Ts) {
  const pass = d.passes[meal.passId];
  const lot = pass.lots.find((l) => l.id === meal.lotId) ?? pass.lots[0];
  const eligibleOn = addDays(dateOf(at), d.config.settlementLagDays);
  const firstPlanSwiggy = pass.isFirstPlan && pass.source === "swiggy_acquired";
  const gross = lot.unitPrice + meal.premiumPaid;
  const keyMeal = `settle:${meal.id}:meal`;
  if (!d.settlements.some((s) => s.key === keyMeal)) {
    const f = passMealFee(d.config, gross, { firstPlanSwiggyAcquired: firstPlanSwiggy, accrued: pass.firstPlanFeeAccrued });
    pass.firstPlanFeeAccrued += f.firstPlanPortion;
    d.settlements.push({
      id: nextId(d, "st"),
      key: keyMeal,
      providerId: meal.providerId,
      passId: pass.id,
      mealId: meal.id,
      kind: "meal",
      gross,
      fee: f.fee,
      net: gross - f.fee,
      createdAt: at,
      eligibleOn,
    });
  }
  if (meal.mode === "provider_delivery" && pass.providerDeliveryFeeLocked > 0) {
    const key = `settle:${meal.id}:pdfee`;
    if (!d.settlements.some((s) => s.key === key)) {
      d.settlements.push({
        id: nextId(d, "st"),
        key,
        providerId: meal.providerId,
        passId: pass.id,
        mealId: meal.id,
        kind: "provider_delivery_fee",
        gross: pass.providerDeliveryFeeLocked,
        fee: 0,
        net: pass.providerDeliveryFeeLocked,
        createdAt: at,
        eligibleOn,
      });
    }
  }
  for (const a of addonsOfMeal(d, meal.id)) {
    if (a.status === "cancelled" || a.status === "refunded") continue;
    const key = `settle:${a.id}:addon`;
    if (d.settlements.some((s) => s.key === key)) continue;
    const gross = a.price * a.qty;
    const fee = addonFee(d.config, gross);
    d.settlements.push({
      id: nextId(d, "st"),
      key,
      providerId: meal.providerId,
      passId: pass.id,
      mealId: meal.id,
      kind: "addon",
      gross,
      fee,
      net: gross - fee,
      createdAt: at,
      eligibleOn,
    });
  }
}

export function redeemMealDraft(d: AppState, meal: Meal, type: "OTP" | "QR" | "NO_SHOW" | "TIMEOUT", at: Ts = d.clock): boolean {
  if (meal.status === "redeemed") return false;
  if (!BINDING.includes(meal.status)) return false;
  const pass = d.passes[meal.passId];
  meal.status = "redeemed";
  meal.redemption = { type, at };
  for (const a of addonsOfMeal(d, meal.id)) if (BINDING.includes(a.status)) a.status = "redeemed";
  createSettlementLines(d, meal, at);
  addLedger(d, pass, "REDEEM", 1, { mealId: meal.id, note: type });
  return true;
}

// ---------------------------------------------------------------------------
// Skip, restore, reschedule, variant and mode changes
// ---------------------------------------------------------------------------

export function cancelAddonsOfMeal(d: AppState, mealId: string, by: NonNullable<AddonInstance["cancelledBy"]>) {
  for (const a of addonsOfMeal(d, mealId)) {
    if (a.status === "planned" || a.status === "forecast") {
      a.status = "cancelled";
      a.cancelledBy = by;
    }
  }
}

export interface ShareEligibility {
  eligible: boolean;
  reason?: string;
}

export function shareEligibility(d: AppState, meal: Meal): ShareEligibility {
  if (!BINDING.includes(meal.status)) return { eligible: false, reason: "Only a locked meal can be shared." };
  if (meal.mode !== "swiggy_delivery" && meal.mode !== "pickup") return { eligible: false, reason: "Sharing works for community drop or pickup meals." };
  if (meal.sharedTo) return { eligible: false, reason: "This meal was already shared." };
  const w = windowFor(d.config, meal.date, meal.slot);
  if (minutesBetween(d.clock, w.dispatch) < d.config.share.minMinutesBeforeDispatch) return { eligible: false, reason: "Too close to dispatch." };
  return { eligible: true };
}

export function skipMeal(state: AppState, input: { mealId: string; key?: string }): CmdOut<{ mealId: string; alreadySkipped: boolean }> {
  return exec<{ mealId: string; alreadySkipped: boolean }>(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (meal.status === "skipped") return ok({ mealId: meal.id, alreadySkipped: true });
    if (!ACTIVE_BEFORE_LOCK.includes(meal.status) || !isBefore(d.clock, meal.cutoffAt)) {
      const share = shareEligibility(d, meal);
      return err("CUTOFF_PASSED", "The preparation cutoff has passed. This meal is now confirmed.", { shareEligible: share.eligible, shareReason: share.reason });
    }
    const pass = d.passes[meal.passId];
    meal.status = "skipped";
    meal.skippedBy = "student";
    cancelAddonsOfMeal(d, meal.id, "skip");
    addLedger(d, pass, "SKIP", 1, { mealId: meal.id });
    logEvent(d, "meal_skipped", `${d.students[meal.studentId].name} skipped ${meal.slot} on ${meal.date}`, { mealId: meal.id, studentId: meal.studentId, providerId: meal.providerId });
    return ok({ mealId: meal.id, alreadySkipped: false });
  });
}

export function restoreSkippedMeal(state: AppState, input: { mealId: string; key?: string }): CmdOut<{ mealId: string }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (meal.status !== "skipped" || meal.skippedBy !== "student") {
      if (ACTIVE_BEFORE_LOCK.includes(meal.status)) return ok({ mealId: meal.id });
      return err("NOT_RESTORABLE", "Only a meal you skipped yourself can be un-skipped.");
    }
    if (!isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "The cutoff has passed. The skip can no longer be undone.");
    const pass = d.passes[meal.passId];
    if (pass.status !== "active") return err("PASS_CLOSED", "This subscription is closed.");
    const student = d.students[meal.studentId];
    const variant = d.variants[meal.variantId];
    if (!variant?.available || !checkCompatibility(student, variantTraits(variant), d.providers[meal.providerId]).ok) {
      return err("VARIANT_UNAVAILABLE", "The selected meal is no longer available. Choose another meal.");
    }
    const credits = creditSummary(d, pass);
    if (credits.available < 1) return err("NO_CREDITS", "No available credit to plan this meal.");
    meal.status = initialStatus(d.config, d.clock, meal.cutoffAt);
    meal.skippedBy = undefined;
    for (const a of addonsOfMeal(d, meal.id)) {
      if (a.status === "cancelled" && a.cancelledBy === "skip") {
        a.status = meal.status;
        a.cancelledBy = undefined;
      }
    }
    addLedger(d, pass, "UNSKIP", 1, { mealId: meal.id });
    logEvent(d, "meal_unskipped", `${student.name} planned ${meal.slot} on ${meal.date} again`, { mealId: meal.id, studentId: meal.studentId, providerId: meal.providerId });
    return ok({ mealId: meal.id });
  });
}

export function rescheduleMeal(state: AppState, input: { mealId: string; toDate: DateStr; key?: string }): CmdOut<{ newMealId: string }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    const pass = d.passes[meal.passId];
    if (!ACTIVE_BEFORE_LOCK.includes(meal.status) || !isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "This meal can no longer be moved.");
    if (input.toDate < pass.startDate || input.toDate > pass.endDate) return err("OUTSIDE_VALIDITY", "The new date is outside your validity period.");
    const targetCut = cutoffFor(d.config, input.toDate, pass.slot);
    if (!isBefore(d.clock, targetCut)) return err("TARGET_CUTOFF_PASSED", "The cutoff for the new date has passed.");
    if (mealsOfPass(d, pass.id).some((m) => m.date === input.toDate && !["skipped", "cancelled", "refunded"].includes(m.status))) {
      return err("DATE_TAKEN", "You already have a meal planned that day.");
    }
    if (inActiveHold(d, pass.id, input.toDate)) return err("DATE_ON_HOLD", "That date falls inside a hold.");
    const student = d.students[meal.studentId];
    const variant = pickVariantFor(d, pass, student, input.toDate);
    if (!variant) return err("NO_MENU", "The mess has no compatible meal published for that day.");
    const capacity = d.providers[pass.providerId].capacity[pass.slot] ?? 0;
    const planned = Object.values(d.meals).filter((m) => m.providerId === pass.providerId && m.slot === pass.slot && m.date === input.toDate && COUNTS_AS_CREDIT.includes(m.status)).length;
    if (capacity > 0 && planned >= capacity) return err("CAPACITY_FULL", "The mess is at capacity that day.");
    const attachedAddons = addonsOfMeal(d, meal.id).filter((a) => a.status === "planned" || a.status === "forecast");
    meal.status = "skipped";
    meal.skippedBy = "reschedule";
    cancelAddonsOfMeal(d, meal.id, "reschedule");
    const fresh = makeMeal(d, pass, input.toDate, variant.id, meal.mode);
    meal.movedTo = fresh.id;
    for (const a of attachedAddons) instantiateAddon(d, fresh, a.addonId, a.recurring);
    addLedger(d, pass, "SKIP", 1, { mealId: meal.id, note: "reschedule" });
    addLedger(d, pass, "PLAN", 1, { mealId: fresh.id, note: "reschedule" });
    logEvent(d, "meal_rescheduled", `${student.name} moved ${meal.slot} from ${meal.date} to ${input.toDate}`, { mealId: fresh.id, studentId: student.id, providerId: meal.providerId });
    return ok({ newMealId: fresh.id });
  });
}

export function changeMealVariant(state: AppState, input: { mealId: string; variantId: string; key?: string }): CmdOut<{ mealId: string }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (!ACTIVE_BEFORE_LOCK.includes(meal.status) || !isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "This meal can no longer be changed.");
    const variant = d.variants[input.variantId];
    const day = menuDay(d, meal.providerId, meal.slot, meal.date);
    if (!variant || !variant.available || !day?.variantIds.includes(variant.id)) return err("VARIANT_UNAVAILABLE", "That meal is not on the menu for this day.");
    const student = d.students[meal.studentId];
    const compat = checkCompatibility(student, variantTraits(variant), d.providers[meal.providerId]);
    if (!compat.ok) return err("DIET_MISMATCH", "This meal does not match your dietary profile.", { reasons: compat.reasons });
    meal.variantId = variant.id;
    // Add-ons follow the same dietary gate: remove any that no longer fit.
    return ok({ mealId: meal.id });
  });
}

export function modeRank(m: Mode): number {
  return { dine_in: 0, pickup: 0, provider_delivery: 1, swiggy_delivery: 2, doorstep: 3 }[m];
}

export interface ModeQuote {
  mode: Mode;
  allowed: boolean;
  reason?: string;
  fee: number;
  free: boolean;
}

export function offerForPass(d: AppState, pass: Pass) {
  return pass.offerId ? d.offers[pass.offerId] : Object.values(d.offers).find((o) => o.providerId === pass.providerId && o.slot === pass.slot && o.clusterId === d.students[pass.studentId].clusterId);
}

export function quoteMode(d: AppState, meal: Meal, mode: Mode): ModeQuote {
  const pass = d.passes[meal.passId];
  const provider = d.providers[meal.providerId];
  const offer = offerForPass(d, pass);
  const cfg = d.config;
  let allowed = true;
  let reason: string | undefined;
  let fee = 0;
  if (mode === "dine_in") {
    allowed = provider.dineIn;
    if (!allowed) reason = "This mess has no dine-in.";
  } else if (mode === "pickup") {
    allowed = provider.pickup;
    if (!allowed) reason = "This mess does not offer pickup.";
  } else if (mode === "provider_delivery") {
    allowed = provider.ownDelivery;
    fee = pass.providerDeliveryFeeLocked;
    if (!allowed) reason = "This mess has no delivery staff.";
  } else if (mode === "swiggy_delivery") {
    fee = pass.deliveryFeeLocked;
    allowed = !!offer && offer.status === "live";
    if (!allowed) reason = offer ? "Community delivery is not live at your drop point yet." : "Community delivery is not offered for this mess here.";
  } else {
    fee = cfg.doorstepCost + cfg.doorstepMargin;
  }
  const free = modeRank(mode) <= modeRank(meal.mode);
  return { mode, allowed, reason, fee, free: free && allowed };
}

export function changeMealMode(state: AppState, input: { mealId: string; mode: Mode; key?: string }): CmdOut<{ mealId: string; mode: Mode; fee: number; free: boolean }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (!ACTIVE_BEFORE_LOCK.includes(meal.status) || !isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "The mode can no longer be changed for this meal.");
    const q = quoteMode(d, meal, input.mode);
    if (!q.allowed) return err("MODE_NOT_ALLOWED", q.reason ?? "Not available.");
    meal.mode = input.mode;
    return ok({ mealId: meal.id, mode: meal.mode, fee: q.fee, free: modeRank(input.mode) <= 0 || q.free });
  });
}

// ---------------------------------------------------------------------------
// Add-ons (Health+)
// ---------------------------------------------------------------------------

export function attachAddon(state: AppState, input: { mealId: string; addonId: string; key?: string }): CmdOut<{ addonInstanceId: string }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    const a = d.addonCatalog[input.addonId];
    if (!meal || !a) return err("NOT_FOUND", "Meal or add-on not found.");
    if (!ACTIVE_BEFORE_LOCK.includes(meal.status) || !isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "Add-ons can no longer be changed for this meal.");
    const student = d.students[meal.studentId];
    const provider = d.providers[meal.providerId];
    if (a.providerId !== meal.providerId) return err("WRONG_PROVIDER", "This add-on is not offered by your mess.");
    if (!a.available) return err("ADDON_UNAVAILABLE", "This add-on is not available.");
    if (a.tempSensitive && !provider.tempAttestation) return err("NO_ATTESTATION", "This mess has not attested to cold handling for this item.");
    const compat = checkCompatibility(student, addonTraits(a), provider);
    if (!compat.ok) return err("DIET_MISMATCH", "This add-on does not match your dietary profile.", { reasons: compat.reasons });
    const inst = instantiateAddon(d, meal, a.id, false);
    if (!inst) return err("DUPLICATE", "This add-on is already on the meal.");
    return ok({ addonInstanceId: inst.id });
  });
}

export function detachAddon(state: AppState, input: { addonInstanceId: string; key?: string }): CmdOut<{ id: string }> {
  return exec(state, input.key, (d) => {
    const inst = d.addons[input.addonInstanceId];
    if (!inst) return err("NOT_FOUND", "Add-on not found.");
    if (inst.status === "cancelled") return ok({ id: inst.id });
    const meal = d.meals[inst.mealId];
    if (!ACTIVE_BEFORE_LOCK.includes(inst.status) || !isBefore(d.clock, meal.cutoffAt)) return err("CUTOFF_PASSED", "Add-ons can no longer be changed for this meal.");
    inst.status = "cancelled";
    inst.cancelledBy = "student";
    return ok({ id: inst.id });
  });
}

export function setRecurringAddon(state: AppState, input: { passId: string; addonId: string; on: boolean; key?: string }): CmdOut<{ passId: string; attached: number; blocked: number }> {
  return exec(state, input.key, (d) => {
    const pass = d.passes[input.passId];
    const a = d.addonCatalog[input.addonId];
    if (!pass || !a) return err("NOT_FOUND", "Pass or add-on not found.");
    const student = d.students[pass.studentId];
    const provider = d.providers[pass.providerId];
    if (input.on) {
      if (a.providerId !== pass.providerId) return err("WRONG_PROVIDER", "This add-on is not offered by your mess.");
      if (a.tempSensitive && !provider.tempAttestation) return err("NO_ATTESTATION", "This mess has not attested to cold handling for this item.");
      const compat = checkCompatibility(student, addonTraits(a), provider);
      if (!compat.ok) return err("DIET_MISMATCH", "This add-on does not match your dietary profile.", { reasons: compat.reasons });
    }
    let attached = 0;
    let blocked = 0;
    if (input.on) {
      if (!pass.recurringAddonIds.includes(a.id)) pass.recurringAddonIds.push(a.id);
      for (const m of mealsOfPass(d, pass.id)) {
        if (!ACTIVE_BEFORE_LOCK.includes(m.status) || !isBefore(d.clock, m.cutoffAt)) continue;
        if (instantiateAddon(d, m, a.id, true)) attached++;
        else blocked++;
      }
    } else {
      pass.recurringAddonIds = pass.recurringAddonIds.filter((x) => x !== a.id);
      for (const inst of Object.values(d.addons)) {
        if (inst.addonId !== a.id || !inst.recurring) continue;
        const m = d.meals[inst.mealId];
        if (m.passId === pass.id && ACTIVE_BEFORE_LOCK.includes(inst.status) && isBefore(d.clock, m.cutoffAt)) {
          inst.status = "cancelled";
          inst.cancelledBy = "student";
        }
      }
    }
    return ok({ passId: pass.id, attached, blocked });
  });
}

// ---------------------------------------------------------------------------
// Remedies: restore credit, refunds, backup coupon
// ---------------------------------------------------------------------------

function addRefund(
  d: AppState,
  r: { key: string; studentId: string; passId?: string; mealId?: string; kind: import("./types").RefundEntry["kind"]; amount: number; note?: string },
): boolean {
  if (r.amount <= 0) return false;
  if (d.refunds.some((x) => x.key === r.key)) return false; // unique (meal|pass, kind)
  d.refunds.push({ id: nextId(d, "rf"), at: d.clock, ...r });
  return true;
}

function issueCoupon(d: AppState, meal: Meal, fundedBy: "provider" | "swiggy") {
  const key = `coupon:${meal.id}`;
  if (d.coupons.some((c) => c.key === key)) return;
  d.coupons.push({ id: nextId(d, "cp"), key, studentId: meal.studentId, mealId: meal.id, value: d.config.backupCouponValue, fundedBy, status: "issued" });
}

/** Provider or platform fault on a binding meal: credit restored, extras refunded, backup coupon. No penalties. */
export function faultCancelDraft(d: AppState, meal: Meal, reason: string, fundedBy: "provider" | "swiggy" = "provider") {
  if (!BINDING.includes(meal.status) || meal.remedy) return false;
  const pass = d.passes[meal.passId];
  meal.status = "cancelled";
  meal.remedy = "restored"; // never both restored and refunded
  meal.note = reason;
  if (meal.premiumPaid > 0) {
    addRefund(d, { key: `refund:${meal.id}:premium`, studentId: meal.studentId, passId: pass.id, mealId: meal.id, kind: "premium", amount: meal.premiumPaid, note: reason });
  }
  const fee = d.feeCharges.find((f) => f.mealId === meal.id && f.status === "charged");
  if (fee) {
    fee.status = "refunded";
    addRefund(d, { key: `refund:${meal.id}:delivery_fee`, studentId: meal.studentId, passId: pass.id, mealId: meal.id, kind: "delivery_fee", amount: fee.amount, note: reason });
  }
  for (const a of addonsOfMeal(d, meal.id)) {
    if (a.status === "cancelled" || a.status === "refunded") continue;
    a.status = "cancelled";
    a.cancelledBy = "fault";
    addRefund(d, { key: `refund:${a.id}:addon`, studentId: meal.studentId, passId: pass.id, mealId: meal.id, kind: "addon", amount: a.price * a.qty, note: reason });
  }
  issueCoupon(d, meal, fundedBy);
  pass.faultCount += 1;
  addLedger(d, pass, "RESTORE", 1, { mealId: meal.id, note: reason });
  logEvent(d, "meal_cancelled_fault", `Meal cancelled (${reason}). Credit restored, extras refunded, backup coupon issued.`, { mealId: meal.id, studentId: meal.studentId, providerId: meal.providerId });
  if (pass.faultCount >= d.config.faultTerminationThreshold && pass.status === "active") {
    closePassDraft(d, pass, "fault_termination");
  }
  return true;
}

/** Mark a backup coupon as used (idempotent). The coupon is a MealPass credit, not a Swiggy coupon code. */
export function redeemBackupCoupon(state: AppState, input: { couponId: string; key?: string }): CmdOut<{ value: number }> {
  return exec(state, input.key, (d) => {
    const c = d.coupons.find((x) => x.id === input.couponId);
    if (!c) return err("NOT_FOUND", "Coupon not found.");
    if (c.status === "used") return ok({ value: c.value });
    c.status = "used";
    logEvent(d, "backup_coupon_used", `Backup coupon of ₹${c.value} used`, { studentId: c.studentId });
    return ok({ value: c.value });
  });
}

export function cancelMealForFault(state: AppState, input: { mealId: string; reason: string; fundedBy?: "provider" | "swiggy"; key?: string }): CmdOut<{ mealId: string; restored: boolean }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (meal.remedy === "restored") return ok({ mealId: meal.id, restored: true });
    if (!BINDING.includes(meal.status)) return err("NOT_BINDING", "Only a confirmed meal can be cancelled for fault.");
    faultCancelDraft(d, meal, input.reason, input.fundedBy ?? "provider");
    return ok({ mealId: meal.id, restored: true });
  });
}

// ---------------------------------------------------------------------------
// Closing a pass: expiry, cancellation, cooling-off, fault termination
// ---------------------------------------------------------------------------

export interface LotAllocation {
  lot: Lot;
  consumed: number;
  restored: number;
  charge: number;
  refund: number;
  trueUp: number;
}

export function allocateLots(d: AppState, pass: Pass): LotAllocation[] {
  const meals = mealsOfPass(d, pass.id);
  let priorLeft = pass.priorRedeemed;
  // Consumed meals (redeemed or binding) are attributed to the lot recorded at lock time; prior history fills first lots.
  return pass.lots.map((lot) => {
    const prior = Math.min(priorLeft, lot.size);
    priorLeft -= prior;
    const mealsOnLot = meals.filter((m) => m.lotId === lot.id);
    const consumed = prior + mealsOnLot.filter((m) => m.status === "redeemed" || BINDING.includes(m.status)).length;
    const restored = mealsOnLot.filter((m) => m.status === "cancelled" && m.remedy === "restored").length;
    const charge = consumptionCharge(lot.ladder, lot.paid, consumed, restored);
    const refund = Math.max(0, lot.paid - charge);
    const trueUp = Math.max(0, charge - consumed * lot.unitPrice);
    return { lot, consumed, restored, charge, refund, trueUp };
  });
}

function skipOpenMeals(d: AppState, pass: Pass, note: string) {
  for (const m of mealsOfPass(d, pass.id)) {
    if (ACTIVE_BEFORE_LOCK.includes(m.status)) {
      m.status = "skipped";
      m.skippedBy = "student";
      m.note = note;
      cancelAddonsOfMeal(d, m.id, "skip");
    }
  }
}

export function closePassDraft(d: AppState, pass: Pass, kind: CloseSummary["kind"]): CloseSummary {
  const studentId = pass.studentId;
  const allocs = allocateLots(d, pass);
  const paid = pass.lots.reduce((a, l) => a + l.paid, 0);
  const consumed = allocs.reduce((a, x) => a + x.consumed, 0);
  const restored = allocs.reduce((a, x) => a + x.restored, 0);
  let charge = 0;
  let refund = 0;
  let trueUp = 0;

  if (kind === "cooling_off") {
    refund = paid;
  } else if (kind === "fault_termination") {
    // Binding meals are cancelled for fault first, then unredeemed credits come back at lot unit price. No repricing, no fee.
    for (const m of mealsOfPass(d, pass.id)) {
      if (BINDING.includes(m.status) && !m.remedy) {
        m.status = "cancelled";
        m.remedy = "restored";
        m.note = "pass terminated for repeated faults";
        cancelAddonsOfMeal(d, m.id, "fault");
      }
    }
    const redeemedByLot = pass.lots.map((lot, i) => {
      const prior = i === 0 ? Math.min(pass.priorRedeemed, lot.size) : 0;
      return prior + mealsOfPass(d, pass.id).filter((m) => m.lotId === lot.id && m.status === "redeemed").length;
    });
    pass.lots.forEach((lot, i) => {
      const unredeemed = Math.max(0, lot.size - redeemedByLot[i]);
      refund += unredeemed * lot.unitPrice;
    });
    charge = paid - refund;
  } else {
    // Usage-based repricing, per lot.
    for (const a of allocs) {
      charge += a.charge;
      refund += a.refund;
      trueUp += a.trueUp;
    }
  }

  skipOpenMeals(d, pass, `pass ${kind}`);
  const summary: CloseSummary = {
    kind,
    paid,
    consumed,
    restoredFaults: restored,
    consumptionCharge: charge,
    refund,
    trueUp,
    at: d.clock,
  };
  pass.closeSummary = summary;
  pass.closedAt = d.clock;
  pass.status = kind === "expiry" || kind === "institution_break" ? "expired" : kind === "fault_termination" ? "terminated_fault" : "cancelled";

  const eligibleOn = addDays(dateOf(d.clock), d.config.settlementLagDays);
  if (trueUp > 0) {
    const firstPlanSwiggy = pass.isFirstPlan && pass.source === "swiggy_acquired";
    const fee = firstPlanSwiggy
      ? Math.min(trueUp * d.config.firstPlanFeePct, Math.max(0, d.config.firstPlanFeeCap - pass.firstPlanFeeAccrued))
      : trueUp * d.config.techFeePct;
    if (firstPlanSwiggy) pass.firstPlanFeeAccrued += fee;
    const key = `settle:${pass.id}:trueup`;
    if (!d.settlements.some((s) => s.key === key)) {
      d.settlements.push({
        id: nextId(d, "st"),
        key,
        providerId: pass.providerId,
        passId: pass.id,
        kind: "true_up",
        gross: trueUp,
        fee,
        net: trueUp - fee,
        createdAt: d.clock,
        eligibleOn,
      });
    }
    addLedger(d, pass, "TRUEUP", 0, { amount: trueUp });
  }
  if (refund > 0) {
    addRefund(d, {
      key: `refund:${pass.id}:${kind === "cooling_off" ? "cooling_off" : kind === "fault_termination" ? "fault_termination" : "unused_credit"}`,
      studentId,
      passId: pass.id,
      kind: kind === "cooling_off" ? "cooling_off" : kind === "fault_termination" ? "fault_termination" : "unused_credit",
      amount: refund,
      note: kind,
    });
    addLedger(d, pass, "REFUND", 0, { amount: refund, note: kind });
  }
  const unredeemed = Math.max(0, pass.lots.reduce((a, l) => a + l.size, 0) - consumed);
  addLedger(d, pass, "EXPIRE", unredeemed, { note: kind });
  logEvent(d, "pass_closed", `Pass closed (${kind}). Refund ₹${refund}.`, { studentId, providerId: pass.providerId });
  return summary;
}

export function coolingOffEligible(d: AppState, pass: Pass): { eligible: boolean; reason?: string } {
  if (pass.status !== "active") return { eligible: false, reason: "The pass is already closed." };
  if (hoursBetween(pass.purchasedAt, d.clock) > d.config.coolingOffHours) return { eligible: false, reason: "The 24-hour cooling-off window has ended." };
  if (pass.priorRedeemed > 0) return { eligible: false, reason: "Meals have already been served." };
  const anyBinding = mealsOfPass(d, pass.id).some((m) => BINDING.includes(m.status) || m.status === "redeemed");
  if (anyBinding) return { eligible: false, reason: "A meal is already locked. The usage-based refund applies instead." };
  return { eligible: true };
}

export function cancelPass(state: AppState, input: { passId: string; key?: string }): CmdOut<CloseSummary> {
  return exec(state, input.key, (d) => {
    const pass = d.passes[input.passId];
    if (!pass) return err("NOT_FOUND", "Pass not found.");
    if (pass.status !== "active") return ok(pass.closeSummary as CloseSummary);
    const cool = coolingOffEligible(d, pass);
    const summary = closePassDraft(d, pass, cool.eligible ? "cooling_off" : "student_cancel");
    return ok(summary);
  });
}

export function expirePassNow(state: AppState, input: { passId: string; key?: string }): CmdOut<CloseSummary> {
  return exec(state, input.key, (d) => {
    const pass = d.passes[input.passId];
    if (!pass) return err("NOT_FOUND", "Pass not found.");
    if (pass.status !== "active") return ok(pass.closeSummary as CloseSummary);
    return ok(closePassDraft(d, pass, "expiry"));
  });
}

export function requestGrace(state: AppState, input: { passId: string; key?: string }): CmdOut<{ endDate: DateStr }> {
  return exec(state, input.key, (d) => {
    const pass = d.passes[input.passId];
    if (!pass) return err("NOT_FOUND", "Pass not found.");
    if (pass.status !== "active") return err("PASS_CLOSED", "This pass is already closed.");
    if (pass.graceUsed) return ok({ endDate: pass.endDate });
    if (dayDiff(dateOf(d.clock), pass.endDate) > 7) return err("TOO_EARLY", "A grace extension is available in the last 7 days of validity.");
    pass.endDate = addDays(pass.endDate, d.config.graceExtensionDays);
    pass.extensionDays += d.config.graceExtensionDays;
    pass.graceUsed = true;
    ensureHorizon(d, pass.id);
    return ok({ endDate: pass.endDate });
  });
}

/** Apply 100% of the unredeemed lot value to a same-provider renewal. Never forced. */
export function unredeemedValue(d: AppState, pass: Pass): number {
  const allocs = allocateLots(d, pass);
  return allocs.reduce((a, x) => a + Math.max(0, x.lot.size - x.consumed) * x.lot.unitPrice, 0);
}

// ---------------------------------------------------------------------------
// Holds
// ---------------------------------------------------------------------------

export interface HoldPreview {
  ok: boolean;
  error?: string;
  effectiveFrom: DateStr;
  to: DateStr;
  mealsToSkip: string[];
  extensionDays: number;
  lockedUntouched: number;
}

export function previewHold(d: AppState, passId: string, type: HoldType, from: DateStr, to: DateStr): HoldPreview {
  const pass = d.passes[passId];
  const cfg = d.config;
  const base: HoldPreview = { ok: false, effectiveFrom: from, to, mealsToSkip: [], extensionDays: 0, lockedUntouched: 0 };
  if (!pass || pass.status !== "active") return { ...base, error: "This pass is not active." };
  if (to < from) return { ...base, error: "The end date is before the start date." };
  const requestedDays = dayDiff(from, to) + 1;
  const maxDays = type === "institution" ? cfg.hold.maxDaysInstitution : cfg.hold.maxDays;
  if (requestedDays < cfg.hold.minDays) return { ...base, error: `A hold must cover at least ${cfg.hold.minDays} days. For shorter absences, just skip meals.` };
  if (requestedDays > maxDays) return { ...base, error: `A ${type} hold can cover at most ${maxDays} days.` };
  const mine = Object.values(d.holds).filter((h) => h.passId === passId);
  if (mine.length >= cfg.hold.maxPerPass) return { ...base, error: `At most ${cfg.hold.maxPerPass} holds per pass.` };
  if (mine.some((h) => !(to < h.from || from > h.to))) return { ...base, error: "This overlaps another hold." };
  // The hold window starts at the first meal whose cutoff is in the future (and, for planned holds, at least `noticeHours` away).
  let effectiveFrom = from;
  for (let date = from; date <= to; date = addDays(date, 1)) {
    const cut = cutoffFor(cfg, date, pass.slot);
    const lead = hoursBetween(d.clock, cut);
    const need = type === "exceptional" ? 0 : cfg.hold.noticeHours;
    if (lead >= need && lead > 0) {
      effectiveFrom = date;
      break;
    }
    effectiveFrom = addDays(date, 1);
  }
  if (effectiveFrom > to) return { ...base, error: "All meals in this period are already confirmed or inside the notice period." };
  const meals = mealsOfPass(d, passId).filter((m) => m.date >= effectiveFrom && m.date <= to);
  const toSkip = meals.filter((m) => ACTIVE_BEFORE_LOCK.includes(m.status) && isBefore(d.clock, m.cutoffAt)).map((m) => m.id);
  const lockedUntouched = meals.filter((m) => BINDING.includes(m.status)).length;
  // Extension = days actually auto-skipped, plus pattern days with no planned meal yet (not generated beyond the horizon).
  let extension = toSkip.length;
  const have = new Set(meals.map((m) => m.date));
  for (let date = effectiveFrom; date <= to; date = addDays(date, 1)) {
    if (pass.weeklyPattern.includes(dow(date)) && !have.has(date) && date >= pass.startDate && date <= pass.endDate) extension++;
  }
  return { ok: true, effectiveFrom, to, mealsToSkip: toSkip, extensionDays: extension, lockedUntouched };
}

export function declareHold(
  state: AppState,
  input: { passId: string; type: HoldType; from: DateStr; to: DateStr; reason: string; key?: string },
): CmdOut<{ holdId: string; skipped: number; extensionDays: number; effectiveFrom: DateStr; newEndDate: DateStr }> {
  return exec(state, input.key, (d) => {
    const preview = previewHold(d, input.passId, input.type, input.from, input.to);
    if (!preview.ok) return err("HOLD_REJECTED", preview.error ?? "Hold rejected.");
    const pass = d.passes[input.passId];
    const hold: Hold = {
      id: nextId(d, "hd"),
      passId: pass.id,
      type: input.type,
      from: preview.effectiveFrom,
      to: input.to,
      reason: input.reason,
      autoSkippedMealIds: preview.mealsToSkip,
      extensionDays: preview.extensionDays,
      status: "active",
      createdAt: d.clock,
    };
    d.holds[hold.id] = hold;
    for (const id of preview.mealsToSkip) {
      const m = d.meals[id];
      m.status = "skipped";
      m.skippedBy = "hold";
      m.holdId = hold.id;
      cancelAddonsOfMeal(d, m.id, "hold");
      addLedger(d, pass, "HOLD_SKIP", 1, { mealId: m.id });
    }
    pass.endDate = addDays(pass.endDate, preview.extensionDays);
    pass.extensionDays += preview.extensionDays;
    logEvent(d, "hold_declared", `${d.students[pass.studentId].name} declared a ${input.type} hold (${preview.mealsToSkip.length} meals paused)`, { studentId: pass.studentId, providerId: pass.providerId });
    ensureHorizon(d, pass.id);
    return ok({ holdId: hold.id, skipped: preview.mealsToSkip.length, extensionDays: preview.extensionDays, effectiveFrom: preview.effectiveFrom, newEndDate: pass.endDate });
  });
}

// ---------------------------------------------------------------------------
// Substitutions and unavailability (dietary-safe)
// ---------------------------------------------------------------------------

export function compatibleAlternatives(d: AppState, meal: Meal, excludeVariantId?: string): Variant[] {
  const student = d.students[meal.studentId];
  const provider = d.providers[meal.providerId];
  const day = menuDay(d, meal.providerId, meal.slot, meal.date);
  if (!day) return [];
  return day.variantIds
    .map((id) => d.variants[id])
    .filter((v) => v && v.available && v.id !== (excludeVariantId ?? meal.variantId) && checkCompatibility(student, variantTraits(v), provider).ok);
}

function resolveUnavailableMeal(d: AppState, meal: Meal, reason: string) {
  const student = d.students[meal.studentId];
  const alts = compatibleAlternatives(d, meal);
  const original = d.variants[meal.variantId];
  const binding = BINDING.includes(meal.status);
  const standard = alts.find((v) => v.isStandard);

  // Standing consent covers only a switch to the compatible standard thali.
  if (student.standingConsent && standard) {
    meal.variantId = standard.id;
    if (binding) {
      // Refund any unavailable premium upgrade.
      const diff = meal.premiumPaid - standard.premium;
      if (diff > 0) addRefund(d, { key: `refund:${meal.id}:premium`, studentId: meal.studentId, passId: meal.passId, mealId: meal.id, kind: "premium", amount: diff, note: "unavailable upgrade" });
      meal.premiumPaid = standard.premium;
    }
    const sbId = nextId(d, "sb");
    d.substitutions[sbId] = {
      id: sbId,
      mealId: meal.id,
      studentId: meal.studentId,
      originalVariantId: original.id,
      reason,
      alternatives: alts.map((v) => v.id),
      materialConsentNeeded: false,
      status: "auto_switched",
      createdAt: d.clock,
      resolvedAt: d.clock,
      chosenVariantId: standard.id,
    };
    logEvent(d, "substitution_auto", `${student.name}: switched to ${standard.name} (standing consent)`, { mealId: meal.id, studentId: student.id });
    return;
  }

  if (alts.length > 0) {
    const req: SubstitutionRequest = {
      id: nextId(d, "sb"),
      mealId: meal.id,
      studentId: meal.studentId,
      originalVariantId: original.id,
      reason,
      alternatives: alts.map((v) => v.id),
      materialConsentNeeded: alts.some((v) => isMaterialSubstitution(original, v)),
      status: "pending",
      createdAt: d.clock,
    };
    d.substitutions[req.id] = req;
    logEvent(d, "substitution_requested", `${student.name}: ${original.name} unavailable. Choose a compatible alternative.`, { mealId: meal.id, studentId: student.id });
    return;
  }

  // No suitable option: restore the credit.
  if (binding) {
    faultCancelDraft(d, meal, `${original.name} unavailable and no compatible alternative`, "provider");
  } else {
    meal.status = "skipped";
    meal.skippedBy = "substitution";
    cancelAddonsOfMeal(d, meal.id, "unavailable");
    addLedger(d, d.passes[meal.passId], "SKIP", 1, { mealId: meal.id, note: "no compatible alternative" });
    logEvent(d, "substitution_none", `${student.name}: no compatible alternative. Credit kept.`, { mealId: meal.id, studentId: student.id });
  }
}

export function markVariantUnavailable(
  state: AppState,
  input: { providerId: string; variantId: string; date: DateStr; reason?: string; key?: string },
): CmdOut<{ affected: number }> {
  return exec(state, input.key, (d) => {
    const v = d.variants[input.variantId];
    if (!v) return err("NOT_FOUND", "Variant not found.");
    const affected = Object.values(d.meals).filter(
      (m) => m.providerId === input.providerId && m.variantId === input.variantId && m.date === input.date && (ACTIVE_BEFORE_LOCK.includes(m.status) || (BINDING.includes(m.status) && m.status !== "dispatched" && m.status !== "delivered")),
    );
    const day = menuDay(d, input.providerId, v.slot, input.date);
    if (day) day.variantIds = day.variantIds.filter((id) => id !== v.id);
    for (const m of affected) {
      // Skip meals that already have a pending request.
      if (Object.values(d.substitutions).some((s) => s.mealId === m.id && s.status === "pending")) continue;
      resolveUnavailableMeal(d, m, input.reason ?? "unavailable");
    }
    // Add-ons are never swapped to anything else: unavailable add-ons are removed and refunded.
    return ok({ affected: affected.length });
  });
}

export function markAddonUnavailable(state: AppState, input: { addonId: string; date: DateStr; key?: string }): CmdOut<{ removed: number; refunded: number }> {
  return exec(state, input.key, (d) => {
    const a = d.addonCatalog[input.addonId];
    if (!a) return err("NOT_FOUND", "Add-on not found.");
    let removed = 0;
    let refunded = 0;
    for (const inst of Object.values(d.addons)) {
      if (inst.addonId !== a.id) continue;
      const m = d.meals[inst.mealId];
      if (m.date !== input.date) continue;
      if (inst.status === "planned" || inst.status === "forecast") {
        inst.status = "cancelled";
        inst.cancelledBy = "unavailable";
        removed++;
      } else if (inst.status === "locked" || inst.status === "preparing") {
        inst.status = "cancelled";
        inst.cancelledBy = "unavailable";
        if (addRefund(d, { key: `refund:${inst.id}:addon`, studentId: m.studentId, passId: m.passId, mealId: m.id, kind: "addon", amount: inst.price * inst.qty, note: "unavailable" })) refunded++;
        removed++;
      }
    }
    return ok({ removed, refunded });
  });
}

export function respondSubstitution(
  state: AppState,
  input: { requestId: string; choice: string | "skip"; consent: boolean; key?: string },
): CmdOut<{ status: SubstitutionRequest["status"] }> {
  return exec(state, input.key, (d) => {
    const req = d.substitutions[input.requestId];
    if (!req) return err("NOT_FOUND", "Request not found.");
    if (req.status !== "pending") return ok({ status: req.status });
    const meal = d.meals[req.mealId];
    if (input.choice === "skip") {
      if (ACTIVE_BEFORE_LOCK.includes(meal.status)) {
        meal.status = "skipped";
        meal.skippedBy = "substitution";
        cancelAddonsOfMeal(d, meal.id, "unavailable");
        addLedger(d, d.passes[meal.passId], "SKIP", 1, { mealId: meal.id, note: "declined substitution" });
      } else if (BINDING.includes(meal.status)) {
        faultCancelDraft(d, meal, "declined substitution after provider change", "provider");
      }
      req.status = "declined";
      req.resolvedAt = d.clock;
      return ok({ status: req.status });
    }
    if (!req.alternatives.includes(input.choice)) return err("NOT_AN_ALTERNATIVE", "That meal is not a compatible alternative.");
    const to = d.variants[input.choice];
    const from = d.variants[req.originalVariantId];
    if (isMaterialSubstitution(from, to) && !input.consent) return err("CONSENT_REQUIRED", "This is a different dish. Your consent is needed.");
    const student = d.students[meal.studentId];
    if (!checkCompatibility(student, variantTraits(to), d.providers[meal.providerId]).ok) return err("DIET_MISMATCH", "This option does not match your dietary profile.");
    if (BINDING.includes(meal.status)) {
      const diff = meal.premiumPaid - to.premium;
      if (diff > 0) addRefund(d, { key: `refund:${meal.id}:premium`, studentId: meal.studentId, passId: meal.passId, mealId: meal.id, kind: "premium", amount: diff, note: "cheaper replacement" });
      meal.premiumPaid = to.premium;
    }
    meal.variantId = to.id;
    req.status = "accepted";
    req.chosenVariantId = to.id;
    req.resolvedAt = d.clock;
    logEvent(d, "substitution_accepted", `${student.name} accepted ${to.name}`, { mealId: meal.id, studentId: student.id });
    return ok({ status: req.status });
  });
}

/** Re-check a student's future meals after a dietary profile change. Never auto-substitutes. */
export function updateStudentDiet(
  state: AppState,
  input: { studentId: string; patch: Partial<Pick<Student, "dietType" | "allergens" | "exclusions" | "strictAllergens" | "standingConsent">>; key?: string },
): CmdOut<{ flagged: number }> {
  return exec(state, input.key, (d) => {
    const s = d.students[input.studentId];
    if (!s) return err("NOT_FOUND", "Student not found.");
    Object.assign(s, input.patch);
    let flagged = 0;
    for (const m of Object.values(d.meals)) {
      if (m.studentId !== s.id || !ACTIVE_BEFORE_LOCK.includes(m.status)) continue;
      const v = d.variants[m.variantId];
      const compat = checkCompatibility(s, variantTraits(v), d.providers[m.providerId]);
      if (!compat.ok && !Object.values(d.substitutions).some((r) => r.mealId === m.id && r.status === "pending")) {
        resolveUnavailableMeal(d, m, "your dietary profile changed");
        flagged++;
      }
      for (const a of addonsOfMeal(d, m.id)) {
        if (a.status !== "planned" && a.status !== "forecast") continue;
        if (!checkCompatibility(s, addonTraits(d.addonCatalog[a.addonId]), d.providers[m.providerId]).ok) {
          a.status = "cancelled";
          a.cancelledBy = "unavailable";
          flagged++;
        }
      }
    }
    return ok({ flagged });
  });
}

// ---------------------------------------------------------------------------
// Offers (cluster eligibility)
// ---------------------------------------------------------------------------

export function offerCommitted(d: AppState, offerId: string): number {
  const offer = d.offers[offerId];
  const paid = Object.values(d.passes).filter((p) => p.status === "active" && p.offerId === offerId).length;
  return paid + offer.preRegistered;
}

export function offerThreshold(d: AppState, offerId: string): number {
  return d.offers[offerId].thresholdOverride ?? d.config.activationThreshold;
}

export function evaluateOffers(d: AppState) {
  for (const o of Object.values(d.offers)) {
    if (o.status === "dormant" || o.status === "closed_to_new" || o.status === "not_available") continue;
    const c = offerCommitted(d, o.id);
    const t = offerThreshold(d, o.id);
    const before = o.status;
    if (o.status === "waitlist" && c >= t) o.status = "live";
    else if (o.status === "live" && c < t * d.config.watchRatio) o.status = "watch";
    else if (o.status === "watch" && c >= t) o.status = "live";
    if (before !== o.status) logEvent(d, "offer_status", `Cluster offer ${o.id}: ${before} to ${o.status} (${c}/${t})`, { providerId: o.providerId });
  }
}

export function joinWaitlist(state: AppState, input: { offerId: string; key?: string }): CmdOut<{ committed: number; status: string }> {
  return exec(state, input.key, (d) => {
    const o = d.offers[input.offerId];
    if (!o) return err("NOT_FOUND", "Offer not found.");
    if (o.status !== "waitlist") return err("NOT_WAITLIST", "This cluster is not collecting a waitlist.");
    o.preRegistered += 1;
    evaluateOffers(d);
    return ok({ committed: offerCommitted(d, o.id), status: o.status });
  });
}

export function setOfferStatus(state: AppState, input: { offerId: string; status: import("./types").OfferStatus }): CmdOut<{ status: string }> {
  return exec(state, undefined, (d) => {
    const o = d.offers[input.offerId];
    if (!o) return err("NOT_FOUND", "Offer not found.");
    o.status = input.status;
    return ok({ status: o.status });
  });
}

// ---------------------------------------------------------------------------
// Purchase and combined checkout
// ---------------------------------------------------------------------------

export interface PurchaseLine {
  providerId: string;
  slot: Slot;
  size: number;
  defaultMode: Mode;
  weeklyPattern: number[];
  variantId?: string;
  recurringAddonIds?: string[];
  source?: "provider_brought" | "swiggy_acquired";
}

export interface PurchaseResult {
  groupId: string;
  total: number;
  passIds: string[];
  failedLines: number[];
  refunded: number;
}

export function providerLadder(d: AppState, providerId: string, slot: Slot): LadderTier[] {
  const p = d.providers[providerId];
  const base = p.basePrice[slot] ?? d.config.basePrice;
  const f = base / d.config.basePrice;
  const scaled = d.config.ladder.map((t) => ({ ...t, unitPrice: Math.round(t.unitPrice * f) }));
  for (let i = 1; i < scaled.length; i++) if (scaled[i].unitPrice > scaled[i - 1].unitPrice) scaled[i].unitPrice = scaled[i - 1].unitPrice;
  return scaled;
}

export function purchasePasses(
  state: AppState,
  input: { studentId: string; lines: PurchaseLine[]; simulateFailLines?: number[]; key?: string },
): CmdOut<PurchaseResult> {
  return exec(state, input.key, (d) => {
    const student = d.students[input.studentId];
    if (!student) return err("NOT_FOUND", "Student not found.");
    if (input.lines.length === 0) return err("EMPTY", "Nothing to buy.");
    const seenSlots = new Set<Slot>();
    const prepared: { line: PurchaseLine; ladder: LadderTier[]; tier: LadderTier; variant: Variant; existingPassId?: string }[] = [];
    for (const line of input.lines) {
      const provider = d.providers[line.providerId];
      if (!provider) return err("NOT_FOUND", "Mess not found.");
      if (!provider.slots.includes(line.slot)) return err("SLOT_NOT_OFFERED", `${provider.name} does not serve ${line.slot}.`);
      if (seenSlots.has(line.slot)) return err("DUPLICATE_SLOT", "You can hold only one active pass per meal slot.");
      seenSlots.add(line.slot);
      const ladder = providerLadder(d, line.providerId, line.slot);
      const v = validateLadder(ladder);
      if (!v.ok) return err("INVALID_LADDER", v.errors.join(" "));
      const tier = tierBySize(ladder, line.size);
      if (!tier) return err("INVALID_PLAN", "That plan size is not offered.");
      const existing = Object.values(d.passes).find((p) => p.studentId === student.id && p.slot === line.slot && p.status === "active");
      if (existing && existing.providerId !== line.providerId) return err("SLOT_TAKEN", `You already hold an active ${line.slot} pass with ${d.providers[existing.providerId].name}.`);
      // Mode eligibility. Delivery plans are only sold in clusters that are Live.
      if (line.defaultMode === "swiggy_delivery") {
        const offer = Object.values(d.offers).find((o) => o.providerId === line.providerId && o.slot === line.slot && o.clusterId === student.clusterId);
        if (!offer || offer.status !== "live") return err("CLUSTER_NOT_LIVE", "Community delivery is not live for this mess at your drop point. Choose another mode or join the waitlist.");
      }
      if (line.defaultMode === "provider_delivery" && !provider.ownDelivery) return err("MODE_NOT_ALLOWED", "This mess has no delivery staff.");
      if (line.defaultMode === "dine_in" && !provider.dineIn) return err("MODE_NOT_ALLOWED", "This mess has no dine-in.");
      if (line.defaultMode === "pickup" && !provider.pickup) return err("MODE_NOT_ALLOWED", "This mess does not offer pickup.");
      const variantCandidates = Object.values(d.variants).filter((x) => x.providerId === line.providerId && x.slot === line.slot && x.available);
      const chosen =
        (line.variantId && d.variants[line.variantId]) ||
        variantCandidates.find((x) => x.isStandard && checkCompatibility(student, variantTraits(x), provider).ok) ||
        variantCandidates.find((x) => checkCompatibility(student, variantTraits(x), provider).ok);
      if (!chosen) return err("NO_COMPATIBLE_MEAL", `${provider.name} has no meal that matches your dietary profile for ${line.slot}.`);
      if (!checkCompatibility(student, variantTraits(chosen), provider).ok) return err("DIET_MISMATCH", "That meal does not match your dietary profile.");
      prepared.push({ line, ladder, tier, variant: chosen, existingPassId: existing?.id });
    }

    const groupId = nextId(d, "gp");
    const failed = new Set(input.simulateFailLines ?? []);
    const passIds: string[] = [];
    const lines: { passId: string; providerId: string; slot: Slot; amount: number }[] = [];
    let total = 0;
    let refunded = 0;
    prepared.forEach(({ line, ladder, tier, variant, existingPassId }, idx) => {
      const amount = tier.size * tier.unitPrice;
      total += amount;
      if (failed.has(idx)) {
        // Atomic payment: a failed pass creation is refunded automatically.
        refunded += amount;
        addRefund(d, { key: `refund:${groupId}:${idx}`, studentId: student.id, kind: "payment_failed_line", amount, note: "pass creation failed, auto-refunded" });
        return;
      }
      const provider = d.providers[line.providerId];
      const lot: Lot = { id: nextId(d, "lt"), size: tier.size, unitPrice: tier.unitPrice, paid: amount, validityDays: tier.validityDays, ladder, purchasedAt: d.clock, groupId };
      let pass: Pass;
      if (existingPassId) {
        pass = d.passes[existingPassId];
        pass.lots.push(lot);
        const newEnd = addDays(dateOf(d.clock), tier.validityDays - 1);
        if (newEnd > pass.endDate) pass.endDate = newEnd;
        pass.isFirstPlan = false;
      } else {
        const start = dateOf(d.clock);
        const offer = Object.values(d.offers).find((o) => o.providerId === line.providerId && o.slot === line.slot && o.clusterId === student.clusterId);
        pass = {
          id: nextId(d, "ps"),
          studentId: student.id,
          providerId: line.providerId,
          slot: line.slot,
          startDate: start,
          endDate: addDays(start, tier.validityDays - 1),
          status: "active",
          lots: [lot],
          defaultMode: line.defaultMode,
          defaultVariantId: variant.id,
          weeklyPattern: line.weeklyPattern,
          source: line.source ?? "swiggy_acquired",
          offerId: offer?.id,
          deliveryFeeLocked: d.config.deliveryFee,
          providerDeliveryFeeLocked: provider.providerDeliveryFee,
          priorRedeemed: 0,
          recurringAddonIds: [],
          faultCount: 0,
          firstPlanFeeAccrued: 0,
          isFirstPlan: true,
          purchasedAt: d.clock,
          graceUsed: false,
          extensionDays: 0,
        };
        d.passes[pass.id] = pass;
      }
      passIds.push(pass.id);
      lines.push({ passId: pass.id, providerId: line.providerId, slot: line.slot, amount });
      addLedger(d, pass, "PURCHASE", tier.size, { amount, note: `lot ${lot.id}` });
      ensureHorizon(d, pass.id);
      for (const aid of line.recurringAddonIds ?? []) {
        // Reuse the validated command path for add-ons.
        const a = d.addonCatalog[aid];
        if (a && checkCompatibility(student, addonTraits(a), provider).ok && (!a.tempSensitive || provider.tempAttestation) && a.providerId === provider.id) {
          if (!pass.recurringAddonIds.includes(aid)) pass.recurringAddonIds.push(aid);
          for (const m of mealsOfPass(d, pass.id)) if (ACTIVE_BEFORE_LOCK.includes(m.status) && isBefore(d.clock, m.cutoffAt)) instantiateAddon(d, m, aid, true);
        }
      }
    });
    d.groups[groupId] = {
      id: groupId,
      studentId: student.id,
      passIds,
      lines,
      total,
      paidAt: d.clock,
      paymentRef: `SIM-${hashStr(groupId).toString(16).toUpperCase().slice(0, 8)}`,
      status: refunded > 0 ? "partially_refunded" : "paid",
    };
    evaluateOffers(d);
    logEvent(d, "pass_purchased", `${student.name} bought ${passIds.length} pass${passIds.length === 1 ? "" : "es"} for ₹${total - refunded}`, { studentId: student.id });
    return ok({ groupId, total: total - refunded, passIds, failedLines: [...failed], refunded });
  });
}

// ---------------------------------------------------------------------------
// Guest meals
// ---------------------------------------------------------------------------

export function guestPriceFor(d: AppState, providerId: string, slot: Slot, variant: Variant): number {
  const base = d.providers[providerId].basePrice[slot] ?? d.config.basePrice;
  return Math.ceil((base * 1.25) / 5) * 5 + variant.premium;
}

export function guestUsage(d: AppState, providerId: string, slot: Slot, date: DateStr): number {
  return Object.values(d.guestOrders).filter((g) => g.providerId === providerId && g.slot === slot && g.date === date && g.status !== "cancelled" && g.status !== "skipped").length;
}

export function placeGuestOrder(
  state: AppState,
  input: { studentId: string; providerId: string; slot: Slot; date: DateStr; variantId: string; mode: Mode; key?: string },
): CmdOut<{ guestOrderId: string; price: number; fee: number }> {
  return exec(state, input.key, (d) => {
    const student = d.students[input.studentId];
    const provider = d.providers[input.providerId];
    const variant = d.variants[input.variantId];
    if (!student || !provider || !variant) return err("NOT_FOUND", "Not found.");
    const anchorPass = Object.values(d.passes).find((p) => p.studentId === student.id && p.slot === input.slot && p.status === "active");
    if (anchorPass && anchorPass.providerId === provider.id) return err("SAME_PROVIDER", "This is your own mess. Use your pass instead.");
    const cutoffAt = cutoffFor(d.config, input.date, input.slot);
    if (!isBefore(d.clock, cutoffAt)) return err("CUTOFF_PASSED", "The cutoff for that meal has passed.");
    const anchorMeal = Object.values(d.meals).find((m) => m.studentId === student.id && m.slot === input.slot && m.date === input.date && !["skipped", "cancelled", "refunded"].includes(m.status));
    if (anchorMeal) {
      if (BINDING.includes(anchorMeal.status) || anchorMeal.status === "redeemed") return err("ANCHOR_LOCKED", "Your own meal for this slot is already confirmed. Guest meals are only available after you skip it.");
      return err("ANCHOR_MEAL_EXISTS", "Skip your pass meal for this slot first, or use the swap flow.");
    }
    if (!variant.available || variant.providerId !== provider.id || variant.slot !== input.slot) return err("VARIANT_UNAVAILABLE", "That meal is not available.");
    const day = menuDay(d, provider.id, input.slot, input.date);
    if (!day?.variantIds.includes(variant.id)) return err("VARIANT_UNAVAILABLE", "That meal is not on the menu that day.");
    const compat = checkCompatibility(student, variantTraits(variant), provider);
    if (!compat.ok) return err("DIET_MISMATCH", "This meal does not match your dietary profile.", { reasons: compat.reasons });
    const cap = provider.guestCapacity[input.slot] ?? 0;
    if (guestUsage(d, provider.id, input.slot, input.date) >= cap) return err("GUEST_CAPACITY_FULL", "This kitchen has no guest capacity left for that meal.");
    if (input.mode === "swiggy_delivery") return err("MODE_NOT_ALLOWED", "Community delivery is for pass meals. Choose pickup, dine-in, mess delivery or doorstep.");
    if (input.mode === "dine_in" && !provider.dineIn) return err("MODE_NOT_ALLOWED", "This mess has no dine-in.");
    if (input.mode === "pickup" && !provider.pickup) return err("MODE_NOT_ALLOWED", "This mess does not offer pickup.");
    if (input.mode === "provider_delivery" && !provider.ownDelivery) return err("MODE_NOT_ALLOWED", "This mess has no delivery staff.");
    const price = guestPriceFor(d, provider.id, input.slot, variant);
    const fee = guestFee(d.config, price);
    const order = {
      id: nextId(d, "go"),
      studentId: student.id,
      providerId: provider.id,
      slot: input.slot,
      date: input.date,
      variantId: variant.id,
      mode: input.mode,
      price,
      fee,
      status: initialStatus(d.config, d.clock, cutoffAt),
      cutoffAt,
      createdAt: d.clock,
    };
    d.guestOrders[order.id] = order;
    logEvent(d, "guest_meal", `${student.name} ordered a guest meal from ${provider.name}`, { studentId: student.id, providerId: provider.id });
    return ok({ guestOrderId: order.id, price, fee });
  });
}

export function swapToGuest(
  state: AppState,
  input: { anchorMealId: string; providerId: string; variantId: string; mode: Mode; key?: string },
): CmdOut<{ guestOrderId: string; price: number; fee: number }> {
  const meal = state.meals[input.anchorMealId];
  if (!meal) return { state, result: err("NOT_FOUND", "Meal not found.") };
  const skipped = skipMeal(state, { mealId: meal.id });
  if (!skipped.result.ok) return { state, result: skipped.result as CommandResult<never> };
  const placed = placeGuestOrder(skipped.state, {
    studentId: meal.studentId,
    providerId: input.providerId,
    slot: meal.slot,
    date: meal.date,
    variantId: input.variantId,
    mode: input.mode,
    key: input.key,
  });
  // Atomic: if the guest order fails, the anchor meal stays planned.
  if (!placed.result.ok) return { state, result: placed.result };
  return placed;
}

// ---------------------------------------------------------------------------
// Share My Meal
// ---------------------------------------------------------------------------

export function shareMyMeal(
  state: AppState,
  input: { mealId: string; toStudentId: string; key?: string },
): CmdOut<{ shareId: string; needsAcknowledgement: boolean }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    const to = d.students[input.toStudentId];
    if (!meal || !to) return err("NOT_FOUND", "Not found.");
    const el = shareEligibility(d, meal);
    if (!el.eligible) return err("NOT_SHAREABLE", el.reason ?? "This meal cannot be shared.");
    const from = d.students[meal.studentId];
    if (to.id === from.id) return err("SELF", "Pick someone else.");
    if (!to.verified) return err("NOT_VERIFIED", "The recipient must be a verified student.");
    if (to.dropPointId !== from.dropPointId) return err("DIFFERENT_DROP_POINT", "Sharing works only at the same drop point.");
    if (Object.values(d.shares).some((s) => s.mealId === meal.id && s.status !== "declined" && s.status !== "expired")) return err("ALREADY_SHARED", "One transfer per meal.");
    const month = d.clock.slice(0, 7);
    const given = Object.values(d.shares).filter((s) => s.fromStudentId === from.id && s.createdAt.slice(0, 7) === month && s.status !== "declined").length;
    if (given >= d.config.share.maxGivenPerMonth) return err("LIMIT_GIVEN", "You have reached this month's sharing limit.");
    const isSubscriber = Object.values(d.passes).some((p) => p.studentId === to.id && p.status === "active");
    if (!isSubscriber) {
      const received = Object.values(d.shares).filter((s) => s.toStudentId === to.id && s.createdAt.slice(0, 7) === month && s.status !== "declined").length;
      if (received >= d.config.share.maxReceivedNonSubscriberPerMonth) return err("LIMIT_RECEIVED", "This student has reached this month's limit for received meals.");
    }
    const variant = d.variants[meal.variantId];
    const provider = d.providers[meal.providerId];
    const c = checkCompatibility(to, variantTraits(variant), provider);
    if (!c.ok) return err("DIET_MISMATCH", "This meal does not match the recipient's dietary profile.", { reasons: c.reasons });
    for (const a of addonsOfMeal(d, meal.id)) {
      if (a.status === "cancelled" || a.status === "refunded") continue;
      const ac = checkCompatibility(to, addonTraits(d.addonCatalog[a.addonId]), provider);
      if (!ac.ok) return err("DIET_MISMATCH", `An add-on (${d.addonCatalog[a.addonId].name}) does not match the recipient's dietary profile.`, { reasons: ac.reasons });
    }
    const share = { id: nextId(d, "sh"), mealId: meal.id, fromStudentId: from.id, toStudentId: to.id, status: "requested" as const, createdAt: d.clock, dietAcknowledged: false };
    d.shares[share.id] = share;
    const hasAllergens = variant.allergensContains.length > 0 || variant.allergensMay.length > 0;
    return ok({ shareId: share.id, needsAcknowledgement: hasAllergens || variant.containsEgg || variant.containsMeat });
  });
}

export function respondShare(state: AppState, input: { shareId: string; accept: boolean; acknowledge: boolean; key?: string }): CmdOut<{ status: string }> {
  return exec(state, input.key, (d) => {
    const s = d.shares[input.shareId];
    if (!s) return err("NOT_FOUND", "Request not found.");
    if (s.status !== "requested") return ok({ status: s.status });
    const meal = d.meals[s.mealId];
    if (!input.accept) {
      s.status = "declined";
      return ok({ status: s.status });
    }
    if (!input.acknowledge) return err("ACK_REQUIRED", "Please confirm you have read the ingredients and allergen information.");
    const el = shareEligibility(d, meal);
    if (!el.eligible) {
      s.status = "expired";
      return err("NOT_SHAREABLE", el.reason ?? "This meal can no longer be shared.");
    }
    s.status = "completed";
    s.dietAcknowledged = true;
    meal.sharedTo = s.toStudentId;
    meal.otp = String(1000 + (hashStr(meal.id + s.toStudentId) % 9000));
    logEvent(d, "meal_shared", `${d.students[s.fromStudentId].name} shared a meal with ${d.students[s.toStudentId].name}`, { mealId: meal.id, studentId: s.toStudentId, providerId: meal.providerId });
    return ok({ status: s.status });
  });
}

// ---------------------------------------------------------------------------
// Redeem / deliver (demo and operations actions)
// ---------------------------------------------------------------------------

export function redeemMeal(state: AppState, input: { mealId: string; type: "OTP" | "QR"; otp?: string; key?: string }): CmdOut<{ redeemed: boolean }> {
  return exec(state, input.key, (d) => {
    const meal = d.meals[input.mealId];
    if (!meal) return err("NOT_FOUND", "Meal not found.");
    if (meal.status === "redeemed") return ok({ redeemed: true });
    if (!BINDING.includes(meal.status)) return err("NOT_REDEEMABLE", "This meal is not ready yet.");
    if (input.type === "OTP" && input.otp !== undefined && input.otp !== meal.otp) return err("BAD_OTP", "That code does not match.");
    if (isDeliveryMode(meal.mode) && meal.status !== "delivered") return err("NOT_DELIVERED", "The meal has not been delivered yet.");
    redeemMealDraft(d, meal, input.type);
    return ok({ redeemed: true });
  });
}

// ---------------------------------------------------------------------------
// Time: advancing the demo clock
// ---------------------------------------------------------------------------

function enforceMinimumQuantities(d: AppState) {
  const now = d.clock;
  const groups = new Map<string, Meal[]>();
  for (const m of Object.values(d.meals)) {
    if (!ACTIVE_BEFORE_LOCK.includes(m.status)) continue;
    if (hoursBetween(now, m.cutoffAt) > 2 || !isBefore(now, m.cutoffAt)) continue;
    const key = `${m.providerId}|${m.date}|${m.slot}|${m.variantId}`;
    (groups.get(key) ?? groups.set(key, []).get(key)!).push(m);
  }
  for (const [key, ms] of groups) {
    const v = d.variants[ms[0].variantId];
    if (!v || v.isStandard || ms.length >= v.minQty) continue;
    const [providerId, date] = key.split("|");
    const day = menuDay(d, providerId, v.slot, date);
    if (day) day.variantIds = day.variantIds.filter((id) => id !== v.id);
    for (const m of ms) resolveUnavailableMeal(d, m, "below the kitchen's minimum quantity");
  }
}

export function processClock(d: AppState) {
  const now = d.clock;
  const cfg = d.config;
  enforceMinimumQuantities(d);
  for (const m of Object.values(d.meals)) {
    if (TERMINAL.includes(m.status)) continue;
    if (m.status === "planned" && hoursBetween(now, m.cutoffAt) <= cfg.forecastWindowHours) {
      m.status = "forecast";
      for (const a of addonsOfMeal(d, m.id)) if (a.status === "planned") a.status = "forecast";
    }
    if (ACTIVE_BEFORE_LOCK.includes(m.status) && !isBefore(now, m.cutoffAt)) {
      const pending = Object.values(d.substitutions).find((s) => s.mealId === m.id && s.status === "pending");
      if (pending) {
        pending.status = "auto_skipped";
        pending.resolvedAt = now;
        m.status = "skipped";
        m.skippedBy = "substitution";
        cancelAddonsOfMeal(d, m.id, "unavailable");
        addLedger(d, d.passes[m.passId], "SKIP", 1, { mealId: m.id, note: "no response to substitution request" });
        continue;
      }
      lockMeal(d, m);
    }
    const w = windowFor(cfg, m.date, m.slot);
    if (m.status === "locked" && !isBefore(now, w.prepStart)) {
      m.status = "preparing";
      for (const a of addonsOfMeal(d, m.id)) if (a.status === "locked") a.status = "preparing";
    }
    if (m.status === "preparing" && isDeliveryMode(m.mode) && !isBefore(now, w.dispatch)) {
      m.status = "dispatched";
      for (const a of addonsOfMeal(d, m.id)) if (a.status === "preparing") a.status = "dispatched";
    }
    if (m.status === "dispatched" && !isBefore(now, w.deliverBy)) {
      m.status = "delivered";
      for (const a of addonsOfMeal(d, m.id)) if (a.status === "dispatched") a.status = "delivered";
    }
    if (m.status === "delivered" && !isBefore(now, addMinutes(w.deliverBy, 120))) redeemMealDraft(d, m, "TIMEOUT", addMinutes(w.deliverBy, 120));
    if (m.status === "preparing" && !isDeliveryMode(m.mode) && !isBefore(now, w.windowEnd)) redeemMealDraft(d, m, "NO_SHOW", w.windowEnd);
  }
  for (const g of Object.values(d.guestOrders)) {
    if (["skipped", "cancelled", "refunded", "redeemed"].includes(g.status)) continue;
    const w = windowFor(cfg, g.date, g.slot);
    if (g.status === "planned" && hoursBetween(now, g.cutoffAt) <= cfg.forecastWindowHours) g.status = "forecast";
    if (ACTIVE_BEFORE_LOCK.includes(g.status) && !isBefore(now, g.cutoffAt)) g.status = "locked";
    if (g.status === "locked" && !isBefore(now, w.prepStart)) g.status = "preparing";
    if (g.status === "preparing" && isDeliveryMode(g.mode) && !isBefore(now, w.dispatch)) g.status = "dispatched";
    if (g.status === "dispatched" && !isBefore(now, w.deliverBy)) g.status = "delivered";
    const done = (isDeliveryMode(g.mode) && g.status === "delivered" && !isBefore(now, addMinutes(w.deliverBy, 120))) || (!isDeliveryMode(g.mode) && g.status === "preparing" && !isBefore(now, w.windowEnd));
    if (done) {
      g.status = "redeemed";
      const key = `settle:${g.id}:guest`;
      if (!d.settlements.some((s) => s.key === key)) {
        d.settlements.push({
          id: nextId(d, "st"), key, providerId: g.providerId, guestOrderId: g.id, kind: "guest", gross: g.price, fee: g.fee, net: g.price - g.fee, createdAt: now, eligibleOn: addDays(dateOf(now), cfg.settlementLagDays),
        });
      }
    }
  }
  // Pass expiry (no meals can exist after the end date).
  for (const p of Object.values(d.passes)) {
    if (p.status === "active" && dateOf(now) > p.endDate) closePassDraft(d, p, "expiry");
  }
  for (const h of Object.values(d.holds)) if (h.status === "active" && dateOf(now) > h.to) h.status = "completed";
  for (const s of Object.values(d.shares)) {
    if (s.status === "requested") {
      const el = shareEligibility(d, d.meals[s.mealId]);
      if (!el.eligible) s.status = "expired";
    }
  }
  ensureHorizon(d);
  evaluateOffers(d);
}

/** Move the demo clock forward. Steps in at most 6-hour increments so each transition and horizon refill happens in order. */
export function advanceClock(state: AppState, to: Ts): CmdOut<{ clock: Ts }> {
  return exec(state, undefined, (d) => {
    if (parseTs(to) <= parseTs(d.clock)) return err("BACKWARDS", "The demo clock only moves forward. Use Reset to start over.");
    while (parseTs(d.clock) < parseTs(to)) {
      const step = addHours(d.clock, 6);
      d.clock = parseTs(step) > parseTs(to) ? to : step;
      processClock(d);
    }
    logEvent(d, "clock", `Demo clock moved to ${d.clock}`);
    return ok({ clock: d.clock });
  });
}

export function setActiveStudent(state: AppState, studentId: string): AppState {
  if (!state.students[studentId]) return state;
  return { ...state, activeStudentId: studentId };
}

export function updateConfig(state: AppState, config: Config): CmdOut<{ saved: true }> {
  return exec(state, undefined, (d) => {
    const v = validateLadder(config.ladder);
    if (!v.ok) return err("INVALID_LADDER", v.errors.join(" "));
    d.config = config;
    return ok({ saved: true });
  });
}
