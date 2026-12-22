import type { AddonInstance, AppState, Meal, MealStatus, Pass, Provider, SettlementLine, Slot, Variant, ClusterOffer } from "./types";
import { addDays, dateOf, dayDiff, dow, hoursBetween, type DateStr, type Ts } from "./time";
import { addonFee, passMealFee, round2 } from "./fees";
import { classifyBatch, probLessThan, type BatchEconomics } from "./delivery";
import { BINDING, ACTIVE_BEFORE_LOCK, allocateLots, creditSummary, cutoffFor, isDeliveryMode, offerCommitted, offerThreshold, windowFor } from "./engine";
import { guestFee } from "./fees";

// ---------------------------------------------------------------------------
// Cached index (state objects are immutable once produced by a command)
// ---------------------------------------------------------------------------

interface Index {
  mealsByPass: Map<string, Meal[]>;
  addonsByMeal: Map<string, AddonInstance[]>;
}
const cache = new WeakMap<AppState, Index>();

function index(state: AppState): Index {
  const hit = cache.get(state);
  if (hit) return hit;
  const mealsByPass = new Map<string, Meal[]>();
  for (const m of Object.values(state.meals)) {
    const arr = mealsByPass.get(m.passId);
    if (arr) arr.push(m);
    else mealsByPass.set(m.passId, [m]);
  }
  for (const arr of mealsByPass.values()) arr.sort((a, b) => a.date.localeCompare(b.date));
  const addonsByMeal = new Map<string, AddonInstance[]>();
  for (const a of Object.values(state.addons)) {
    const arr = addonsByMeal.get(a.mealId);
    if (arr) arr.push(a);
    else addonsByMeal.set(a.mealId, [a]);
  }
  const idx = { mealsByPass, addonsByMeal };
  cache.set(state, idx);
  return idx;
}

export const mealsForPass = (s: AppState, passId: string): Meal[] => index(s).mealsByPass.get(passId) ?? [];
export const addonsForMeal = (s: AppState, mealId: string): AddonInstance[] => index(s).addonsByMeal.get(mealId) ?? [];

export function today(s: AppState): DateStr {
  return dateOf(s.clock);
}

// ---------------------------------------------------------------------------
// Student
// ---------------------------------------------------------------------------

export function studentPasses(s: AppState, studentId: string, activeOnly = true): Pass[] {
  return Object.values(s.passes)
    .filter((p) => p.studentId === studentId && (!activeOnly || p.status === "active"))
    .sort((a, b) => ["breakfast", "lunch", "dinner"].indexOf(a.slot) - ["breakfast", "lunch", "dinner"].indexOf(b.slot));
}

export interface PassCredits {
  size: number;
  planned: number;
  locked: number;
  redeemed: number;
  available: number;
  skippedCount: number;
  daysLeft: number;
  validityDays: number;
  skipRoomDays: number;
}

export function passCredits(s: AppState, pass: Pass): PassCredits {
  let planned = 0;
  let locked = 0;
  let redeemed = pass.priorRedeemed;
  let skipped = 0;
  for (const m of mealsForPass(s, pass.id)) {
    if (m.status === "planned" || m.status === "forecast") planned++;
    else if (BINDING.includes(m.status)) locked++;
    else if (m.status === "redeemed") redeemed++;
    else if (m.status === "skipped") skipped++;
  }
  const size = pass.lots.reduce((a, l) => a + l.size, 0);
  const available = pass.status === "active" ? Math.max(0, size - planned - locked - redeemed) : 0;
  const validityDays = dayDiff(pass.startDate, pass.endDate) + 1;
  return {
    size,
    planned,
    locked,
    redeemed,
    available,
    skippedCount: skipped,
    daysLeft: Math.max(0, dayDiff(today(s), pass.endDate) + 1),
    validityDays,
    skipRoomDays: validityDays - size,
  };
}

export interface MealView {
  meal: Meal;
  variant: Variant;
  provider: Provider;
  dish: string;
  addons: { inst: AddonInstance; name: string; image: string }[];
  canSkip: boolean;
  canEdit: boolean;
  cutoffIn: string;
  statusLabel: string;
  tone: "plan" | "forecast" | "locked" | "live" | "done" | "off";
}

export const STATUS_LABEL: Record<MealStatus, string> = {
  planned: "Planned",
  forecast: "Forecast",
  locked: "Confirmed",
  preparing: "Preparing",
  dispatched: "On the way",
  delivered: "Delivered",
  redeemed: "Redeemed",
  skipped: "Skipped",
  cancelled: "Cancelled",
  refunded: "Refunded",
};

export function mealView(s: AppState, meal: Meal): MealView {
  const variant = s.variants[meal.variantId];
  const provider = s.providers[meal.providerId];
  const day = s.menu[meal.providerId]?.[meal.slot]?.[dow(meal.date)];
  const addons = addonsForMeal(s, meal.id)
    .filter((a) => a.status !== "cancelled" || a.cancelledBy === "skip")
    .map((a) => ({ inst: a, name: s.addonCatalog[a.addonId]?.name ?? a.addonId, image: s.addonCatalog[a.addonId]?.image ?? "" }));
  const before = ACTIVE_BEFORE_LOCK.includes(meal.status) && hoursBetween(s.clock, meal.cutoffAt) > 0;
  const hrs = hoursBetween(s.clock, meal.cutoffAt);
  const cutoffIn = hrs <= 0 ? "Cutoff passed" : hrs < 1 ? `${Math.round(hrs * 60)} min left` : hrs < 48 ? `${Math.floor(hrs)}h ${Math.round((hrs % 1) * 60)}m left` : `${Math.floor(hrs / 24)}d left`;
  const tone: MealView["tone"] =
    meal.status === "planned" ? "plan" : meal.status === "forecast" ? "forecast" : meal.status === "locked" ? "locked" : ["preparing", "dispatched", "delivered"].includes(meal.status) ? "live" : meal.status === "redeemed" ? "done" : "off";
  return {
    meal,
    variant,
    provider,
    dish: day?.dish ?? variant?.name ?? "",
    addons,
    canSkip: before,
    canEdit: before,
    cutoffIn,
    statusLabel: STATUS_LABEL[meal.status],
    tone,
  };
}

export function studentMealsOnDate(s: AppState, studentId: string, date: DateStr): MealView[] {
  const out: MealView[] = [];
  for (const p of studentPasses(s, studentId, false)) {
    for (const m of mealsForPass(s, p.id)) if (m.date === date) out.push(mealView(s, m));
  }
  const order = { breakfast: 0, lunch: 1, dinner: 2 };
  return out.sort((a, b) => order[a.meal.slot] - order[b.meal.slot]);
}

// ---------------------------------------------------------------------------
// Projected earnings
// ---------------------------------------------------------------------------

export interface MealLine {
  gross: number;
  fee: number;
  net: number;
  addonGross: number;
  addonFee: number;
  providerDeliveryFee: number;
}

/**
 * Projected provider lines for every non-redeemed meal in a pass, in date order, so that the
 * first-plan acquisition fee cap accrues in the same order it will be charged.
 */
export function projectedLines(s: AppState, pass: Pass): Map<string, MealLine> {
  const out = new Map<string, MealLine>();
  const meals = mealsForPass(s, pass.id).filter((m) => ACTIVE_BEFORE_LOCK.includes(m.status) || BINDING.includes(m.status));
  let accrued = pass.firstPlanFeeAccrued;
  const firstPlanSwiggy = pass.isFirstPlan && pass.source === "swiggy_acquired";
  // Estimate lot: first lot with capacity after what has already been consumed.
  const used = pass.priorRedeemed + mealsForPass(s, pass.id).filter((m) => m.status === "redeemed").length;
  const slots: number[] = [];
  for (const l of pass.lots) for (let i = 0; i < l.size; i++) slots.push(l.unitPrice);
  let cursor = used;
  for (const m of meals) {
    const v = s.variants[m.variantId];
    const unit = slots[Math.min(cursor, slots.length - 1)] ?? pass.lots[0].unitPrice;
    cursor++;
    const premium = BINDING.includes(m.status) ? m.premiumPaid : v?.premium ?? 0;
    const gross = unit + premium;
    const f = passMealFee(s.config, gross, { firstPlanSwiggyAcquired: firstPlanSwiggy, accrued });
    accrued += f.firstPlanPortion;
    let aGross = 0;
    let aFee = 0;
    for (const a of addonsForMeal(s, m.id)) {
      if (a.status === "cancelled" || a.status === "refunded" || a.status === "redeemed") continue;
      aGross += a.price * a.qty;
      aFee += addonFee(s.config, a.price * a.qty);
    }
    out.set(m.id, {
      gross,
      fee: f.fee,
      net: gross - f.fee,
      addonGross: aGross,
      addonFee: aFee,
      providerDeliveryFee: m.mode === "provider_delivery" ? pass.providerDeliveryFeeLocked : 0,
    });
  }
  return out;
}

export interface EarningsSummary {
  projectedNet: number;
  projectedGross: number;
  byDate: Record<DateStr, number>;
  pending: number;
  paid: number;
  feesPaidToSwiggy: number;
  history: { date: DateStr; net: number; meals: number }[];
}

export function settlementStatus(line: SettlementLine, clock: Ts): "pending" | "paid" {
  return dateOf(clock) >= line.eligibleOn ? "paid" : "pending";
}

export function providerEarnings(s: AppState, providerId: string): EarningsSummary {
  const byDate: Record<DateStr, number> = {};
  let projectedNet = 0;
  let projectedGross = 0;
  for (const pass of Object.values(s.passes)) {
    if (pass.providerId !== providerId || pass.status !== "active") continue;
    const lines = projectedLines(s, pass);
    for (const [mealId, l] of lines) {
      const m = s.meals[mealId];
      const net = l.net + (l.addonGross - l.addonFee) + l.providerDeliveryFee;
      projectedNet += net;
      projectedGross += l.gross + l.addonGross + l.providerDeliveryFee;
      byDate[m.date] = (byDate[m.date] ?? 0) + net;
    }
  }
  for (const g of Object.values(s.guestOrders)) {
    if (g.providerId !== providerId || ["redeemed", "skipped", "cancelled", "refunded"].includes(g.status)) continue;
    const net = g.price - g.fee;
    projectedNet += net;
    projectedGross += g.price;
    byDate[g.date] = (byDate[g.date] ?? 0) + net;
  }
  let pending = 0;
  let paid = 0;
  let fees = 0;
  for (const l of s.settlements) {
    if (l.providerId !== providerId) continue;
    fees += l.fee;
    if (settlementStatus(l, s.clock) === "paid") paid += l.net;
    else pending += l.net;
  }
  const history = s.history
    .filter((h) => h.providerId === providerId)
    .map((h) => ({ date: h.date, net: h.net, meals: h.meals }))
    .sort((a, b) => a.date.localeCompare(b.date));
  for (const h of history) {
    paid += 0; // history is shown separately as sample data, not added to live totals
    void h;
  }
  return { projectedNet: round2(projectedNet), projectedGross: round2(projectedGross), byDate, pending: round2(pending), paid: round2(paid), feesPaidToSwiggy: round2(fees), history };
}

// ---------------------------------------------------------------------------
// Production (provider)
// ---------------------------------------------------------------------------

export interface QtyRow {
  id: string;
  name: string;
  planned: number;
  locked: number;
  projected: number;
}

export interface ProductionRow {
  providerId: string;
  date: DateStr;
  slot: Slot;
  /** Non-binding: Planned plus Forecast. */
  planned: number;
  forecast: number;
  /** Binding: Locked onwards (production the kitchen must make). */
  locked: number;
  redeemed: number;
  projected: number;
  skipped: number;
  guest: number;
  capacity: number;
  byVariant: QtyRow[];
  addons: QtyRow[];
  byMode: Record<string, number>;
  cutoffAt: Ts;
  isLockedYet: boolean;
  dietary: { veg: number; egg: number; nonVeg: number };
}

export function providerProduction(s: AppState, providerId: string, date: DateStr, slot: Slot): ProductionRow {
  const provider = s.providers[providerId];
  const variants = new Map<string, QtyRow>();
  const addons = new Map<string, QtyRow>();
  const byMode: Record<string, number> = {};
  let planned = 0;
  let forecast = 0;
  let locked = 0;
  let redeemed = 0;
  let skipped = 0;
  const dietary = { veg: 0, egg: 0, nonVeg: 0 };
  for (const m of Object.values(s.meals)) {
    if (m.providerId !== providerId || m.date !== date || m.slot !== slot) continue;
    if (m.status === "skipped") {
      skipped++;
      continue;
    }
    if (m.status === "cancelled" || m.status === "refunded") continue;
    const isPlanned = m.status === "planned" || m.status === "forecast";
    const isBinding = BINDING.includes(m.status) || m.status === "redeemed";
    if (m.status === "forecast") forecast++;
    if (isPlanned) planned++;
    else if (m.status === "redeemed") {
      redeemed++;
      locked++;
    } else locked++;
    const v = s.variants[m.variantId];
    const row = variants.get(v.id) ?? { id: v.id, name: v.name, planned: 0, locked: 0, projected: 0 };
    if (isPlanned) row.planned++;
    if (isBinding) row.locked++;
    row.projected++;
    variants.set(v.id, row);
    byMode[m.mode] = (byMode[m.mode] ?? 0) + 1;
    if (v.containsMeat) dietary.nonVeg++;
    else if (v.containsEgg) dietary.egg++;
    else dietary.veg++;
    for (const a of addonsForMeal(s, m.id)) {
      if (a.status === "cancelled" || a.status === "refunded") continue;
      const cat = s.addonCatalog[a.addonId];
      const ar = addons.get(a.addonId) ?? { id: a.addonId, name: cat.name, planned: 0, locked: 0, projected: 0 };
      if (a.status === "planned" || a.status === "forecast") ar.planned += a.qty;
      else ar.locked += a.qty;
      ar.projected += a.qty;
      addons.set(a.addonId, ar);
    }
  }
  const guest = Object.values(s.guestOrders).filter((g) => g.providerId === providerId && g.date === date && g.slot === slot && !["skipped", "cancelled", "refunded"].includes(g.status)).length;
  const cutoffAt = cutoffFor(s.config, date, slot);
  return {
    providerId,
    date,
    slot,
    planned,
    forecast,
    locked,
    redeemed,
    projected: planned + locked,
    skipped,
    guest,
    capacity: provider.capacity[slot] ?? 0,
    byVariant: [...variants.values()].sort((a, b) => b.projected - a.projected),
    addons: [...addons.values()].sort((a, b) => b.projected - a.projected),
    byMode,
    cutoffAt,
    isLockedYet: hoursBetween(s.clock, cutoffAt) <= 0,
    dietary,
  };
}

// ---------------------------------------------------------------------------
// Delivery batches
// ---------------------------------------------------------------------------

export interface BatchRow {
  key: string;
  date: DateStr;
  slot: Slot;
  providerId: string;
  providerName: string;
  clusterId: string;
  clusterName: string;
  kind: "swiggy" | "provider";
  offerId?: string;
  offerStatus?: ClusterOffer["status"];
  committed: number;
  threshold: number;
  planned: number;
  locked: number;
  projected: number;
  expectedFinal: number;
  pBelowFloor: number;
  econ: BatchEconomics;
  dropPoints: { name: string; count: number }[];
  mealIds: string[];
  dispatchAt: Ts;
}

export function batchBoard(s: AppState, date: DateStr, slot?: Slot): BatchRow[] {
  const groups = new Map<string, { meals: Meal[]; kind: "swiggy" | "provider"; clusterId: string }>();
  for (const m of Object.values(s.meals)) {
    if (m.date !== date || (slot && m.slot !== slot)) continue;
    if (m.mode !== "swiggy_delivery" && m.mode !== "provider_delivery") continue;
    if (m.status === "skipped" || m.status === "cancelled" || m.status === "refunded") continue;
    const student = s.students[m.studentId];
    const kind = m.mode === "swiggy_delivery" ? "swiggy" : "provider";
    const key = `${kind}|${student.clusterId}|${m.providerId}|${m.slot}|${m.date}`;
    const g = groups.get(key) ?? { meals: [], kind, clusterId: student.clusterId };
    g.meals.push(m);
    groups.set(key, g);
  }
  const rows: BatchRow[] = [];
  for (const [key, g] of groups) {
    const first = g.meals[0];
    const provider = s.providers[first.providerId];
    const cluster = s.clusters[g.clusterId];
    const offer = Object.values(s.offers).find((o) => o.providerId === first.providerId && o.slot === first.slot && o.clusterId === g.clusterId);
    const planned = g.meals.filter((m) => m.status === "planned" || m.status === "forecast").length;
    const locked = g.meals.length - planned;
    const projected = g.meals.length;
    const price = provider.basePrice[first.slot] ?? s.config.basePrice;
    const econ = classifyBatch(projected, s.config, { providerCanDeliver: provider.ownDelivery, price });
    const q = s.config.assumedConfirmRate;
    const expectedFinal = locked + planned * q;
    const pBelow = probLessThan(planned, q, Math.max(0, s.config.reserveFloor - locked));
    const dp = new Map<string, number>();
    for (const m of g.meals) {
      const name = cluster?.dropPoints.find((d) => d.id === s.students[m.studentId].dropPointId)?.name ?? "Drop point";
      dp.set(name, (dp.get(name) ?? 0) + 1);
    }
    rows.push({
      key,
      date,
      slot: first.slot,
      providerId: provider.id,
      providerName: provider.name,
      clusterId: g.clusterId,
      clusterName: cluster?.name ?? "",
      kind: g.kind,
      offerId: offer?.id,
      offerStatus: offer?.status,
      committed: offer ? offerCommitted(s, offer.id) : 0,
      threshold: offer ? offerThreshold(s, offer.id) : s.config.activationThreshold,
      planned,
      locked,
      projected,
      expectedFinal,
      pBelowFloor: pBelow,
      econ,
      dropPoints: [...dp.entries()].map(([name, count]) => ({ name, count })),
      mealIds: g.meals.map((m) => m.id),
      dispatchAt: windowFor(s.config, date, first.slot).dispatch,
    });
  }
  return rows.sort((a, b) => a.slot.localeCompare(b.slot) || b.projected - a.projected);
}

// ---------------------------------------------------------------------------
// Ops
// ---------------------------------------------------------------------------

export interface OfferRow {
  offer: ClusterOffer;
  clusterName: string;
  providerName: string;
  committed: number;
  threshold: number;
}

export function offerRows(s: AppState): OfferRow[] {
  return Object.values(s.offers).map((o) => ({
    offer: o,
    clusterName: s.clusters[o.clusterId].name,
    providerName: s.providers[o.providerId].name,
    committed: offerCommitted(s, o.id),
    threshold: offerThreshold(s, o.id),
  }));
}

export interface ProviderPerf {
  providerId: string;
  name: string;
  rating: number;
  activePasses: number;
  redeemed7d: number;
  cancelledFault: number;
  fulfilmentRate: number;
  planToConfirm: number;
  avgSkipRate: number;
}

export function providerPerformance(s: AppState): ProviderPerf[] {
  return Object.values(s.providers).map((p) => {
    const passes = Object.values(s.passes).filter((x) => x.providerId === p.id && x.status === "active");
    const meals = Object.values(s.meals).filter((m) => m.providerId === p.id);
    const redeemed = meals.filter((m) => m.status === "redeemed").length;
    const faults = meals.filter((m) => m.status === "cancelled" && m.remedy === "restored").length;
    const bound = meals.filter((m) => BINDING.includes(m.status) || m.status === "redeemed" || (m.status === "cancelled" && m.remedy === "restored")).length;
    const skipped = meals.filter((m) => m.status === "skipped").length;
    const planned = meals.filter((m) => ACTIVE_BEFORE_LOCK.includes(m.status)).length;
    const total = bound + skipped + planned;
    return {
      providerId: p.id,
      name: p.name,
      rating: p.rating,
      activePasses: passes.length,
      redeemed7d: redeemed,
      cancelledFault: faults,
      fulfilmentRate: bound > 0 ? (bound - faults) / bound : 1,
      planToConfirm: total > 0 ? (bound + planned) / total : 1,
      avgSkipRate: total > 0 ? skipped / total : 0,
    };
  });
}

export interface OpsSummary {
  activePasses: number;
  activeStudents: number;
  mealsTomorrow: number;
  skippedTomorrow: number;
  swiggyBatchesTomorrow: number;
  projectedDeliveryMargin: number;
  projectedNetMargin: number;
  reserveDrawProjected: number;
  fallbackBatches: number;
  planToConfirm: number;
  gmvProjectedTomorrow: number;
}

export function opsSummary(s: AppState): OpsSummary {
  const tmr = addDays(today(s), 1);
  const meals = Object.values(s.meals).filter((m) => m.date === tmr);
  const skipped = meals.filter((m) => m.status === "skipped").length;
  const rows = ["breakfast", "lunch", "dinner"].flatMap((sl) => batchBoard(s, tmr, sl as Slot)).filter((r) => r.kind === "swiggy");
  let dm = 0;
  let nm = 0;
  let draw = 0;
  let fb = 0;
  for (const r of rows) {
    dm += r.econ.deliveryMargin;
    nm += r.econ.netMargin;
    if (r.econ.netMargin < 0) draw += -r.econ.netMargin;
    if (r.econ.cls === "provider_managed" || r.econ.cls === "reserve_funded") fb++;
  }
  const active = meals.filter((m) => !["skipped", "cancelled", "refunded"].includes(m.status));
  const gmv = active.reduce((a, m) => a + (s.passes[m.passId].lots[0].unitPrice + (s.variants[m.variantId]?.premium ?? 0)), 0);
  return {
    activePasses: Object.values(s.passes).filter((p) => p.status === "active").length,
    activeStudents: new Set(Object.values(s.passes).filter((p) => p.status === "active").map((p) => p.studentId)).size,
    mealsTomorrow: active.length,
    skippedTomorrow: skipped,
    swiggyBatchesTomorrow: rows.length,
    projectedDeliveryMargin: round2(dm),
    projectedNetMargin: round2(nm),
    reserveDrawProjected: round2(draw),
    fallbackBatches: fb,
    planToConfirm: meals.length ? active.length / meals.length : 1,
    gmvProjectedTomorrow: gmv,
  };
}

// ---------------------------------------------------------------------------
// Accounting
// ---------------------------------------------------------------------------

export interface PassReconciliation {
  passId: string;
  paid: number;
  consumedAtLotPrice: number;
  trueUp: number;
  refund: number;
  closed: boolean;
  balanced: boolean;
  deferredLiability: number;
}

export function reconcilePass(s: AppState, pass: Pass): PassReconciliation {
  const paid = pass.lots.reduce((a, l) => a + l.paid, 0);
  const allocs = allocateLots(s, pass);
  const consumedAtLotPrice = allocs.reduce((a, x) => a + x.consumed * x.lot.unitPrice, 0);
  if (pass.closeSummary) {
    const c = pass.closeSummary;
    const settled = c.kind === "cooling_off" ? 0 : consumedAtLotPrice;
    const sum = settled + c.trueUp + c.refund;
    return { passId: pass.id, paid, consumedAtLotPrice: settled, trueUp: c.trueUp, refund: c.refund, closed: true, balanced: Math.abs(sum - paid) < 0.01, deferredLiability: 0 };
  }
  return { passId: pass.id, paid, consumedAtLotPrice, trueUp: 0, refund: 0, closed: false, balanced: true, deferredLiability: Math.max(0, paid - consumedAtLotPrice) };
}

export interface Accounting {
  paymentsReceived: number;
  deferredLiability: number;
  redeemedGross: number;
  feesRecognised: number;
  refundsIssued: number;
  providerPayablePending: number;
  providerPaid: number;
  deliveryFeesCharged: number;
}

export function accounting(s: AppState): Accounting {
  let payments = 0;
  let deferred = 0;
  for (const g of Object.values(s.groups)) payments += g.total;
  for (const p of Object.values(s.passes)) deferred += reconcilePass(s, p).deferredLiability;
  let gross = 0;
  let fees = 0;
  let pending = 0;
  let paid = 0;
  for (const l of s.settlements) {
    gross += l.gross;
    fees += l.fee;
    if (settlementStatus(l, s.clock) === "paid") paid += l.net;
    else pending += l.net;
  }
  const refunds = s.refunds.reduce((a, r) => a + r.amount, 0);
  const delivery = s.feeCharges.filter((f) => f.status === "charged" && f.kind === "swiggy_delivery").reduce((a, f) => a + f.amount, 0);
  return { paymentsReceived: payments, deferredLiability: deferred, redeemedGross: gross, feesRecognised: fees, refundsIssued: refunds, providerPayablePending: pending, providerPaid: paid, deliveryFeesCharged: delivery };
}

// ---------------------------------------------------------------------------
// Demo effects: before / after snapshot of everything one skip touches
// ---------------------------------------------------------------------------

export interface EffectContext {
  passId: string;
  providerId: string;
  date: DateStr;
  slot: Slot;
  variantId: string;
  addonId?: string;
}

export interface EffectSnapshot {
  studentAvailable: number;
  studentPlanned: number;
  studentLocked: number;
  kitchenPlanned: number;
  kitchenLocked: number;
  kitchenVariantQty: number;
  kitchenAddonQty: number;
  batchProjected: number;
  batchClass: string;
  projectedEarnings: number;
  opsMealsTomorrow: number;
  opsSkippedTomorrow: number;
  opsDeliveryMargin: number;
}

export function effectSnapshot(s: AppState, ctx: EffectContext): EffectSnapshot {
  const pass = s.passes[ctx.passId];
  const credits = passCredits(s, pass);
  const prod = providerProduction(s, ctx.providerId, ctx.date, ctx.slot);
  const earn = providerEarnings(s, ctx.providerId);
  const batches = batchBoard(s, ctx.date, ctx.slot).filter((b) => b.providerId === ctx.providerId && b.kind === "swiggy");
  const batch = batches[0];
  const ops = opsSummary(s);
  return {
    studentAvailable: credits.available,
    studentPlanned: credits.planned,
    studentLocked: credits.locked,
    kitchenPlanned: prod.planned,
    kitchenLocked: prod.locked,
    kitchenVariantQty: prod.byVariant.find((v) => v.id === ctx.variantId)?.projected ?? 0,
    kitchenAddonQty: ctx.addonId ? prod.addons.find((a) => a.id === ctx.addonId)?.projected ?? 0 : 0,
    batchProjected: batch?.projected ?? 0,
    batchClass: batch?.econ.cls ?? "none",
    projectedEarnings: earn.byDate[ctx.date] ?? 0,
    opsMealsTomorrow: ops.mealsTomorrow,
    opsSkippedTomorrow: ops.skippedTomorrow,
    opsDeliveryMargin: ops.projectedDeliveryMargin,
  };
}

export { isDeliveryMode, creditSummary, guestFee };
