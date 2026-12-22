"use client";

import { Check, Minus } from "lucide-react";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { Button, Chip, FoodImage, inr } from "@/components/ui";
import { Lnk, PageHeader, useStudent } from "@/components/student/common";
import { SLOT_LABEL, checkCompatibility, dow, offerCommitted, offerThreshold, addDays, today, providerLadder, variantTraits, type Slot } from "@/domain";

function Compare() {
  const { s, student } = useStudent();
  const ids = (useSearchParams().get("ids") ?? "").split(",").filter((x) => s.providers[x]).slice(0, 3);
  const providers = ids.map((id) => s.providers[id]);
  const slot: Slot = providers.every((p) => p.slots.includes("lunch")) ? "lunch" : providers[0]?.slots[0] ?? "lunch";
  const tmr = addDays(today(s), 1);

  const rows: { label: string; render: (i: number) => React.ReactNode }[] = [
    { label: "Rating", render: (i) => <b>★ {providers[i].rating}</b> },
    { label: "Kitchen", render: (i) => <Chip tone={providers[i].kitchenType === "pure_veg" ? "good" : "warn"}>{providers[i].kitchenType === "pure_veg" ? "Veg-only" : "Mixed"}</Chip> },
    {
      label: `${SLOT_LABEL[slot]} · 26 meals`,
      render: (i) => {
        const p = providers[i];
        if (!p.slots.includes(slot)) return <Minus size={14} className="text-ink-3" />;
        const t = providerLadder(s, p.id, slot).find((x) => x.size === 26)!;
        return <span><b>{inr(t.unitPrice)}</b>/meal<br /><span className="text-ink-3">{inr(t.size * t.unitPrice)} total</span></span>;
      },
    },
    {
      label: "Lowest price (30 meals)",
      render: (i) => {
        const p = providers[i];
        if (!p.slots.includes(slot)) return <Minus size={14} className="text-ink-3" />;
        const t = providerLadder(s, p.id, slot).slice(-1)[0];
        return <b>{inr(t.unitPrice)}/meal</b>;
      },
    },
    { label: "Dine-in", render: (i) => (providers[i].dineIn ? <Check size={16} className="text-good" /> : <Minus size={14} className="text-ink-3" />) },
    { label: "Pickup", render: (i) => (providers[i].pickup ? <Check size={16} className="text-good" /> : <Minus size={14} className="text-ink-3" />) },
    { label: "Mess delivery", render: (i) => (providers[i].ownDelivery ? <span><Check size={16} className="inline text-good" /> {inr(providers[i].providerDeliveryFee)}/meal</span> : <Minus size={14} className="text-ink-3" />) },
    {
      label: "Community delivery",
      render: (i) => {
        const o = Object.values(s.offers).find((x) => x.providerId === providers[i].id && x.clusterId === student.clusterId && x.slot === slot);
        if (!o) return <span className="text-ink-3">Not offered here</span>;
        return <span className="font-semibold">{o.status === "live" ? "Live" : o.status === "waitlist" ? "Waitlist" : o.status}<br /><span className="text-ink-3">{offerCommitted(s, o.id)}/{offerThreshold(s, o.id)}</span></span>;
      },
    },
    { label: "Guest-meal capacity", render: (i) => <span>{providers[i].guestCapacity[slot] ?? 0}/day</span> },
    {
      label: "Matches my diet",
      render: (i) => {
        const p = providers[i];
        const n = Object.values(s.variants).filter((v) => v.providerId === p.id && v.slot === slot && v.available && checkCompatibility(student, variantTraits(v), p).ok).length;
        return n > 0 ? <span className="text-good font-bold">{n} meals</span> : <span className="font-bold text-bad">None</span>;
      },
    },
    { label: "Tomorrow's menu", render: (i) => <span className="text-ink-2">{s.menu[providers[i].id]?.[slot]?.[dow(tmr)]?.dish ?? "Not published"}</span> },
    { label: "FSSAI no.", render: (i) => <span className="text-[10px] text-ink-3">{providers[i].fssaiNo}<br />unverified [U]</span> },
  ];

  return (
    <div>
      <PageHeader title="Compare messes" sub={`${SLOT_LABEL[slot]} plans`} />
      <div className="overflow-x-auto px-3 pb-6 pt-3">
        <table className="w-full min-w-[340px] border-separate border-spacing-y-1.5 text-xs">
          <thead>
            <tr>
              <th className="w-[84px]" />
              {providers.map((p) => (
                <th key={p.id} className="px-1 align-top">
                  <div className="overflow-hidden rounded-2xl bg-white shadow-card">
                    <FoodImage src={p.image} alt={p.name} className="h-16 w-full" />
                    <div className="p-2 text-[12px] font-extrabold leading-tight">{p.name}</div>
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.label}>
                <td className="rounded-l-xl bg-white px-2 py-2 text-[11px] font-bold text-ink-3">{r.label}</td>
                {providers.map((p, i) => (
                  <td key={p.id} className="bg-white px-2 py-2 text-center align-middle first:rounded-l-xl last:rounded-r-xl">
                    {r.render(i)}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td />
              {providers.map((p) => (
                <td key={p.id} className="px-1 pt-2">
                  <Lnk href={`/mealpass/provider/${p.id}`}>
                    <Button size="sm" className="w-full">Choose</Button>
                  </Lnk>
                </td>
              ))}
            </tr>
          </tbody>
        </table>
        <p className="mt-3 text-[11px] text-ink-3">Prices are provider-set sample prices. Taxes and fee treatment are unverified [U].</p>
      </div>
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Compare />
    </Suspense>
  );
}
