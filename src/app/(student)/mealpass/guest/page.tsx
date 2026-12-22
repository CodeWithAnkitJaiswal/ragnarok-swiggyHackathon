"use client";

import clsx from "clsx";
import { Gift } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense, useMemo, useState } from "react";
import { Button, Chip, FoodImage, inr, toast } from "@/components/ui";
import { Lnk, PageHeader, VariantDiet, useGo, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import {
  MODE_LABEL,
  SLOT_LABEL,
  addDays,
  checkCompatibility,
  dow,
  guestPriceFor,
  guestUsage,
  placeGuestOrder,
  prettyDate,
  relativeDay,
  swapToGuest,
  today,
  variantTraits,
  type Mode,
  type Slot,
} from "@/domain";

function Guest() {
  const sp = useSearchParams();
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const go = useGo();
  const anchorId = sp.get("meal");
  const anchor = anchorId ? s.meals[anchorId] : undefined;
  const [slot, setSlot] = useState<Slot>(anchor?.slot ?? "dinner");
  const [date, setDate] = useState(anchor?.date ?? addDays(today(s), 1));
  const [providerId, setProviderId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string | null>(null);
  const [mode, setMode] = useState<Mode>("pickup");

  const anchorPass = Object.values(s.passes).find((p) => p.studentId === student.id && p.slot === slot && p.status === "active");
  const anchorMeal = anchor ?? (anchorPass ? Object.values(s.meals).find((m) => m.passId === anchorPass.id && m.date === date && !["skipped", "cancelled", "refunded"].includes(m.status)) : undefined);
  const monthSpent = Object.values(s.guestOrders).filter((g) => g.studentId === student.id && g.status !== "cancelled" && g.date.slice(0, 7) === date.slice(0, 7)).reduce((a, g) => a + g.price, 0);

  const options = useMemo(
    () =>
      Object.values(s.providers)
        .filter((p) => p.slots.includes(slot) && p.id !== anchorPass?.providerId)
        .map((p) => {
          const day = s.menu[p.id]?.[slot]?.[dow(date)];
          const variants = (day?.variantIds ?? []).map((id) => s.variants[id]).filter((v) => v && v.available);
          const cap = p.guestCapacity[slot] ?? 0;
          const used = guestUsage(s, p.id, slot, date);
          return { p, day, variants, left: cap - used, cap };
        }),
    [s, slot, date, anchorPass?.providerId],
  );
  const chosen = options.find((o) => o.p.id === providerId);
  const variant = chosen?.variants.find((v) => v.id === variantId);
  const price = chosen && variant ? guestPriceFor(s, chosen.p.id, slot, variant) : 0;
  const overBudget = student.guestBudget > 0 && monthSpent + price > student.guestBudget;
  const modes: Mode[] = (["dine_in", "pickup", "provider_delivery"] as Mode[]).filter((m) => (m === "dine_in" ? chosen?.p.dineIn : m === "pickup" ? chosen?.p.pickup : chosen?.p.ownDelivery));

  const confirm = () => {
    if (!chosen || !variant) return;
    const key = `guest:${student.id}:${crypto.randomUUID()}`;
    const r = anchorMeal
      ? run((st) => swapToGuest(st, { anchorMealId: anchorMeal.id, providerId: chosen.p.id, variantId: variant.id, mode, key }), { label: "Swapped to a guest meal" })
      : run((st) => placeGuestOrder(st, { studentId: student.id, providerId: chosen.p.id, slot, date, variantId: variant.id, mode, key }));
    if (r.ok) {
      toast(`Guest meal booked at ${chosen.p.name}. Your ${anchorPass ? s.providers[anchorPass.providerId].name : "pass"} credit is safe.`, "good");
      go("/mealpass/calendar");
    } else toast(r.error.message, "bad");
  };

  return (
    <div className="pb-32">
      <PageHeader title="Guest meal" sub="Eat at another kitchen without losing your credit" />
      <div className="space-y-4 px-4 pt-4">
        <div className="rounded-2xl bg-swiggy-50 p-3 text-xs leading-relaxed text-swiggy-700">
          <Gift size={14} className="mr-1 inline" /> Skip your pass meal and buy one from another kitchen. Your pass credit stays with your own mess for later in your validity. A guest meal is paid separately at that kitchen&rsquo;s own price. No prepaid guest wallet, nothing converted across kitchens.
        </div>

        {!anchor && (
          <div className="flex gap-2">
            {(["lunch", "dinner"] as Slot[]).map((x) => (
              <button key={x} onClick={() => { setSlot(x); setProviderId(null); setVariantId(null); }} className={clsx("rounded-full border px-4 py-2 text-sm font-bold", slot === x ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>{SLOT_LABEL[x]}</button>
            ))}
            <div className="ml-auto flex gap-1.5">
              {[1, 2, 3].map((o) => {
                const d = addDays(today(s), o);
                return <button key={d} onClick={() => setDate(d)} className={clsx("rounded-xl px-2.5 py-1.5 text-[11px] font-bold", date === d ? "bg-ink text-white" : "bg-white shadow-card")}>{relativeDay(d, today(s))}</button>;
              })}
            </div>
          </div>
        )}
        {anchor && <p className="rounded-xl bg-white p-3 text-sm shadow-card">Replacing your <b>{SLOT_LABEL[anchor.slot]}</b> on <b>{prettyDate(anchor.date)}</b> at {s.providers[anchor.providerId].name}. That meal will be skipped and the credit kept.</p>}
        {anchorMeal && !anchor && <p className="rounded-xl bg-amber-50 p-3 text-xs text-amber-900">You still have a {slot} planned that day. Choosing a guest meal will skip it for you, credit kept.</p>}

        <div className="space-y-3">
          {options.map(({ p, variants, left, cap }) => (
            <div key={p.id} className={clsx("rounded-2xl bg-white p-3 shadow-card", left <= 0 && "opacity-60")}>
              <button disabled={left <= 0} onClick={() => { setProviderId(p.id); setVariantId(null); }} className="flex w-full items-center gap-3 text-left">
                <FoodImage src={p.image} alt={p.name} className="h-14 w-14 rounded-xl" />
                <div className="flex-1">
                  <div className="text-sm font-extrabold">{p.name}</div>
                  <div className="text-xs text-ink-3">{p.kitchenType === "pure_veg" ? "Veg-only kitchen" : "Mixed kitchen"} · ★ {p.rating}</div>
                </div>
                <Chip tone={left > 0 ? "good" : "bad"}>{left > 0 ? `${left}/${cap} guest spots` : "Full"}</Chip>
              </button>
              {providerId === p.id && (
                <div className="mt-3 space-y-2">
                  {variants.length === 0 && <p className="text-xs text-ink-3">No menu published for this day.</p>}
                  {variants.map((v) => {
                    const c = checkCompatibility(student, variantTraits(v), p);
                    return (
                      <button key={v.id} disabled={!c.ok} onClick={() => setVariantId(v.id)} className={clsx("flex w-full items-center gap-3 rounded-xl border p-2 text-left", variantId === v.id ? "border-swiggy bg-swiggy-50" : "border-line", !c.ok && "opacity-50")}>
                        <div className="flex-1">
                          <VariantDiet v={v} />
                          <div className="text-sm font-bold">{v.name}</div>
                          <div className="text-[11px] text-ink-3">{c.ok ? v.description : `Not for your profile: ${c.reasons[0]}`}</div>
                        </div>
                        <div className="text-right text-sm font-extrabold">{inr(guestPriceFor(s, p.id, slot, v))}</div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {chosen && variant && (
          <div className="rounded-2xl bg-white p-3.5 shadow-card">
            <div className="text-sm font-extrabold">How will you eat?</div>
            <div className="mt-2 flex flex-wrap gap-2">
              {modes.map((m) => <button key={m} onClick={() => setMode(m)} className={clsx("rounded-full border px-3.5 py-1.5 text-xs font-bold", mode === m ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line")}>{MODE_LABEL[m]}</button>)}
            </div>
            <div className="mt-3 flex justify-between text-sm"><span>Guest meal price</span><b className="tabular">{inr(price)}</b></div>
            {student.guestBudget > 0 && <div className="mt-1 text-xs text-ink-3">Guest budget used this month: {inr(monthSpent)} of {inr(student.guestBudget)}{overBudget ? ". This would exceed your cap." : "."}</div>}
          </div>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-[68px] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
        <Button className="w-full" size="lg" disabled={!chosen || !variant || overBudget || !modes.includes(mode)} onClick={confirm} data-testid="confirm-guest">
          {chosen && variant ? `Skip pass meal and pay ${inr(price)}` : "Choose a kitchen and a meal"}
        </Button>
        <Lnk href="/mealpass/calendar" className="mt-1 block text-center text-xs font-bold text-ink-3">Cancel</Lnk>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Guest />
    </Suspense>
  );
}
