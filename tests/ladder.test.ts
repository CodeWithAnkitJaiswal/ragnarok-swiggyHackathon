import { describe, expect, it } from "vitest";
import fc from "fast-check";
import { DEFAULT_CONFIG } from "@/domain/config";
import {
  consumptionCharge,
  planTotal,
  refundFor,
  refundTable,
  scaleLadder,
  tierFor,
  validateLadder,
  type LadderTier,
} from "@/domain/ladder";

const L = DEFAULT_CONFIG.ladder;

describe("ladder validation", () => {
  it("accepts the default ladder with the documented totals", () => {
    expect(validateLadder(L).ok).toBe(true);
    expect(L.map(planTotal)).toEqual([567, 1540, 1824, 1950, 2190]);
  });

  it("rejects a ladder where unit price increases with size", () => {
    const bad: LadderTier[] = [
      { size: 7, validityDays: 10, unitPrice: 70 },
      { size: 20, validityDays: 28, unitPrice: 77 },
    ];
    expect(validateLadder(bad).ok).toBe(false);
  });

  it("rejects a ladder violating tier-boundary monotonicity", () => {
    // (20+1)*60 = 1260 < 20*77 = 1540: consuming one more meal would lower the charge.
    const bad: LadderTier[] = [
      { size: 20, validityDays: 28, unitPrice: 77 },
      { size: 30, validityDays: 40, unitPrice: 60 },
    ];
    const v = validateLadder(bad);
    expect(v.ok).toBe(false);
    expect(v.errors.join(" ")).toMatch(/boundary/i);
  });

  it("rejects non-increasing totals and shrinking validity", () => {
    expect(validateLadder([{ size: 10, validityDays: 20, unitPrice: 50 }, { size: 11, validityDays: 10, unitPrice: 45 }]).ok).toBe(false);
  });
});

describe("usage-based consumption charge (AC-3)", () => {
  const paid = 2190; // 30 meals at 73
  it("matches the worked example: 20 consumed -> charge 1,540, refund 650", () => {
    expect(consumptionCharge(L, paid, 20)).toBe(1540);
    expect(refundFor(L, paid, 20)).toBe(650);
  });

  it("matches the 30-plan reference table", () => {
    const expected: Record<number, [number, number]> = {
      7: [567, 1623],
      10: [770, 1420],
      15: [1155, 1035],
      20: [1540, 650],
      21: [1596, 594],
      22: [1672, 518],
      24: [1824, 366],
      25: [1875, 315],
      26: [1950, 240],
      27: [1971, 219],
      28: [2044, 146],
      29: [2117, 73],
      30: [2190, 0],
    };
    for (const [k, [charge, refund]] of Object.entries(expected)) {
      expect(consumptionCharge(L, paid, Number(k))).toBe(charge);
      expect(refundFor(L, paid, Number(k))).toBe(refund);
    }
  });

  it("fault-restored credits count for tier choice only: r=3, k=22 -> 22 x 75 = 1,650, refund 540", () => {
    expect(consumptionCharge(L, paid, 22, 3)).toBe(1650);
    expect(refundFor(L, paid, 22, 3)).toBe(540);
  });

  it("zero consumption is a full refund (min consumption charge is 0)", () => {
    expect(refundFor(L, paid, 0)).toBe(paid);
  });

  it("never lets the charge exceed what was paid", () => {
    expect(consumptionCharge(L, 100, 30)).toBe(100);
  });

  it("tierFor picks the smallest plan >= n, else the largest", () => {
    expect(tierFor(L, 8).size).toBe(20);
    expect(tierFor(L, 26).size).toBe(26);
    expect(tierFor(L, 99).size).toBe(30);
  });

  it("refund table has 31 rows for a 30-plan and is non-negative", () => {
    const rows = refundTable(L, 30, paid);
    expect(rows).toHaveLength(31);
    expect(rows.every((r) => r.refund >= 0)).toBe(true);
  });
});

/** Build random valid ladders: sizes ascending, prices non-increasing, boundary condition holds by construction. */
const ladderArb = fc
  .tuple(
    fc.uniqueArray(fc.integer({ min: 1, max: 60 }), { minLength: 2, maxLength: 6 }),
    fc.integer({ min: 30, max: 150 }),
    fc.array(fc.double({ min: 0, max: 1, noNaN: true }), { minLength: 6, maxLength: 6 }),
  )
  .map(([sizesRaw, u1, fracs]) => {
    const sizes = [...sizesRaw].sort((a, b) => a - b);
    const ladder: LadderTier[] = [];
    let prev = u1;
    sizes.forEach((s, i) => {
      let u = prev;
      if (i > 0) {
        const lo = Math.ceil(((sizes[i - 1]) * prev) / (sizes[i - 1] + 1));
        u = Math.round(lo + fracs[i] * (prev - lo));
      }
      ladder.push({ size: s, validityDays: 10 + s, unitPrice: Math.max(1, u) });
      prev = Math.max(1, u);
    });
    return ladder;
  })
  .filter((l) => validateLadder(l).ok);

describe("monotonicity property: one more consumed meal never lowers the charge", () => {
  it("holds for random valid ladders and all k, with and without fault restorations", () => {
    fc.assert(
      fc.property(ladderArb, fc.integer({ min: 0, max: 5 }), (ladder, r) => {
        const biggest = ladder[ladder.length - 1];
        const paid = planTotal(biggest);
        let prevCharge = -1;
        for (let k = 0; k <= biggest.size; k++) {
          const c = consumptionCharge(ladder, paid, k, 0);
          const refund = refundFor(ladder, paid, k, 0);
          if (c < prevCharge) return false;
          if (refund < 0 || refund > paid) return false;
          if (c > paid) return false;
          prevCharge = c;
        }
        // With a constant r the property must still hold.
        prevCharge = -1;
        for (let k = 0; k <= biggest.size; k++) {
          const c = consumptionCharge(ladder, paid, k, r);
          if (c < prevCharge) return false;
          prevCharge = c;
        }
        return true;
      }),
      { numRuns: 300 },
    );
  });

  it("holds for the default ladder at every k", () => {
    const paid = 2190;
    let prev = -1;
    for (let k = 0; k <= 30; k++) {
      const c = consumptionCharge(L, paid, k);
      expect(c).toBeGreaterThanOrEqual(prev);
      prev = c;
    }
  });
});

describe("scaled provider ladders", () => {
  it.each([70, 80, 90, 45, 75])("base %i produces a valid ladder", (base) => {
    expect(validateLadder(scaleLadder(L, 75, base)).ok).toBe(true);
  });
});
