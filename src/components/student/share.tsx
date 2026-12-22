"use client";

import { Share2, UserCheck } from "lucide-react";
import { useState } from "react";
import { useApp } from "@/store/app";
import { Button, Chip, Sheet, toast } from "@/components/ui";
import {
  checkCompatibility,
  respondShare,
  shareEligibility,
  shareMyMeal,
  variantTraits,
  addonTraits,
  addonsForMeal,
  type Student,
} from "@/domain";

/** Share My Meal (secondary feature): hand an already-confirmed meal to a verified PG-mate. No money, no credit change. */
export function ShareSheet({ mealId, onClose }: { mealId: string | null; onClose: () => void }) {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const meal = mealId ? s.meals[mealId] : undefined;
  const [picked, setPicked] = useState<string | null>(null);
  const [ack, setAck] = useState(false);
  if (!meal) return <Sheet open={false} onClose={onClose} title="Share" children={null} />;
  const from = s.students[meal.studentId];
  const variant = s.variants[meal.variantId];
  const provider = s.providers[meal.providerId];
  const el = shareEligibility(s, meal);
  const candidates = Object.values(s.students).filter((st) => st.id !== from.id && st.dropPointId === from.dropPointId && st.verified);
  const rows = candidates.slice(0, 8).map((st) => {
    const c = checkCompatibility(st, variantTraits(variant), provider);
    const addonBad = addonsForMeal(s, meal.id)
      .filter((a) => a.status !== "cancelled")
      .some((a) => !checkCompatibility(st, addonTraits(s.addonCatalog[a.addonId]), provider).ok);
    const isSub = Object.values(s.passes).some((p) => p.studentId === st.id && p.status === "active");
    return { st: st as Student, ok: c.ok && !addonBad, reason: c.ok ? (addonBad ? "An add-on does not match their profile" : "") : c.reasons[0], isSub };
  });
  const hasAllergen = variant.allergensContains.length > 0 || variant.allergensMay.length > 0 || variant.containsEgg || variant.containsMeat;

  const send = () => {
    if (!picked) return;
    const r = run((st) => shareMyMeal(st, { mealId: meal.id, toStudentId: picked, key: `share:${meal.id}:${picked}` }));
    if (!r.ok) return toast(r.error.message, "bad");
    // The recipient accepts on their own device. In the demo, show the acknowledgement and complete immediately.
    const a = run((st) => respondShare(st, { shareId: r.data.shareId, accept: true, acknowledge: ack, key: `accept:${r.data.shareId}` }));
    if (!a.ok) {
      toast(a.error.message, "bad");
      return;
    }
    toast(`Shared with ${s.students[picked].name}. No money or credit changes hands.`, "good");
    setPicked(null);
    setAck(false);
    onClose();
  };

  return (
    <Sheet
      open={!!meal}
      onClose={onClose}
      title="Share My Meal"
      footer={
        <Button className="w-full" disabled={!el.eligible || !picked || (hasAllergen && !ack)} onClick={send}>
          <Share2 size={14} /> Share this meal
        </Button>
      }
    >
      {!el.eligible ? (
        <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-900">{el.reason}</p>
      ) : (
        <div className="space-y-3">
          <p className="text-sm text-ink-2">
            Hand your confirmed {meal.slot} to a verified PG-mate at the same drop point. Your credit stays used, the mess is paid exactly as before, and nothing is refunded or charged. Their OTP replaces yours.
          </p>
          <div className="space-y-2">
            {rows.map(({ st, ok, reason, isSub }) => (
              <button key={st.id} disabled={!ok} onClick={() => setPicked(st.id)} className={`flex w-full items-center gap-3 rounded-2xl border p-3 text-left ${picked === st.id ? "border-swiggy bg-swiggy-50" : "border-line bg-white"} ${!ok ? "opacity-55" : ""}`}>
                <UserCheck size={18} className="text-ink-3" />
                <div className="flex-1">
                  <div className="text-sm font-bold">{st.name}</div>
                  <div className="text-xs text-ink-3">{ok ? `${st.dietType.replace("_", " ")} · ${isSub ? "MealPass member" : "not on MealPass yet"}` : reason}</div>
                </div>
                {!isSub && ok && <Chip tone="brand">Free trial meal</Chip>}
              </button>
            ))}
          </div>
          {hasAllergen && (
            <label className="flex items-start gap-2 rounded-xl bg-wash p-3 text-xs text-ink-2">
              <input type="checkbox" checked={ack} onChange={(e) => setAck(e.target.checked)} className="mt-0.5 accent-[var(--color-swiggy)]" />
              <span>
                The recipient has read the ingredients and allergen details for <b>{variant.name}</b>: contains {variant.allergensContains.join(", ") || "none declared"}; may contain {variant.allergensMay.join(", ") || "none declared"}. Disclosure only, not an allergen-free guarantee.
              </span>
            </label>
          )}
        </div>
      )}
    </Sheet>
  );
}
