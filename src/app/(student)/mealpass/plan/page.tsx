"use client";

import clsx from "clsx";
import { Check, Info } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Button, Chip, FoodImage, Toggle, inr, toast } from "@/components/ui";
import { Lnk, PageHeader, VariantDiet, useGo, useStudent } from "@/components/student/common";
import { useCart } from "@/store/cart";
import { useApp } from "@/store/app";
import {
  DOW_SHORT,
  MODE_LABEL,
  SLOT_LABEL,
  addonTraits,
  checkCompatibility,
  joinWaitlist,
  offerCommitted,
  offerThreshold,
  providerLadder,
  variantTraits,
  type Mode,
  type Slot,
} from "@/domain";

const PATTERNS: { label: string; days: number[] }[] = [
  { label: "Mon to Fri", days: [1, 2, 3, 4, 5] },
  { label: "Mon to Sat", days: [1, 2, 3, 4, 5, 6] },
  { label: "Every day", days: [0, 1, 2, 3, 4, 5, 6] },
];

function PlanBuilder() {
  const sp = useSearchParams();
  const { s, student } = useStudent();
  const go = useGo();
  const run = useApp((x) => x.run);
  const add = useCart((c) => c.add);
  const providerId = sp.get("provider") ?? "";
  const p = s.providers[providerId];
  const initialSlot = (sp.get("slot") as Slot) || p?.slots[0];
  const [slot, setSlot] = useState<Slot>(initialSlot);
  const [size, setSize] = useState<number>(Number(sp.get("size")) || 26);
  const [mode, setMode] = useState<Mode | null>(null);
  const [pattern, setPattern] = useState<number[]>([1, 2, 3, 4, 5, 6]);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [addons, setAddons] = useState<string[]>([]);
  const [source, setSource] = useState<"swiggy_acquired" | "provider_brought">("swiggy_acquired");

  const ladder = useMemo(() => (p ? providerLadder(s, p.id, slot) : []), [s, p, slot]);
  const tier = ladder.find((t) => t.size === size) ?? ladder[0];
  const variants = useMemo(() => Object.values(s.variants).filter((v) => p && v.providerId === p.id && v.slot === slot && v.available), [s, p, slot]);
  const compatible = variants.filter((v) => checkCompatibility(student, variantTraits(v), p).ok);
  const chosenVariant = variantId && compatible.find((v) => v.id === variantId) ? variantId : compatible.find((v) => v.isStandard)?.id ?? compatible[0]?.id ?? null;
  const offer = p ? Object.values(s.offers).find((o) => o.providerId === p.id && o.slot === slot && o.clusterId === student.clusterId) : undefined;
  const existing = Object.values(s.passes).find((x) => x.studentId === student.id && x.slot === slot && x.status === "active");

  if (!p || !tier) return <PageHeader title="Choose a plan" sub="Mess not found" />;

  const modes: { mode: Mode; ok: boolean; note: string; fee: number }[] = [
    { mode: "dine_in", ok: p.dineIn, note: p.dineIn ? "Eat at the mess. No extra charge." : "This mess has no dine-in.", fee: 0 },
    { mode: "pickup", ok: p.pickup, note: p.pickup ? "Collect from the kitchen. No extra charge." : "No pickup counter.", fee: 0 },
    { mode: "provider_delivery", ok: p.ownDelivery, note: p.ownDelivery ? `Delivered by the mess's own staff. ${inr(p.providerDeliveryFee)} per delivered meal.` : "This mess has no delivery staff.", fee: p.providerDeliveryFee },
    {
      mode: "swiggy_delivery",
      ok: !!offer && offer.status === "live",
      note: !offer ? "Not offered at your drop point." : offer.status === "live" ? `Scheduled community delivery to your PG. ${inr(s.config.deliveryFee)} per delivered meal, locked while your pass is valid.` : offer.status === "waitlist" ? `Waitlist ${offerCommitted(s, offer.id)}/${offerThreshold(s, offer.id)}. Delivery opens when enough students commit.` : "Paused for new plans while demand is low. Existing students are unaffected.",
      fee: s.config.deliveryFee,
    },
  ];
  const selectedMode = mode ?? modes.find((m) => m.ok && m.mode !== "swiggy_delivery")?.mode ?? "pickup";
  const modeOk = modes.find((m) => m.mode === selectedMode)?.ok ?? false;
  const attestedAddons = Object.values(s.addonCatalog).filter((a) => a.providerId === p.id);

  const toggleDay = (d: number) => setPattern((x) => (x.includes(d) ? x.filter((y) => y !== d) : [...x, d].sort()));

  const addToCart = () => {
    if (!chosenVariant) return toast("No meal here matches your dietary profile.", "bad");
    if (pattern.length === 0) return toast("Pick at least one day a week.", "bad");
    add({ providerId: p.id, slot, size, defaultMode: selectedMode, weeklyPattern: pattern, variantId: chosenVariant, recurringAddonIds: addons, source });
    go("/mealpass/checkout");
  };

  return (
    <div className="pb-32">
      <PageHeader title={p.name} sub="Build your pass" />
      <div className="space-y-5 px-4 pt-4">
        {existing && existing.providerId !== p.id && (
          <div className="rounded-2xl bg-amber-50 p-3 text-xs font-semibold text-amber-900">You already hold a {slot} pass with {s.providers[existing.providerId].name}. One pass per meal slot. Pick another slot, or finish that pass first.</div>
        )}
        {existing && existing.providerId === p.id && <div className="rounded-2xl bg-indigo-50 p-3 text-xs font-semibold text-indigo-800">You already have a {slot} pass here. This will be added as a top-up and the two lots merge. Credits are used oldest first.</div>}

        {p.slots.length > 1 && (
          <section>
            <h3 className="mb-2 text-sm font-extrabold">Meal</h3>
            <div className="flex gap-2">
              {p.slots.map((sl) => (
                <button key={sl} onClick={() => setSlot(sl)} className={clsx("rounded-full border px-4 py-2 text-sm font-bold", slot === sl ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>
                  {SLOT_LABEL[sl]}
                </button>
              ))}
            </div>
          </section>
        )}

        <section>
          <h3 className="mb-2 text-sm font-extrabold">How many meals?</h3>
          <div className="grid grid-cols-2 gap-2">
            {ladder.map((t) => (
              <button key={t.size} onClick={() => setSize(t.size)} aria-pressed={size === t.size} data-testid={`plan-${t.size}`} className={clsx("rounded-2xl border p-3 text-left", size === t.size ? "border-swiggy bg-swiggy-50 shadow-card" : "border-line bg-white")}>
                <div className="flex items-center justify-between">
                  <span className="text-base font-extrabold">{t.size} meals</span>
                  {size === t.size && <Check size={16} className="text-swiggy" />}
                </div>
                <div className="text-lg font-extrabold">{inr(t.unitPrice)}<span className="text-xs font-semibold text-ink-3">/meal</span></div>
                <div className="text-[11px] text-ink-3">{inr(t.size * t.unitPrice)} · {t.validityDays} days</div>
                <div className="text-[11px] font-semibold text-emerald-700">{t.validityDays - t.size} spare days to skip</div>
              </button>
            ))}
          </div>
          <div className="mt-2 flex gap-2 rounded-xl bg-wash p-2.5 text-[11px] leading-relaxed text-ink-2">
            <Info size={14} className="mt-0.5 shrink-0 text-swiggy" />
            <span>
              <b>Buy {size}, use fewer?</b> Skip freely before each cutoff. If you finish with unused meals, you are charged for the meals you ate at the rate of the smaller plan that fits, and the rest is refunded. Nothing is lost to a flat fee.
            </span>
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-extrabold">Which days?</h3>
          <div className="mb-2 flex gap-2">
            {PATTERNS.map((pt) => (
              <button key={pt.label} onClick={() => setPattern(pt.days)} className={clsx("rounded-full border px-3 py-1.5 text-xs font-bold", JSON.stringify(pt.days) === JSON.stringify(pattern) ? "border-ink bg-ink text-white" : "border-line bg-white")}>
                {pt.label}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5">
            {DOW_SHORT.map((d, i) => (
              <button key={d} onClick={() => toggleDay(i)} aria-pressed={pattern.includes(i)} className={clsx("flex-1 rounded-xl py-2 text-[11px] font-bold", pattern.includes(i) ? "bg-swiggy text-white" : "bg-white text-ink-3 shadow-card")}>
                {d}
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-3">This sets your default week. You can change any day later, before its cutoff.</p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-extrabold">How will you eat?</h3>
          <div className="space-y-2">
            {modes.map((m) => (
              <button
                key={m.mode}
                disabled={!m.ok && m.mode !== "swiggy_delivery"}
                onClick={() => m.ok && setMode(m.mode)}
                className={clsx("flex w-full items-start justify-between gap-3 rounded-2xl border p-3 text-left", selectedMode === m.mode && m.ok ? "border-swiggy bg-swiggy-50" : "border-line bg-white", !m.ok && "opacity-70")}
                data-testid={`mode-${m.mode}`}
              >
                <div>
                  <div className="text-sm font-extrabold">{MODE_LABEL[m.mode]}</div>
                  <div className="text-xs text-ink-3">{m.note}</div>
                  {m.mode === "swiggy_delivery" && offer?.status === "waitlist" && (
                    <span
                      role="button"
                      tabIndex={0}
                      onClick={(e) => {
                        e.stopPropagation();
                        const r = run((st) => joinWaitlist(st, { offerId: offer.id, key: `wl:${offer.id}:${crypto.randomUUID()}` }));
                        toast(r.ok ? "You are on the waitlist. No payment taken." : r.error.message, r.ok ? "good" : "bad");
                      }}
                      className="mt-1.5 inline-block rounded-lg bg-ink px-2.5 py-1 text-[11px] font-bold text-white"
                    >
                      Join waitlist (free)
                    </span>
                  )}
                </div>
                <div className="shrink-0 text-right text-xs font-bold">{m.ok ? (m.fee === 0 ? <Chip tone="good">Included</Chip> : <Chip tone="brand">+{inr(m.fee)}/meal</Chip>) : <Chip>Unavailable</Chip>}</div>
              </button>
            ))}
          </div>
          <p className="mt-1.5 text-[11px] text-ink-3">You can switch any single meal to a cheaper way for free before its cutoff. Delivery fees are fixed for your whole pass.</p>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-extrabold">Default meal</h3>
          <div className="space-y-2">
            {variants.map((v) => {
              const c = checkCompatibility(student, variantTraits(v), p);
              return (
                <button key={v.id} disabled={!c.ok} onClick={() => setVariantId(v.id)} className={clsx("flex w-full items-center gap-3 rounded-2xl border p-2.5 text-left", chosenVariant === v.id ? "border-swiggy bg-swiggy-50" : "border-line bg-white", !c.ok && "opacity-50")}>
                  <FoodImage src={v.image} alt={v.name} className="h-14 w-14 rounded-xl" />
                  <div className="min-w-0 flex-1">
                    <VariantDiet v={v} />
                    <div className="text-sm font-extrabold">{v.name}</div>
                    <div className="line-clamp-1 text-xs text-ink-3">{c.ok ? v.description : `Not for your profile: ${c.reasons[0]}`}</div>
                  </div>
                  {v.premium > 0 && <Chip tone="brand">+{inr(v.premium)}</Chip>}
                </button>
              );
            })}
          </div>
        </section>

        <section>
          <h3 className="mb-2 text-sm font-extrabold">Health+ every meal <span className="text-xs font-semibold text-ink-3">(optional)</span></h3>
          <div className="space-y-2">
            {attestedAddons.map((a) => {
              const c = checkCompatibility(student, addonTraits(a), p);
              const blocked = !c.ok || (a.tempSensitive && !p.tempAttestation);
              return (
                <div key={a.id} className={clsx("flex items-center gap-3 rounded-2xl bg-white p-2.5 shadow-card", blocked && "opacity-60")}>
                  <FoodImage src={a.image} alt={a.name} className="h-11 w-11 rounded-xl" fallbackEmoji="🥛" />
                  <div className="min-w-0 flex-1">
                    <div className="text-sm font-bold">{a.name} <span className="text-ink-3">{inr(a.price)}</span></div>
                    <div className="text-[11px] text-ink-3">{blocked ? (c.ok ? "Needs cold-handling attestation" : `Not for your profile: ${c.reasons[0]}`) : a.detail}</div>
                  </div>
                  <Toggle on={addons.includes(a.id)} disabled={blocked} label={a.name} onChange={(v) => setAddons((x) => (v ? [...x, a.id] : x.filter((y) => y !== a.id)))} />
                </div>
              );
            })}
          </div>
        </section>

        <section>
          <label className="flex items-start gap-2 rounded-2xl bg-white p-3 text-xs shadow-card">
            <input type="checkbox" checked={source === "provider_brought"} onChange={(e) => setSource(e.target.checked ? "provider_brought" : "swiggy_acquired")} className="mt-0.5 h-4 w-4 accent-[var(--color-swiggy)]" />
            <span>
              <b>I already eat here (joined through the mess&rsquo;s invite).</b> The mess pays a lower technology fee on its own customers. Demo toggle for the attribution rule.
            </span>
          </label>
        </section>
      </div>

      <div className="absolute inset-x-0 bottom-[68px] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
        <div className="mb-2 flex items-baseline justify-between text-sm">
          <span className="font-bold">{tier.size} {SLOT_LABEL[slot].toLowerCase()}s · {tier.validityDays} days</span>
          <span className="tabular text-lg font-extrabold">{inr(tier.size * tier.unitPrice)}</span>
        </div>
        <Button className="w-full" size="lg" disabled={!chosenVariant || !modeOk} onClick={addToCart} data-testid="add-to-checkout">
          Add to checkout
        </Button>
        <Lnk href="/mealpass/checkout" className="mt-1 block text-center text-xs font-bold text-swiggy">
          View checkout
        </Lnk>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <PlanBuilder />
    </Suspense>
  );
}
