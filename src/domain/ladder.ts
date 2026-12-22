/**
 * Price ladder, usage-based consumption charge and refund.
 *
 * Consumption charge C(k, r) = k x unitPrice(t(k + r)), capped at the amount paid.
 *  - k = consumed meals (including student no-shows)
 *  - r = credits restored after a provider/platform fault. Counted for tier choice only,
 *        so a fault never pushes the student into a worse tier.
 *  - t(n) = smallest ladder plan with size >= n, else the largest plan.
 * Refund = max(0, paid - C).
 */

export interface LadderTier {
  size: number;
  validityDays: number;
  unitPrice: number;
}

export interface LadderValidation {
  ok: boolean;
  errors: string[];
}

export function planTotal(t: LadderTier): number {
  return t.size * t.unitPrice;
}

/**
 * A valid ladder guarantees that consuming one more meal never lowers the consumption charge.
 *  1. sizes strictly increasing
 *  2. unit prices non-increasing with size
 *  3. plan totals strictly increasing
 *  4. (s_i + 1) * u_(i+1) >= s_i * u_i for each adjacent pair (tier-boundary monotonicity)
 */
export function validateLadder(ladder: LadderTier[]): LadderValidation {
  const errors: string[] = [];
  if (ladder.length === 0) errors.push("Ladder is empty.");
  for (const t of ladder) {
    if (!Number.isInteger(t.size) || t.size <= 0) errors.push(`Plan size ${t.size} must be a positive integer.`);
    if (!(t.unitPrice > 0)) errors.push(`Unit price for ${t.size} meals must be positive.`);
    if (!(t.validityDays > 0)) errors.push(`Validity for ${t.size} meals must be positive.`);
  }
  for (let i = 0; i + 1 < ladder.length; i++) {
    const a = ladder[i];
    const b = ladder[i + 1];
    if (!(b.size > a.size)) errors.push(`Sizes must be strictly increasing (${a.size} then ${b.size}).`);
    if (b.unitPrice > a.unitPrice) errors.push(`Unit price must not increase with size (${a.size}: ${a.unitPrice}, ${b.size}: ${b.unitPrice}).`);
    if (!(planTotal(b) > planTotal(a))) errors.push(`Plan totals must strictly increase (${a.size} then ${b.size}).`);
    if ((a.size + 1) * b.unitPrice < a.size * a.unitPrice) {
      errors.push(`Tier boundary violated between ${a.size} and ${b.size}: consuming one more meal would lower the charge.`);
    }
    if (b.validityDays < a.validityDays) errors.push(`Validity must not shrink with size (${a.size} then ${b.size}).`);
  }
  return { ok: errors.length === 0, errors };
}

export function tierFor(ladder: LadderTier[], n: number): LadderTier {
  const sorted = [...ladder].sort((a, b) => a.size - b.size);
  for (const t of sorted) if (t.size >= n) return t;
  return sorted[sorted.length - 1];
}

export function tierBySize(ladder: LadderTier[], size: number): LadderTier | undefined {
  return ladder.find((t) => t.size === size);
}

export function consumptionCharge(ladder: LadderTier[], paid: number, consumed: number, restoredFaults = 0): number {
  if (consumed <= 0) return 0;
  const tier = tierFor(ladder, consumed + restoredFaults);
  return Math.min(paid, consumed * tier.unitPrice);
}

export function refundFor(ladder: LadderTier[], paid: number, consumed: number, restoredFaults = 0): number {
  return Math.max(0, paid - consumptionCharge(ladder, paid, consumed, restoredFaults));
}

export interface RefundRow {
  consumed: number;
  tier: LadderTier;
  charge: number;
  refund: number;
}

export function refundTable(ladder: LadderTier[], size: number, paid: number): RefundRow[] {
  const rows: RefundRow[] = [];
  for (let k = 0; k <= size; k++) {
    const tier = tierFor(ladder, k);
    const charge = consumptionCharge(ladder, paid, k, 0);
    rows.push({ consumed: k, tier, charge, refund: Math.max(0, paid - charge) });
  }
  return rows;
}

/** Derive a provider ladder from the base ladder, scaled to the provider's base price (26-meal unit). */
export function scaleLadder(base: LadderTier[], basePrice: number, providerBase: number): LadderTier[] {
  if (providerBase === basePrice) return base.map((t) => ({ ...t }));
  const f = providerBase / basePrice;
  const scaled = base.map((t) => ({ ...t, unitPrice: Math.round(t.unitPrice * f) }));
  // Repair: enforce non-increasing unit prices after rounding.
  for (let i = 1; i < scaled.length; i++) {
    if (scaled[i].unitPrice > scaled[i - 1].unitPrice) scaled[i].unitPrice = scaled[i - 1].unitPrice;
  }
  return scaled;
}

export interface PriceBreakdown {
  size: number;
  unitPrice: number;
  total: number;
  validityDays: number;
  skipRoomDays: number;
}

export function priceBreakdown(t: LadderTier): PriceBreakdown {
  return {
    size: t.size,
    unitPrice: t.unitPrice,
    total: planTotal(t),
    validityDays: t.validityDays,
    skipRoomDays: t.validityDays - t.size,
  };
}
