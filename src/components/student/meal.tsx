"use client";

import clsx from "clsx";
import { motion } from "framer-motion";
import { Bell, CalendarClock, Gift, Leaf, Pencil, Share2, Undo2, Utensils } from "lucide-react";
import { useMemo, useState } from "react";
import { useApp } from "@/store/app";
import { Button, Chip, DietMark, FoodImage, Sheet, Toggle, toast, inr, inr2, Delta } from "@/components/ui";
import { VariantDiet, dietKind, useGo } from "./common";
import {
  MODE_LABEL,
  SLOT_LABEL,
  addDays,
  addonTraits,
  attachAddon,
  changeMealMode,
  changeMealVariant,
  checkCompatibility,
  compatibleAlternatives,
  detachAddon,
  dow,
  effectSnapshot,
  mealView,
  menuDay,
  passCredits,
  prettyDate,
  prettyTime,
  quoteMode,
  relativeDay,
  rescheduleMeal,
  restoreSkippedMeal,
  shareEligibility,
  skipMeal,
  today,
  variantTraits,
  windowFor,
  addonsForMeal,
  MODES,
  type AppState,
  type EffectContext,
  type Meal,
  type MealView,
  type Mode,
} from "@/domain";

export function mealCtx(s: AppState, meal: Meal): EffectContext {
  const first = addonsForMeal(s, meal.id).find((a) => a.status !== "cancelled" || a.cancelledBy === "skip");
  return { passId: meal.passId, providerId: meal.providerId, date: meal.date, slot: meal.slot, variantId: meal.variantId, addonId: first?.addonId };
}

export const TONE_STYLE: Record<MealView["tone"], string> = {
  plan: "bg-slate-100 text-slate-700",
  forecast: "bg-indigo-50 text-indigo-700",
  locked: "bg-swiggy-50 text-swiggy-700",
  live: "bg-amber-50 text-amber-800",
  done: "bg-emerald-50 text-emerald-800",
  off: "bg-slate-100 text-slate-500",
};

export function StatusPill({ v }: { v: MealView }) {
  return <span className={clsx("rounded-full px-2 py-0.5 text-[11px] font-bold", TONE_STYLE[v.tone])}>{v.statusLabel}</span>;
}

export function MealCard({ view, onSkip, onEdit, onShare, onUndo, compact }: { view: MealView; onSkip?: () => void; onEdit?: () => void; onShare?: () => void; onUndo?: () => void; compact?: boolean }) {
  const { meal, variant, provider } = view;
  const s = useApp((x) => x.state);
  const dishText = view.dish;
  const skipped = meal.status === "skipped";
  const mode = MODE_LABEL[meal.mode];
  const canShare = shareEligibility(s, meal).eligible;
  return (
    <motion.div layout className={clsx("overflow-hidden rounded-2xl bg-white shadow-card", skipped && "opacity-80")} data-testid={`meal-${meal.slot}`}>
      <div className="flex gap-3 p-3">
        <FoodImage src={variant.image} alt={variant.name} className={clsx("h-[72px] w-[72px] shrink-0 rounded-xl", skipped && "grayscale")} />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-ink-3">
            {SLOT_LABEL[meal.slot]} <span aria-hidden>·</span> {provider.name}
          </div>
          <div className="mt-0.5 flex items-center gap-1.5">
            <DietMark kind={dietKind(variant)} />
            <span className={clsx("truncate text-[15px] font-extrabold text-ink", skipped && "line-through decoration-1")}>{variant.name}</span>
          </div>
          {!compact && <p className="mt-0.5 line-clamp-1 text-xs text-ink-2">{dishText}</p>}
          <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
            <StatusPill v={view} />
            <Chip icon={<Utensils size={10} />}>{mode}</Chip>
            {meal.premiumPaid > 0 || variant.premium > 0 ? <Chip tone="brand">+{inr(variant.premium)} upgrade</Chip> : null}
            {meal.sharedTo && <Chip tone="info">Shared</Chip>}
          </div>
          {view.addons.length > 0 && (
            <div className="mt-1.5 flex flex-wrap gap-1.5">
              {view.addons.map((a) => (
                <span
                  key={a.inst.id}
                  className={clsx(
                    "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-semibold",
                    a.inst.status === "cancelled" ? "border-line bg-wash text-ink-3 line-through" : "border-emerald-200 bg-emerald-50 text-emerald-800",
                  )}
                  data-testid={`addon-${a.inst.id}`}
                >
                  <Leaf size={10} /> {a.name}
                  {a.inst.status === "cancelled" && <span className="no-underline">· cancelled</span>}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="flex items-center gap-2 border-t border-line px-3 py-2">
        {view.canSkip ? (
          <>
            <span className="flex flex-1 items-center gap-1 text-[11px] font-semibold text-ink-3">
              <CalendarClock size={12} /> Cutoff {prettyTime(meal.cutoffAt)} · {view.cutoffIn}
            </span>
            <Button size="sm" variant="secondary" onClick={onEdit}>
              <Pencil size={12} /> Edit
            </Button>
            <Button size="sm" variant="dark" onClick={onSkip} data-testid={`skip-${meal.slot}`}>
              Skip
            </Button>
          </>
        ) : skipped ? (
          <>
            <span className="flex-1 text-[11px] font-semibold text-emerald-700">Skipped. Your credit is safe.</span>
            {meal.skippedBy === "student" && meal.cutoffAt > s.clock && (
              <Button size="sm" variant="secondary" onClick={onUndo}>
                <Undo2 size={12} /> Undo
              </Button>
            )}
          </>
        ) : (
          <>
            <span className="flex-1 text-[11px] font-semibold text-ink-3">
              {meal.status === "redeemed" ? `Redeemed${meal.redemption ? ` (${meal.redemption.type.replace("_", " ").toLowerCase()})` : ""}` : "Confirmed. The kitchen is committed to this meal."}
            </span>
            {canShare && onShare && (
              <Button size="sm" variant="secondary" onClick={onShare}>
                <Share2 size={12} /> Share
              </Button>
            )}
          </>
        )}
      </div>
    </motion.div>
  );
}

// ---------------------------------------------------------------------------
// Skip sheet with live effect preview
// ---------------------------------------------------------------------------

export function SkipSheet({ mealId, onClose }: { mealId: string | null; onClose: () => void }) {
  const run = useApp((x) => x.run);
  const s = useApp((x) => x.state);
  const go = useGo();
  const meal = mealId ? s.meals[mealId] : undefined;
  const preview = useMemo(() => {
    if (!meal) return null;
    const ctx = mealCtx(s, meal);
    const out = skipMeal(s, { mealId: meal.id });
    if (!out.result.ok) return { ok: false as const, error: out.result.error };
    return { ok: true as const, before: effectSnapshot(s, ctx), after: effectSnapshot(out.state, ctx), ctx };
  }, [s, meal]);

  const doSkip = () => {
    if (!meal) return;
    const label = `Skipped ${prettyDate(meal.date)} ${meal.slot}`;
    const res = run((st) => skipMeal(st, { mealId: meal.id, key: `skip:${meal.id}:${crypto.randomUUID()}` }), { label, effect: mealCtx(s, meal) });
    onClose();
    if (res.ok) {
      toast("Skipped. Your meal credit is safe.", "good", {
        label: "Undo",
        run: () => run((st) => restoreSkippedMeal(st, { mealId: meal.id, key: `unskip:${meal.id}:${crypto.randomUUID()}` })),
      });
    } else toast(res.error.message, "bad");
  };

  const kitchen = meal ? s.providers[meal.providerId].name : "";
  return (
    <Sheet
      open={!!meal}
      onClose={onClose}
      title={meal ? `Skip ${relativeDay(meal.date, today(s)).toLowerCase()}'s ${meal.slot}?` : "Skip"}
      footer={
        preview?.ok ? (
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={onClose}>
              Keep it
            </Button>
            <Button className="flex-1" onClick={doSkip} data-testid="confirm-skip">
              Skip this meal
            </Button>
          </div>
        ) : (
          <Button variant="secondary" className="w-full" onClick={onClose}>
            Close
          </Button>
        )
      }
    >
      {meal && preview?.ok && (
        <div className="space-y-3 pt-1">
          <p className="text-sm text-ink-2">
            You can skip until {prettyTime(meal.cutoffAt)} without losing the meal. Here is what changes right away.
          </p>
          <div className="space-y-2 rounded-2xl bg-wash p-3 text-sm">
            <Row label="Your available credits">
              <Delta before={preview.before.studentAvailable} after={preview.after.studentAvailable} />
            </Row>
            <Row label="Planned meals">
              <Delta before={preview.before.studentPlanned} after={preview.after.studentPlanned} />
            </Row>
            <Row label={`${kitchen}: planned for the day`}>
              <Delta before={preview.before.kitchenPlanned} after={preview.after.kitchenPlanned} />
            </Row>
            {preview.ctx.addonId && (
              <Row label={`${s.addonCatalog[preview.ctx.addonId]?.name} add-on prep`}>
                <Delta before={preview.before.kitchenAddonQty} after={preview.after.kitchenAddonQty} />
              </Row>
            )}
            {preview.before.batchProjected > 0 && (
              <Row label="Community delivery batch">
                <Delta before={preview.before.batchProjected} after={preview.after.batchProjected} unit=" meals" />
              </Row>
            )}
          </div>
          <p className="text-xs text-ink-3">
            Your add-ons for this meal are cancelled automatically. You pay nothing for a skipped meal, and no delivery fee is charged. Locked production at the kitchen is unchanged because this meal has not reached its cutoff yet.
          </p>
        </div>
      )}
      {meal && preview && !preview.ok && (
        <div className="space-y-3 pt-1">
          <p className="text-sm text-ink-2">{preview.error.message}</p>
          {preview.error.details?.shareEligible ? (
            <Button
              variant="secondary"
              onClick={() => {
                onClose();
                go(`/mealpass/share?meal=${meal.id}`);
              }}
            >
              <Share2 size={14} /> Share this meal with a PG-mate
            </Button>
          ) : (
            <p className="text-xs text-ink-3">{String(preview.error.details?.shareReason ?? "")}</p>
          )}
        </div>
      )}
    </Sheet>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-ink-2">{label}</span>
      {children}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Edit sheet: meal, mode, Health+ add-ons, reschedule
// ---------------------------------------------------------------------------

export function EditSheet({ mealId, onClose }: { mealId: string | null; onClose: () => void }) {
  const run = useApp((x) => x.run);
  const s = useApp((x) => x.state);
  const go = useGo();
  const [tab, setTab] = useState<"meal" | "mode" | "addons" | "move">("meal");
  const meal = mealId ? s.meals[mealId] : undefined;
  if (!meal) return <Sheet open={false} onClose={onClose} title="Edit" children={null} />;
  const student = s.students[meal.studentId];
  const provider = s.providers[meal.providerId];
  const pass = s.passes[meal.passId];
  const day = menuDay(s, meal.providerId, meal.slot, meal.date);
  const variants = (day?.variantIds ?? []).map((id) => s.variants[id]).filter(Boolean);
  const addons = Object.values(s.addonCatalog).filter((a) => a.providerId === meal.providerId);
  const attached = addonsForMeal(s, meal.id).filter((a) => a.status !== "cancelled");
  const open = meal.status === "planned" || meal.status === "forecast";

  const move = (fn: Parameters<typeof run>[0], ok: string) => {
    const r = run(fn);
    if (r.ok) toast(ok, "good");
    else toast(r.error.message, "bad");
  };

  const dates: string[] = [];
  for (let i = 1; i <= 10; i++) {
    const d = addDays(today(s), i);
    if (d >= pass.startDate && d <= pass.endDate && d !== meal.date && pass.weeklyPattern.includes(dow(d))) dates.push(d);
  }

  return (
    <Sheet open={!!meal} onClose={onClose} title={`${SLOT_LABEL[meal.slot]} · ${relativeDay(meal.date, today(s))}`}>
      <div className="no-scrollbar -mx-1 mb-3 flex gap-1.5 overflow-x-auto px-1">
        {(["meal", "mode", "addons", "move"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={clsx("shrink-0 rounded-full px-3 py-1.5 text-xs font-bold", tab === t ? "bg-ink text-white" : "bg-wash text-ink-2")}>
            {{ meal: "Meal", mode: "How I eat", addons: "Health+", move: "Move day" }[t]}
          </button>
        ))}
      </div>
      {!open && <p className="rounded-xl bg-amber-50 p-3 text-sm text-amber-800">The cutoff has passed, so this meal is confirmed and can no longer be edited.</p>}

      {open && tab === "meal" && (
        <div className="space-y-2">
          <p className="text-xs text-ink-3">Only meals that match your dietary profile can be selected. Meals are never swapped for you without your consent.</p>
          {variants.map((v) => {
            const c = checkCompatibility(student, variantTraits(v), provider);
            const selected = meal.variantId === v.id;
            return (
              <button
                key={v.id}
                disabled={!c.ok || !v.available}
                onClick={() => move((st) => changeMealVariant(st, { mealId: meal.id, variantId: v.id, key: `var:${meal.id}:${v.id}:${crypto.randomUUID()}` }), `Changed to ${v.name}`)}
                className={clsx("flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left", selected ? "border-swiggy bg-swiggy-50" : "border-line bg-white", (!c.ok || !v.available) && "opacity-50")}
              >
                <FoodImage src={v.image} alt={v.name} className="h-14 w-14 shrink-0 rounded-xl" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <VariantDiet v={v} />
                    <span className="truncate text-sm font-bold">{v.name}</span>
                  </div>
                  <p className="line-clamp-1 text-xs text-ink-2">{v.description}</p>
                  {!c.ok && <p className="text-[11px] font-semibold text-bad">Not for your profile: {c.reasons[0]}</p>}
                  {c.ok && v.allergensContains.length > 0 && <p className="text-[11px] text-ink-3">Contains: {v.allergensContains.join(", ")}</p>}
                </div>
                {v.premium > 0 && <Chip tone="brand">+{inr(v.premium)}</Chip>}
              </button>
            );
          })}
        </div>
      )}

      {open && tab === "mode" && (
        <div className="space-y-2">
          <p className="text-xs text-ink-3">Switching to a cheaper way of eating is free until the cutoff. Switching to delivery needs delivery to be available at your drop point.</p>
          {MODES.map((m) => {
            const q = quoteMode(s, meal, m);
            const selected = meal.mode === m;
            return (
              <button
                key={m}
                disabled={!q.allowed || selected}
                onClick={() => move((st) => changeMealMode(st, { mealId: meal.id, mode: m as Mode, key: `mode:${meal.id}:${m}:${crypto.randomUUID()}` }), `Now: ${MODE_LABEL[m]}`)}
                className={clsx("flex w-full items-center justify-between rounded-2xl border p-3 text-left", selected ? "border-swiggy bg-swiggy-50" : "border-line bg-white", !q.allowed && "opacity-50")}
              >
                <div>
                  <div className="text-sm font-bold">{MODE_LABEL[m]}</div>
                  <div className="text-xs text-ink-3">{q.allowed ? (q.fee === 0 ? "No extra charge" : `${inr2(q.fee)} per delivered meal, price-locked`) : q.reason}</div>
                </div>
                {selected ? <Chip tone="brand">Selected</Chip> : q.allowed && q.fee > 0 && modeIsUpgrade(meal.mode, m) ? <Chip tone="warn">Paid</Chip> : q.allowed ? <Chip tone="good">Free</Chip> : null}
              </button>
            );
          })}
        </div>
      )}

      {open && tab === "addons" && (
        <div className="space-y-2">
          <p className="text-xs text-ink-3">Add-ons travel with this meal. If you skip or move the meal, they are cancelled automatically.</p>
          {addons.map((a) => {
            const inst = attached.find((x) => x.addonId === a.id);
            const c = checkCompatibility(student, addonTraits(a), provider);
            const blocked = !c.ok || (a.tempSensitive && !provider.tempAttestation) || !a.available;
            return (
              <div key={a.id} className={clsx("flex items-center gap-3 rounded-2xl border border-line bg-white p-2.5", blocked && "opacity-60")}>
                <FoodImage src={a.image} alt={a.name} className="h-12 w-12 shrink-0 rounded-xl" fallbackEmoji="🥛" />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 text-sm font-bold">
                    <DietMark kind={a.containsEgg ? "egg" : "veg"} /> {a.name} <span className="font-semibold text-ink-3">{inr(a.price)}</span>
                  </div>
                  <p className="text-xs text-ink-3">
                    {a.detail}
                    {a.tempSensitive ? " · cold-chain item" : ""}
                  </p>
                  {!c.ok && <p className="text-[11px] font-semibold text-bad">Not for your profile: {c.reasons[0]}</p>}
                  {c.ok && a.tempSensitive && !provider.tempAttestation && <p className="text-[11px] font-semibold text-warn">This mess has not attested to cold handling.</p>}
                </div>
                <Toggle
                  on={!!inst}
                  label={`${a.name} add-on`}
                  disabled={blocked}
                  onChange={(v) =>
                    v
                      ? move((st) => attachAddon(st, { mealId: meal.id, addonId: a.id, key: `ad:${meal.id}:${a.id}:${crypto.randomUUID()}` }), `${a.name} added`)
                      : move((st) => detachAddon(st, { addonInstanceId: inst!.id, key: `rm:${inst!.id}:${crypto.randomUUID()}` }), `${a.name} removed`)
                  }
                />
              </div>
            );
          })}
          <Button variant="ghost" size="sm" onClick={() => go("/mealpass/healthplus")}>
            <Leaf size={13} /> Set recurring Health+ add-ons
          </Button>
        </div>
      )}

      {open && tab === "move" && (
        <div className="space-y-2">
          <p className="text-xs text-ink-3">Move this meal to another day in your validity period. Both days must be before their cutoffs.</p>
          <div className="grid grid-cols-2 gap-2">
            {dates.map((d) => (
              <button
                key={d}
                onClick={() => move((st) => rescheduleMeal(st, { mealId: meal.id, toDate: d, key: `mv:${meal.id}:${d}:${crypto.randomUUID()}` }), `Moved to ${prettyDate(d)}`)}
                className="rounded-2xl border border-line bg-white p-3 text-left text-sm font-bold hover:border-swiggy"
              >
                {relativeDay(d, today(s))}
                <div className="text-xs font-medium text-ink-3">{prettyDate(d)}</div>
              </button>
            ))}
            {dates.length === 0 && <p className="col-span-2 text-sm text-ink-3">No free days in the next 10 days.</p>}
          </div>
          {meal.slot !== "breakfast" && (
            <Button variant="secondary" className="w-full" onClick={() => go(`/mealpass/guest?meal=${meal.id}`)}>
              <Gift size={14} /> Eat somewhere else today? Buy a guest meal
            </Button>
          )}
        </div>
      )}
      <p className="mt-4 flex items-center gap-1.5 text-[11px] text-ink-3">
        <Bell size={11} /> {provider.name} sees every change before the {prettyTime(meal.cutoffAt)} cutoff. Window: {prettyTime(windowFor(s.config, meal.date, meal.slot).dispatch)} dispatch.
      </p>
    </Sheet>
  );
}

function modeIsUpgrade(from: Mode, to: Mode) {
  const rank = { dine_in: 0, pickup: 0, provider_delivery: 1, swiggy_delivery: 2, doorstep: 3 } as const;
  return rank[to] > rank[from];
}

export function useMealSheets() {
  const [skipId, setSkipId] = useState<string | null>(null);
  const [editId, setEditId] = useState<string | null>(null);
  return { skipId, setSkipId, editId, setEditId };
}

export { mealView, passCredits, compatibleAlternatives };
