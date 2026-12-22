"use client";

import clsx from "clsx";
import { AlertTriangle, ChevronDown, ShieldCheck, Star } from "lucide-react";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Button, Chip, FoodImage, inr } from "@/components/ui";
import { Lnk, PageHeader, VariantDiet, useStudent } from "@/components/student/common";
import {
  ALLERGEN_DISCLAIMER,
  DOW_SHORT,
  SLOT_LABEL,
  addDays,
  checkCompatibility,
  dow,
  prettyDayMonth,
  providerLadder,
  today,
  variantTraits,
  type Slot,
} from "@/domain";

export default function ProviderProfile() {
  const { id } = useParams<{ id: string }>();
  const { s, student } = useStudent();
  const p = s.providers[id];
  const [tab, setTab] = useState<"menu" | "plans" | "info">("menu");
  const [slot, setSlot] = useState<Slot>(p?.slots.includes("lunch") ? "lunch" : p?.slots[0] ?? "lunch");
  const [dayOff, setDayOff] = useState(1);
  const [open, setOpen] = useState<string | null>(null);
  if (!p) return <PageHeader title="Mess not found" />;
  const date = addDays(today(s), dayOff);
  const day = s.menu[p.id]?.[slot]?.[dow(date)];
  const variants = (day?.variantIds ?? []).map((v) => s.variants[v]).filter(Boolean);
  const ladder = providerLadder(s, p.id, slot);

  return (
    <div className="pb-28">
      <div className="relative">
        <FoodImage src={p.image} alt={p.name} className="h-52 w-full" />
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 via-black/10 to-transparent" />
        <div className="absolute inset-x-0 top-0">
          <PageHeader title="" back />
        </div>
        <div className="absolute inset-x-4 bottom-3 text-white">
          <div className="flex items-center gap-2">
            <Chip tone={p.kitchenType === "pure_veg" ? "good" : "warn"}>{p.kitchenType === "pure_veg" ? "Veg-only kitchen" : "Mixed kitchen"}</Chip>
            <span className="inline-flex items-center gap-0.5 rounded-lg bg-emerald-700 px-1.5 py-0.5 text-xs font-extrabold">{p.rating} <Star size={10} fill="white" /></span>
          </div>
          <h1 className="mt-1 text-2xl font-extrabold leading-tight">{p.name}</h1>
          <p className="text-xs text-white/85">{p.tagline}</p>
        </div>
      </div>

      <div className="bg-white px-4 py-3">
        <div className="flex flex-wrap gap-1.5">
          {p.features.map((f) => (
            <Chip key={f}>{f}</Chip>
          ))}
        </div>
        <div className={clsx("mt-3 flex gap-2 rounded-xl p-2.5 text-xs", p.kitchenType === "pure_veg" ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900")}>
          {p.kitchenType === "pure_veg" ? <ShieldCheck size={16} className="shrink-0" /> : <AlertTriangle size={16} className="shrink-0" />}
          <span>{p.kitchenNote}</span>
        </div>
      </div>

      <div className="sticky top-[57px] z-20 flex gap-1 bg-white px-4 pb-2 shadow-[0_1px_0_var(--color-line)]">
        {(["menu", "plans", "info"] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)} className={clsx("flex-1 rounded-full py-2 text-sm font-extrabold", tab === t ? "bg-ink text-white" : "text-ink-3")}>
            {{ menu: "Weekly menu", plans: "Plans", info: "Kitchen info" }[t]}
          </button>
        ))}
      </div>

      {tab === "menu" && (
        <div className="px-4 pt-3">
          {p.slots.length > 1 && (
            <div className="mb-3 flex gap-2">
              {p.slots.map((sl) => (
                <button key={sl} onClick={() => setSlot(sl)} className={clsx("rounded-full border px-3.5 py-1.5 text-xs font-bold", slot === sl ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>
                  {SLOT_LABEL[sl]}
                </button>
              ))}
            </div>
          )}
          <div className="no-scrollbar mb-3 flex gap-2 overflow-x-auto">
            {Array.from({ length: 7 }, (_, i) => i + 1).map((o) => {
              const d = addDays(today(s), o);
              return (
                <button key={o} onClick={() => setDayOff(o)} className={clsx("min-w-[52px] rounded-2xl px-2 py-2 text-center", dayOff === o ? "bg-swiggy text-white" : "bg-white text-ink-2 shadow-card")}>
                  <div className="text-[10px] font-bold uppercase">{DOW_SHORT[dow(d)]}</div>
                  <div className="text-base font-extrabold leading-tight">{d.slice(8)}</div>
                </button>
              );
            })}
          </div>
          <div className="rounded-2xl bg-white p-3 shadow-card">
            <div className="text-[11px] font-bold uppercase text-ink-3">{SLOT_LABEL[slot]} · {prettyDayMonth(date)}</div>
            <div className="text-[15px] font-extrabold">{day?.dish ?? "Menu not published yet"}</div>
            {!day && <p className="mt-1 text-xs text-ink-3">The mess publishes a rolling 7-day menu. If a menu is late, last week&rsquo;s template is used and you can skip free.</p>}
          </div>
          <div className="mt-3 space-y-3">
            {variants.map((v) => {
              const c = checkCompatibility(student, variantTraits(v), p);
              const isOpen = open === v.id;
              return (
                <div key={v.id} className={clsx("overflow-hidden rounded-2xl bg-white shadow-card", !c.ok && "opacity-75")}>
                  <div className="flex gap-3 p-3">
                    <FoodImage src={v.image} alt={v.name} className="h-20 w-20 shrink-0 rounded-xl" />
                    <div className="min-w-0 flex-1">
                      <VariantDiet v={v} />
                      <div className="mt-0.5 text-[15px] font-extrabold leading-tight">{v.name}</div>
                      <p className="text-xs text-ink-2">{v.description}</p>
                      <div className="mt-1 flex flex-wrap gap-1.5">
                        {v.premium > 0 && <Chip tone="brand">+{inr(v.premium)} upgrade</Chip>}
                        {v.minQty > 0 && <Chip tone="neutral">Needs {v.minQty}+ orders</Chip>}
                        {!c.ok ? <Chip tone="bad">Not for your profile</Chip> : <Chip tone="good">Matches your profile</Chip>}
                      </div>
                    </div>
                  </div>
                  <button onClick={() => setOpen(isOpen ? null : v.id)} className="flex w-full items-center justify-between border-t border-line px-3 py-2 text-xs font-bold text-ink-2">
                    Ingredients and allergens <ChevronDown size={14} className={clsx("transition", isOpen && "rotate-180")} />
                  </button>
                  {isOpen && (
                    <div className="space-y-1 bg-wash px-3 py-2 text-xs text-ink-2">
                      <p><b>Ingredients:</b> {v.ingredients.join(", ")}</p>
                      <p><b>Contains:</b> {v.allergensContains.length ? v.allergensContains.join(", ") : "none declared"}</p>
                      <p><b>May contain:</b> {v.allergensMay.length ? v.allergensMay.join(", ") : "none declared"}</p>
                      {!c.ok && <p className="font-bold text-bad">{c.reasons.join(" ")}</p>}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-3">{ALLERGEN_DISCLAIMER}</p>
        </div>
      )}

      {tab === "plans" && (
        <div className="px-4 pt-3">
          {p.slots.length > 1 && (
            <div className="mb-3 flex gap-2">
              {p.slots.map((sl) => (
                <button key={sl} onClick={() => setSlot(sl)} className={clsx("rounded-full border px-3.5 py-1.5 text-xs font-bold", slot === sl ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>
                  {SLOT_LABEL[sl]}
                </button>
              ))}
            </div>
          )}
          <div className="space-y-2">
            {ladder.map((t) => (
              <Lnk key={t.size} href={`/mealpass/plan?provider=${p.id}&slot=${slot}&size=${t.size}`} className="flex items-center justify-between rounded-2xl bg-white p-3.5 shadow-card">
                <div>
                  <div className="text-base font-extrabold">{t.size} meals{t.size === 7 ? " · trial" : ""}</div>
                  <div className="text-xs text-ink-3">Valid {t.validityDays} days · {t.validityDays - t.size} spare days to skip</div>
                </div>
                <div className="text-right">
                  <div className="text-lg font-extrabold">{inr(t.unitPrice)}<span className="text-xs font-semibold text-ink-3">/meal</span></div>
                  <div className="text-xs font-semibold text-ink-3">{inr(t.size * t.unitPrice)} total</div>
                </div>
              </Lnk>
            ))}
          </div>
          <div className="mt-3 rounded-2xl bg-swiggy-50 p-3 text-xs leading-relaxed text-swiggy-700">
            <b>Buy 30, use 20?</b> Your 20 meals are charged at the 20-meal rate ({inr(ladder.find((x) => x.size === 20)?.unitPrice ?? 0)}); the rest is refunded. You never pay for meals you skip before the cutoff.
          </div>
        </div>
      )}

      {tab === "info" && (
        <div className="space-y-3 px-4 pt-3 text-sm">
          <div className="rounded-2xl bg-white p-3 shadow-card">
            <div className="text-xs font-bold uppercase text-ink-3">Licence</div>
            <div className="font-bold">{p.fssaiNo}</div>
            <p className="text-xs text-ink-3">Sample placeholder. FSSAI verification is not implemented in this prototype [U].</p>
          </div>
          <div className="rounded-2xl bg-white p-3 shadow-card">
            <div className="text-xs font-bold uppercase text-ink-3">Capacity</div>
            {p.slots.map((sl) => (
              <div key={sl} className="flex justify-between py-0.5 text-sm"><span>{SLOT_LABEL[sl]}</span><span className="font-bold">{p.capacity[sl]} meals/day · {p.guestCapacity[sl]} for guests</span></div>
            ))}
          </div>
          <div className="rounded-2xl bg-white p-3 text-xs leading-relaxed text-ink-2 shadow-card">
            Cold-chain items (curd, milk, eggs, sprouts, paneer) are offered only by kitchens that attest to cold handling: {p.tempAttestation ? "this kitchen has attested." : "this kitchen has not attested, so those add-ons are hidden."}
          </div>
        </div>
      )}

      <div className="absolute inset-x-0 bottom-[68px] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
        <Lnk href={`/mealpass/plan?provider=${p.id}&slot=${slot}`} data-testid="choose-plan">
          <Button className="w-full" size="lg">Choose a plan</Button>
        </Lnk>
      </div>
    </div>
  );
}
