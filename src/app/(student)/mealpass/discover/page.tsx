"use client";

import clsx from "clsx";
import { GitCompareArrows, MapPin, Star, Truck } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Chip, FoodImage, inr } from "@/components/ui";
import { Lnk, PageHeader, useGo, useStudent } from "@/components/student/common";
import {
  SLOT_LABEL,
  SLOTS,
  checkCompatibility,
  offerCommitted,
  offerThreshold,
  providerLadder,
  variantTraits,
  type Slot,
} from "@/domain";

export default function Discover() {
  const { s, student } = useStudent();
  const go = useGo();
  const [slot, setSlot] = useState<Slot | "all">("all");
  const [mine, setMine] = useState(true);
  const [mode, setMode] = useState<"all" | "dine_in" | "pickup" | "delivery">("all");
  const [cmp, setCmp] = useState<string[]>([]);
  const cluster = s.clusters[student.clusterId];

  const rows = useMemo(() => {
    return Object.values(s.providers)
      .map((p) => {
        const slots = (slot === "all" ? p.slots : p.slots.filter((x) => x === slot)) as Slot[];
        const compatCount = Object.values(s.variants).filter((v) => v.providerId === p.id && slots.includes(v.slot) && v.available && checkCompatibility(student, variantTraits(v), p).ok).length;
        const prices = slots.map((sl) => providerLadder(s, p.id, sl)).map((l) => ({ lowest: l[l.length - 1].unitPrice, trial: l[0].unitPrice }));
        const from = prices.length ? Math.min(...prices.map((x) => x.lowest)) : 0;
        const offers = Object.values(s.offers).filter((o) => o.providerId === p.id && o.clusterId === student.clusterId && slots.includes(o.slot));
        return { p, slots, compatCount, from, offers };
      })
      .filter((r) => r.slots.length > 0)
      .filter((r) => (mine ? r.compatCount > 0 : true))
      .filter((r) => (mode === "dine_in" ? r.p.dineIn : mode === "pickup" ? r.p.pickup : mode === "delivery" ? r.p.ownDelivery || r.offers.some((o) => o.status === "live") : true));
  }, [s, student, slot, mine, mode]);

  const toggle = (id: string) => setCmp((c) => (c.includes(id) ? c.filter((x) => x !== id) : c.length >= 3 ? c : [...c, id]));

  return (
    <div className="pb-16">
      <PageHeader title="Find your mess" sub={`Near ${cluster.name}`} back={false} right={<Chip icon={<MapPin size={10} />}>Kalyanpur, Kanpur</Chip>} />
      <div className="bg-white px-4 pb-3">
        <div className="no-scrollbar flex gap-2 overflow-x-auto py-1">
          {(["all", ...SLOTS] as const).map((x) => (
            <button key={x} onClick={() => setSlot(x)} className={clsx("shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold", slot === x ? "border-ink bg-ink text-white" : "border-line bg-white text-ink-2")}>
              {x === "all" ? "Any meal" : SLOT_LABEL[x]}
            </button>
          ))}
          <span className="mx-1 w-px shrink-0 bg-line" />
          {(["all", "dine_in", "pickup", "delivery"] as const).map((x) => (
            <button key={x} onClick={() => setMode(x)} className={clsx("shrink-0 rounded-full border px-3.5 py-1.5 text-xs font-bold", mode === x ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white text-ink-2")}>
              {{ all: "Any way", dine_in: "Dine-in", pickup: "Pickup", delivery: "Delivery" }[x]}
            </button>
          ))}
        </div>
        <label className="mt-2 flex items-center justify-between rounded-xl bg-wash px-3 py-2 text-xs font-semibold text-ink-2">
          <span>
            Only meals that match my diet ({student.dietType.replace("_", " ")}
            {student.allergens.length ? `, no ${student.allergens.join(", ")}` : ""})
          </span>
          <input type="checkbox" checked={mine} onChange={(e) => setMine(e.target.checked)} className="h-4 w-4 accent-[var(--color-swiggy)]" />
        </label>
      </div>

      <div className="space-y-3 px-4 pt-3">
        {rows.length === 0 && <p className="rounded-2xl bg-white p-4 text-sm text-ink-3">No mess matches these filters. Try switching off the diet filter or choosing another meal.</p>}
        {rows.map(({ p, slots, compatCount, from, offers }) => {
          const selected = cmp.includes(p.id);
          return (
            <div key={p.id} className="overflow-hidden rounded-3xl bg-white shadow-card" data-testid={`provider-${p.id}`}>
              <Lnk href={`/mealpass/provider/${p.id}`} className="block">
                <div className="relative">
                  <FoodImage src={p.image} alt={p.name} className="h-36 w-full" />
                  <div className="absolute left-3 top-3 flex gap-1.5">
                    <Chip tone={p.kitchenType === "pure_veg" ? "good" : "warn"} className="shadow">{p.kitchenType === "pure_veg" ? "Veg-only kitchen" : "Mixed kitchen"}</Chip>
                  </div>
                  <div className="absolute bottom-2 right-3 rounded-lg bg-white/95 px-2 py-1 text-xs font-extrabold text-ink shadow">from {inr(from)}/meal</div>
                </div>
                <div className="p-3.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="truncate text-[17px] font-extrabold leading-tight">{p.name}</h3>
                      <p className="text-xs text-ink-3">{p.cuisine} · {p.area} · since {p.openSince}</p>
                    </div>
                    <span className="inline-flex shrink-0 items-center gap-0.5 rounded-lg bg-emerald-700 px-1.5 py-0.5 text-xs font-extrabold text-white">
                      {p.rating} <Star size={10} fill="white" />
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-ink-3">{p.ratingCount} sample ratings</p>
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {slots.map((sl) => (
                      <Chip key={sl}>{SLOT_LABEL[sl]}</Chip>
                    ))}
                    {p.dineIn && <Chip>Dine-in</Chip>}
                    {p.pickup && <Chip>Pickup</Chip>}
                    {p.ownDelivery && <Chip icon={<Truck size={10} />}>Mess delivery</Chip>}
                    {offers.map((o) => (
                      <Chip key={o.id} tone={o.status === "live" ? "brand" : "neutral"}>
                        Community delivery {o.status === "live" ? `live ${offerCommitted(s, o.id)}/${offerThreshold(s, o.id)}` : o.status === "waitlist" ? `waitlist ${offerCommitted(s, o.id)}/${offerThreshold(s, o.id)}` : o.status}
                      </Chip>
                    ))}
                  </div>
                  {!mine && compatCount === 0 && <p className="mt-2 text-xs font-semibold text-bad">No meal here matches your diet profile.</p>}
                </div>
              </Lnk>
              <div className="flex items-center justify-between border-t border-line px-3.5 py-2">
                <button onClick={() => toggle(p.id)} className={clsx("flex items-center gap-1.5 text-xs font-bold", selected ? "text-swiggy" : "text-ink-2")} aria-pressed={selected}>
                  <GitCompareArrows size={14} /> {selected ? "Added to compare" : "Compare"}
                </button>
                <Lnk href={`/mealpass/provider/${p.id}`} className="text-xs font-extrabold text-swiggy">
                  View menu and plans
                </Lnk>
              </div>
            </div>
          );
        })}
      </div>

      {cmp.length > 0 && (
        <div className="absolute inset-x-3 bottom-[76px] z-40 flex items-center justify-between rounded-2xl bg-ink px-4 py-3 text-white shadow-lift">
          <span className="text-sm font-bold">{cmp.length} selected {cmp.length === 1 ? "(pick 1 or 2 more)" : ""}</span>
          <Button size="sm" disabled={cmp.length < 2} onClick={() => go(`/mealpass/compare?ids=${cmp.join(",")}`)}>
            Compare
          </Button>
        </div>
      )}
    </div>
  );
}
