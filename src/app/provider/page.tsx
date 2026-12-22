"use client";

import clsx from "clsx";
import { AlertTriangle, Leaf, Lock, Snowflake, Users } from "lucide-react";
import { useMemo, useState } from "react";
import DashShell from "@/components/dash/Shell";
import { BatchPanel, EventFeed, Kpi, Panel } from "@/components/dash/panels";
import { Button, Chip, DietMark, inr, inr2, toast } from "@/components/ui";
import { useApp } from "@/store/app";
import {
  DOW_SHORT,
  MODE_LABEL,
  SLOT_LABEL,
  addDays,
  addonsForMeal,
  batchBoard,
  cancelMealForFault,
  countdown,
  dow,
  markAddonUnavailable,
  markVariantUnavailable,
  mealsForPass,
  prettyDate,
  prettyDayMonth,
  prettyTime,
  providerEarnings,
  providerProduction,
  relativeDay,
  settlementStatus,
  today,
  type Slot,
} from "@/domain";

const TABS = [
  { key: "production", label: "Production" },
  { key: "delivery", label: "Delivery" },
  { key: "subscribers", label: "Subscribers" },
  { key: "menu", label: "Menu and capacity" },
  { key: "earnings", label: "Earnings" },
];

export default function ProviderDashboard() {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const replace = useApp((x) => x.replace);
  const flash = useApp((x) => x.flashKey);
  const [tab, setTab] = useState("production");
  const provider = s.providers[s.activeProviderId];
  const [slotSel, setSlotSel] = useState<Slot | null>(null);
  const slot: Slot = slotSel && provider.slots.includes(slotSel) ? slotSel : provider.slots.includes("lunch") ? "lunch" : provider.slots[0];
  // The selected day is an absolute date, so it does not drift as the demo clock moves past midnight.
  const [date, setDate] = useState<string>(() => addDays(today(useApp.getState().state), 1));
  const prod = useMemo(() => providerProduction(s, provider.id, date, slot), [s, provider.id, date, slot]);
  const earn = useMemo(() => providerEarnings(s, provider.id), [s, provider.id]);
  const hrs = (Date.parse(`${prod.cutoffAt}:00Z`) - Date.parse(`${s.clock}:00Z`)) / 3600000;
  const locked = hrs <= 0;

  return (
    <DashShell
      title={`${provider.name}`}
      subtitle="MealPass for kitchens · production planning, subscribers and settlements"
      tabs={TABS}
      tab={tab}
      onTab={setTab}
      right={
        <select
          aria-label="Switch kitchen"
          value={provider.id}
          onChange={(e) => replace({ ...s, activeProviderId: e.target.value })}
          className="rounded-xl border border-line bg-white px-3 py-1.5 text-sm font-semibold"
        >
          {Object.values(s.providers).map((p) => (
            <option key={p.id} value={p.id}>{p.name}</option>
          ))}
        </select>
      }
    >
      {(tab === "production" || tab === "delivery") && (
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <div className="flex gap-1.5">
            {[-1, 0, 1, 2, 3].map((o) => {
              const d = addDays(today(s), o);
              return (
                <button key={d} onClick={() => setDate(d)} className={clsx("rounded-xl px-3 py-1.5 text-left", date === d ? "bg-ink text-white" : "bg-white text-ink-2 shadow-card")}>
                  <div className="text-[10px] font-bold uppercase opacity-70">{relativeDay(d, today(s))}</div>
                  <div className="text-sm font-extrabold leading-tight">{DOW_SHORT[dow(d)]} {d.slice(8)}</div>
                </button>
              );
            })}
          </div>
          <div className="flex gap-1.5">
            {provider.slots.map((sl) => (
              <button key={sl} onClick={() => setSlotSel(sl)} className={clsx("rounded-full border px-3.5 py-2 text-xs font-bold", slot === sl ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>
                {SLOT_LABEL[sl]}
              </button>
            ))}
          </div>
          <div className={clsx("ml-auto flex items-center gap-2 rounded-xl px-3 py-2 text-sm font-bold", locked ? "bg-swiggy-50 text-swiggy-700" : "bg-indigo-50 text-indigo-800")} data-testid="lock-status">
            <Lock size={14} /> {locked ? `Locked at ${prettyTime(prod.cutoffAt)}. This is binding production.` : `Locks at ${prettyTime(prod.cutoffAt)} (in ${countdown(s.clock, prod.cutoffAt)}). Numbers can still change.`}
          </div>
        </div>
      )}

      {tab === "production" && (
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="space-y-4 lg:col-span-2">
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              <Kpi label="Projected to cook" value={prod.projected} sub={`${prod.capacity > 0 ? Math.round((prod.projected / prod.capacity) * 100) : 0}% of ${prod.capacity} capacity`} tone="brand" testId="kpi-projected" />
              <Kpi label="Locked (binding)" value={prod.locked} sub={locked ? "Committed production" : "Nothing locked yet"} testId="kpi-locked" />
              <Kpi label="Planned or forecast" value={prod.planned} sub="Non-binding, may still change" testId="kpi-planned" />
              <Kpi label="Skipped" value={prod.skipped} sub={`${prod.guest} guest meals`} testId="kpi-skipped" />
            </div>

            <Panel title="What to cook" right={<Chip tone={locked ? "brand" : "info"}>{locked ? "Binding" : "Forecast"}</Chip>}>
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Meal</th><th className="text-right">Planned</th><th className="text-right">Locked</th><th className="text-right">Projected</th></tr></thead>
                <tbody>
                  {prod.byVariant.map((v) => {
                    const variant = s.variants[v.id];
                    return (
                      <tr key={v.id} className="border-t border-line" data-testid={`variant-${v.id}`}>
                        <td className="py-2"><span className="inline-flex items-center gap-2 font-bold"><DietMark kind={variant.containsMeat ? "non_veg" : variant.containsEgg ? "egg" : "veg"} /> {v.name}{variant.minQty > 0 && v.projected < variant.minQty && <Chip tone="warn">below minimum {variant.minQty}</Chip>}</span></td>
                        <td className="tabular text-right">{v.planned}</td>
                        <td className="tabular text-right">{v.locked}</td>
                        <td className="tabular text-right text-base font-extrabold">{v.projected}</td>
                      </tr>
                    );
                  })}
                  {prod.byVariant.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-ink-3">No meals for this day and slot.</td></tr>}
                </tbody>
              </table>
            </Panel>

            <Panel title="Health+ add-ons to pack" right={<Chip tone="good" icon={<Leaf size={10} />}>follow their meal</Chip>}>
              <table className="w-full text-left text-sm">
                <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Item</th><th className="text-right">Planned</th><th className="text-right">Locked</th><th className="text-right">Prep qty</th></tr></thead>
                <tbody>
                  {prod.addons.map((a) => {
                    const cat = s.addonCatalog[a.id];
                    return (
                      <tr key={a.id} className="border-t border-line" data-testid={`addon-row-${a.id}`}>
                        <td className="py-2 font-bold">{a.name} {cat.tempSensitive && <Chip tone="info" icon={<Snowflake size={10} />} className="ml-1">cold-chain</Chip>}</td>
                        <td className="tabular text-right">{a.planned}</td>
                        <td className="tabular text-right">{a.locked}</td>
                        <td className="tabular text-right text-base font-extrabold" data-testid={`addon-qty-${a.id}`}>{a.projected}</td>
                      </tr>
                    );
                  })}
                  {prod.addons.length === 0 && <tr><td colSpan={4} className="py-4 text-center text-ink-3">No add-ons booked.</td></tr>}
                </tbody>
              </table>
            </Panel>

            <Panel title="Special handling" right={<AlertTriangle size={14} className="text-warn" />}>
              <HandlingList providerId={provider.id} date={date} slot={slot} />
            </Panel>
          </div>

          <div className="space-y-4">
            <Panel title={`Projected earnings · ${prettyDate(date)}`} className="flash" key={flash}>
              <div className="tabular text-3xl font-extrabold text-ink" data-testid="projected-earnings">{inr2(earn.byDate[date] ?? 0)}</div>
              <p className="text-xs text-ink-3">Net of technology fee. Settled two days after each meal is served. Planned meals can still be skipped, so this is an estimate.</p>
              <div className="mt-3 space-y-1">
                {Array.from({ length: 6 }, (_, i) => addDays(today(s), i)).map((d) => {
                  const v = earn.byDate[d] ?? 0;
                  const max = Math.max(1, ...Object.values(earn.byDate));
                  return (
                    <div key={d} className="flex items-center gap-2 text-[11px]">
                      <span className="w-12 font-semibold text-ink-3">{DOW_SHORT[dow(d)]} {d.slice(8)}</span>
                      <div className="h-2 flex-1 overflow-hidden rounded-full bg-line"><div className="h-full bg-swiggy-300" style={{ width: `${(v / max) * 100}%` }} /></div>
                      <span className="tabular w-16 text-right font-bold">{inr(v)}</span>
                    </div>
                  );
                })}
              </div>
            </Panel>
            <Panel title="Demand by how students eat">
              <ul className="space-y-1.5 text-sm">
                {Object.entries(prod.byMode).map(([m, n]) => (
                  <li key={m} className="flex justify-between"><span className="text-ink-2">{MODE_LABEL[m]}</span><b className="tabular">{n}</b></li>
                ))}
              </ul>
              <p className="mt-2 text-[11px] text-ink-3">Diet: {prod.dietary.veg} veg · {prod.dietary.egg} egg · {prod.dietary.nonVeg} non-veg. Pack egg and non-veg items separately.</p>
            </Panel>
            <Panel title="Live activity"><EventFeed providerId={provider.id} /></Panel>
            <Panel title="Kitchen exceptions">
              <Exceptions providerId={provider.id} date={date} slot={slot} onDone={(t, ok) => toast(t, ok ? "good" : "bad")} run={run} />
            </Panel>
          </div>
        </div>
      )}

      {tab === "delivery" && (
        <div className="space-y-4">
          <p className="max-w-3xl text-sm text-ink-2">
            Meals that go out with your own staff are listed first with the code each student shows at the door. Swiggy community runs are grouped by drop point.
          </p>
          <RunSheet providerId={provider.id} date={date} slot={slot} />
          <div className="grid gap-4 lg:grid-cols-2">
            {batchBoard(s, date, slot).filter((b) => b.providerId === provider.id && b.kind === "swiggy").map((b) => <BatchPanel key={b.key} b={b} />)}
          </div>
        </div>
      )}

      {tab === "subscribers" && <Subscribers providerId={provider.id} />}
      {tab === "menu" && <MenuCapacity providerId={provider.id} />}
      {tab === "earnings" && <Earnings providerId={provider.id} />}
    </DashShell>
  );
}

function HandlingList({ providerId, date, slot }: { providerId: string; date: string; slot: Slot }) {
  const s = useApp((x) => x.state);
  const rows = Object.values(s.meals)
    .filter((m) => m.providerId === providerId && m.date === date && m.slot === slot && !["skipped", "cancelled", "refunded"].includes(m.status))
    .map((m) => ({ m, st: s.students[m.studentId], v: s.variants[m.variantId] }))
    .filter(({ st }) => st.allergens.length > 0 || ["jain", "vegan"].includes(st.dietType) || st.exclusions.length > 0);
  if (rows.length === 0) return <p className="text-sm text-ink-3">No allergy, Jain or vegan orders for this meal.</p>;
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.map(({ m, st, v }) => (
        <li key={m.id} className="flex items-center justify-between rounded-lg bg-wash px-3 py-2">
          <span><b>{st.name.split(" ")[0]} {st.name.split(" ")[1]?.[0]}.</b> · {v.name}</span>
          <span className="flex gap-1">{st.dietType !== "veg_dairy" && <Chip tone="warn">{st.dietType.replace("_", " ")}</Chip>}{st.allergens.map((a) => <Chip key={a} tone="bad">no {a}{st.strictAllergens ? " (strict)" : ""}</Chip>)}</span>
        </li>
      ))}
    </ul>
  );
}

function Exceptions({ providerId, date, slot, onDone, run }: { providerId: string; date: string; slot: Slot; onDone: (t: string, ok: boolean) => void; run: ReturnType<typeof useApp.getState>["run"] }) {
  const s = useApp((x) => x.state);
  const day = s.menu[providerId]?.[slot]?.[dow(date)];
  const variants = (day?.variantIds ?? []).map((id) => s.variants[id]).filter(Boolean);
  const addons = Object.values(s.addonCatalog).filter((a) => a.providerId === providerId);
  return (
    <div className="space-y-3 text-sm">
      <div>
        <label className="text-xs font-bold text-ink-3">Meal ran out? Choose it here. Students are offered compatible alternatives. Nothing is switched without consent.</label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {variants.map((v) => (
            <Button key={v.id} size="sm" variant="secondary" onClick={() => {
              const r = run((st) => markVariantUnavailable(st, { providerId, variantId: v.id, date, reason: "ran out of ingredients", key: `na:${v.id}:${date}:${crypto.randomUUID()}` }));
              onDone(r.ok ? `${v.name} marked unavailable for ${r.data.affected} students.` : r.error.message, r.ok);
            }}>{v.name}</Button>
          ))}
        </div>
      </div>
      <div>
        <label className="text-xs font-bold text-ink-3">Add-on unavailable? Students are refunded, never given a different item.</label>
        <div className="mt-1.5 flex flex-wrap gap-1.5">
          {addons.map((a) => (
            <Button key={a.id} size="sm" variant="secondary" onClick={() => {
              const r = run((st) => markAddonUnavailable(st, { addonId: a.id, date, key: `naa:${a.id}:${date}:${crypto.randomUUID()}` }));
              onDone(r.ok ? `${a.name}: ${r.data.removed} removed, ${r.data.refunded} refunded.` : r.error.message, r.ok);
            }}>{a.name}</Button>
          ))}
        </div>
      </div>
    </div>
  );
}

function RunSheet({ providerId, date, slot }: { providerId: string; date: string; slot: Slot }) {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const rows = Object.values(s.meals).filter((m) => m.providerId === providerId && m.date === date && m.slot === slot && m.mode === "provider_delivery" && !["skipped", "cancelled", "refunded"].includes(m.status));
  return (
    <Panel title={`Your delivery run · ${prettyDate(date)} ${SLOT_LABEL[slot]}`} right={<Chip>{rows.length} meals</Chip>}>
      <div className="overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Student</th><th>Drop point</th><th>Meal</th><th>Add-ons</th><th>Status</th><th>Code</th></tr></thead>
          <tbody>
            {rows.map((m) => {
              const st = s.students[m.studentId];
              const dp = s.clusters[st.clusterId].dropPoints.find((d) => d.id === st.dropPointId)?.name;
              const ad = addonsForMeal(s, m.id).filter((a) => a.status !== "cancelled").map((a) => s.addonCatalog[a.addonId].name).join(", ");
              return (
                <tr key={m.id} className="border-t border-line">
                  <td className="py-2 font-bold">{st.name}</td><td>{dp}</td><td>{s.variants[m.variantId].name}</td><td className="text-xs text-ink-2">{ad || "-"}</td>
                  <td><Chip>{m.status}</Chip></td>
                  <td className="tabular font-bold">{["locked", "preparing", "dispatched", "delivered"].includes(m.status) ? m.otp ?? "…" : "-"}</td>
                </tr>
              );
            })}
            {rows.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-ink-3">No mess-delivered meals for this slot.</td></tr>}
          </tbody>
        </table>
      </div>
      {rows.some((m) => m.status === "locked" || m.status === "preparing") && (
        <Button size="sm" variant="danger" className="mt-3" onClick={() => {
          const first = rows.find((m) => m.status === "locked" || m.status === "preparing");
          if (!first) return;
          const r = run((st) => cancelMealForFault(st, { mealId: first.id, reason: "kitchen could not deliver", key: `flt:${first.id}` }));
          toast(r.ok ? "Credit restored, extras refunded, backup coupon issued to the student." : r.error.message, r.ok ? "good" : "bad");
        }}>Demo: kitchen cannot deliver the first meal (fault remedy)</Button>
      )}
    </Panel>
  );
}

function Subscribers({ providerId }: { providerId: string }) {
  const s = useApp((x) => x.state);
  const passes = Object.values(s.passes).filter((p) => p.providerId === providerId);
  const own = passes.filter((p) => p.source === "provider_brought").length;
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Active passes" value={passes.filter((p) => p.status === "active").length} />
        <Kpi label="Your own customers" value={own} sub={`Fee ${(s.config.techFeePct * 100).toFixed(1)}% per served meal`} />
        <Kpi label="Found through Swiggy" value={passes.length - own} sub={`First plan: ${(s.config.firstPlanFeePct * 100).toFixed(0)}%, capped at ${inr(s.config.firstPlanFeeCap)} per student`} />
        <Kpi label="Expiring in 7 days" value={passes.filter((p) => p.status === "active" && Date.parse(p.endDate) - Date.parse(s.clock.slice(0, 10)) <= 7 * 86400000).length} />
      </div>
      <Panel title="Subscribers" right={<Chip icon={<Users size={10} />}>sample data</Chip>}>
        <div className="max-h-[560px] overflow-auto">
          <table className="w-full text-left text-sm">
            <thead className="sticky top-0 bg-white text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Student</th><th>Meal</th><th>Plan</th><th>Mode</th><th>Left</th><th>Valid till</th><th>Source</th><th>Status</th></tr></thead>
            <tbody>
              {passes.map((p) => {
                const st = s.students[p.studentId];
                const left = Math.max(0, p.lots.reduce((a, l) => a + l.size, 0) - p.priorRedeemed - mealsForPass(s, p.id).filter((m) => ["redeemed", "locked", "preparing", "dispatched", "delivered"].includes(m.status)).length);
                return (
                  <tr key={p.id} className="border-t border-line">
                    <td className="py-1.5 font-bold">{st.name}</td><td className="capitalize">{p.slot}</td><td>{p.lots.reduce((a, l) => a + l.size, 0)}</td><td>{MODE_LABEL[p.defaultMode]}</td>
                    <td className="tabular">{left}</td><td>{prettyDayMonth(p.endDate)}</td>
                    <td><Chip tone={p.source === "provider_brought" ? "info" : "brand"}>{p.source === "provider_brought" ? "Your customer" : "Swiggy"}</Chip></td>
                    <td><Chip tone={p.status === "active" ? "good" : "neutral"}>{p.status.replace("_", " ")}</Chip></td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Panel>
    </div>
  );
}

function MenuCapacity({ providerId }: { providerId: string }) {
  const s = useApp((x) => x.state);
  const p = s.providers[providerId];
  return (
    <div className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        {p.slots.map((sl) => (
          <Kpi key={sl} label={`${SLOT_LABEL[sl]} capacity`} value={p.capacity[sl] ?? 0} sub={`${p.guestCapacity[sl] ?? 0} reserved for guest meals`} />
        ))}
      </div>
      {p.slots.map((sl) => (
        <Panel key={sl} title={`${SLOT_LABEL[sl]} menu · next 7 days`} right={<Chip>rolling 7-day publish</Chip>}>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Day</th><th>Dish of the day</th><th>Variants offered</th></tr></thead>
              <tbody>
                {Array.from({ length: 7 }, (_, i) => addDays(today(s), i + 1)).map((d) => {
                  const day = s.menu[p.id]?.[sl]?.[dow(d)];
                  return (
                    <tr key={d} className="border-t border-line">
                      <td className="py-2 font-bold">{prettyDate(d)}</td>
                      <td>{day?.dish ?? <span className="text-ink-3">Not published</span>}</td>
                      <td className="text-xs text-ink-2">{day?.variantIds.map((id) => s.variants[id]?.name).join(", ")}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-[11px] text-ink-3">If you do not publish by Friday 8 PM, last week&rsquo;s template is used and students can skip free. Specials need a minimum quantity before the cutoff, otherwise students are offered compatible alternatives, never a silent swap.</p>
        </Panel>
      ))}
    </div>
  );
}

function Earnings({ providerId }: { providerId: string }) {
  const s = useApp((x) => x.state);
  const e = providerEarnings(s, providerId);
  const lines = s.settlements.filter((l) => l.providerId === providerId).slice(-14).reverse();
  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <Kpi label="Projected (not yet served)" value={inr(e.projectedNet)} sub="Planned, forecast and locked meals" tone="brand" />
        <Kpi label="Pending (T+2)" value={inr(e.pending)} sub="Served, payable in two days" />
        <Kpi label="Paid" value={inr(e.paid)} sub="Settled to your account" tone="good" />
        <Kpi label="Fees to Swiggy" value={inr(e.feesPaidToSwiggy)} sub="Usage-based, no monthly fee" />
      </div>
      <Panel title="Recent settlement lines">
        <table className="w-full text-left text-sm">
          <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1.5">Type</th><th className="text-right">Gross</th><th className="text-right">Fee</th><th className="text-right">Net</th><th>Payable</th><th>Status</th></tr></thead>
          <tbody>
            {lines.map((l) => (
              <tr key={l.id} className="border-t border-line">
                <td className="py-1.5 capitalize">{l.kind.replace(/_/g, " ")}</td>
                <td className="tabular text-right">{inr2(l.gross)}</td><td className="tabular text-right">{inr2(l.fee)}</td><td className="tabular text-right font-bold">{inr2(l.net)}</td>
                <td>{prettyDayMonth(l.eligibleOn)}</td>
                <td><Chip tone={settlementStatus(l, s.clock) === "paid" ? "good" : "warn"}>{settlementStatus(l, s.clock)}</Chip></td>
              </tr>
            ))}
            {lines.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-ink-3">Settlement lines appear as meals are served.</td></tr>}
          </tbody>
        </table>
      </Panel>
      <Panel title="Previous week (sample history)">
        <div className="grid grid-cols-7 gap-1.5">
          {e.history.map((h) => (
            <div key={h.date} className="rounded-xl bg-wash p-2 text-center">
              <div className="text-[10px] font-bold text-ink-3">{DOW_SHORT[dow(h.date)]} {h.date.slice(8)}</div>
              <div className="tabular text-sm font-extrabold">{inr(h.net)}</div>
              <div className="text-[10px] text-ink-3">{h.meals} meals</div>
            </div>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-ink-3">Sample data for illustration. Fee rates are illustrative pilot hypotheses, not Swiggy rates.</p>
      </Panel>
    </div>
  );
}
