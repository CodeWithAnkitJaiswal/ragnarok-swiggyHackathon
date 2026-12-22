"use client";

import clsx from "clsx";
import { useMemo, useState } from "react";
import DashShell from "@/components/dash/Shell";
import { BatchPanel, ClassChip, ClockControls, EventFeed, Kpi, OfferTable, Panel } from "@/components/dash/panels";
import { Button, Chip, inr, inr2, toast } from "@/components/ui";
import { useApp } from "@/store/app";
import {
  CLASS_LABEL,
  DEFAULT_CONFIG,
  DEFAULT_SHOCKS,
  ILLUSTRATIVE_LABEL,
  POLICY_LABEL,
  SLOT_LABEL,
  accounting,
  activationThresholdCalc,
  addDays,
  batchBoard,
  classifyBatch,
  cloneConfig,
  contributionPerMeal,
  feeModelComparison,
  offerRows,
  opsSummary,
  probabilityTable,
  providerPerformance,
  providerRoi,
  scenarios,
  sensitivity,
  setOfferStatus,
  shockTable,
  simulate,
  today,
  updateConfig,
  type Config,
  type DeliveryPolicy,
  type Slot,
} from "@/domain";

const TABS = [
  { key: "overview", label: "Overview" },
  { key: "batches", label: "Delivery batches" },
  { key: "clusters", label: "Clusters" },
  { key: "providers", label: "Kitchen performance" },
  { key: "economics", label: "Unit economics" },
  { key: "scenarios", label: "Density scenarios" },
  { key: "config", label: "Assumptions" },
];

export default function OpsDashboard() {
  const s = useApp((x) => x.state);
  const [tab, setTab] = useState("overview");
  const ops = useMemo(() => opsSummary(s), [s]);
  const tmr = addDays(today(s), 1);

  return (
    <DashShell title="MealPass Operations" subtitle="Swiggy city operations · demand, delivery density and kitchen quality (concept)" tabs={TABS} tab={tab} onTab={setTab}>
      {tab === "overview" && <Overview />}
      {tab === "batches" && <Batches date={tmr} />}
      {tab === "clusters" && <Clusters />}
      {tab === "providers" && <Providers />}
      {tab === "economics" && <Economics />}
      {tab === "scenarios" && <Scenarios />}
      {tab === "config" && <ConfigPanel />}
      <p className="mt-6 text-[11px] text-ink-3">{ILLUSTRATIVE_LABEL} {ops.activePasses} active sample passes.</p>
    </DashShell>
  );
}

function Overview() {
  const s = useApp((x) => x.state);
  const ops = useMemo(() => opsSummary(s), [s]);
  const tmr = addDays(today(s), 1);
  const batches = ["breakfast", "lunch", "dinner"].flatMap((sl) => batchBoard(s, tmr, sl as Slot)).filter((b) => b.kind === "swiggy");
  return (
    <div className="space-y-4">
      <Panel title="Demo clock"><ClockControls /></Panel>
      <div className="grid grid-cols-2 gap-3 md:grid-cols-4 xl:grid-cols-6">
        <Kpi label="Active passes" value={ops.activePasses} sub={`${ops.activeStudents} students`} />
        <Kpi label="Meals tomorrow" value={ops.mealsTomorrow} testId="ops-meals-tomorrow" tone="brand" sub="Excludes skipped" />
        <Kpi label="Skipped tomorrow" value={ops.skippedTomorrow} testId="ops-skipped-tomorrow" sub={`${Math.round((1 - ops.planToConfirm) * 100)}% of planned`} />
        <Kpi label="Swiggy runs tomorrow" value={ops.swiggyBatchesTomorrow} sub={`${ops.fallbackBatches} on fallback`} />
        <Kpi label="Delivery fee minus cost" value={inr(ops.projectedDeliveryMargin)} tone={ops.projectedDeliveryMargin >= 0 ? "good" : "bad"} sub="Before tech contribution" />
        <Kpi label="Net incl. tech contribution" value={inr(ops.projectedNetMargin)} tone={ops.projectedNetMargin >= 0 ? "good" : "bad"} sub={`Reserve draw ${inr(ops.reserveDrawProjected)}`} />
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-3 lg:col-span-2">
          <h2 className="text-sm font-extrabold">Tomorrow&rsquo;s Swiggy community runs</h2>
          {batches.map((b) => <BatchPanel key={b.key} b={b} compact />)}
          {batches.length === 0 && <p className="text-sm text-ink-3">No Swiggy runs planned for tomorrow.</p>}
        </div>
        <div className="space-y-4">
          <Panel title="Live activity"><EventFeed limit={10} /></Panel>
          <Panel title="Money in motion"><Money /></Panel>
        </div>
      </div>
    </div>
  );
}

function Money() {
  const s = useApp((x) => x.state);
  const a = accounting(s);
  const rows: [string, number][] = [
    ["Passes paid (all time)", a.paymentsReceived],
    ["Held as liability (not revenue)", a.deferredLiability],
    ["Served meals, gross", a.redeemedGross],
    ["Technology and other fees recognised", a.feesRecognised],
    ["Refunds issued", a.refundsIssued],
    ["Kitchen payable (T+2 pending)", a.providerPayablePending],
    ["Kitchen paid", a.providerPaid],
    ["Delivery fees charged", a.deliveryFeesCharged],
  ];
  return (
    <ul className="space-y-1.5 text-sm">
      {rows.map(([l, v]) => <li key={l} className="flex justify-between"><span className="text-ink-2">{l}</span><b className="tabular">{inr(v)}</b></li>)}
      <li className="pt-1 text-[11px] text-ink-3">Prepayments are liabilities until meals are served. Tax treatment is unverified [U].</li>
    </ul>
  );
}

function Batches({ date }: { date: string }) {
  const s = useApp((x) => x.state);
  const rows = ["breakfast", "lunch", "dinner"].flatMap((sl) => batchBoard(s, date, sl as Slot));
  return (
    <div className="space-y-3">
      <p className="max-w-3xl text-sm text-ink-2">Each row is a delivery group for one kitchen, drop-point cluster and meal on {date}. The class tells you who pays for the run: delivery fees, the technology-fee contribution, the Delivery Variance Reserve, or the mess itself.</p>
      <div className="grid gap-4 lg:grid-cols-2">{rows.map((b) => <BatchPanel key={b.key} b={b} />)}</div>
      {rows.length === 0 && <p className="text-sm text-ink-3">No delivery groups.</p>}
    </div>
  );
}

function Clusters() {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  return (
    <div className="space-y-4">
      <Panel title="Cluster eligibility (set before purchase)">
        <OfferTable rows={offerRows(s)} onStatus={(id, status) => { const r = run((st) => setOfferStatus(st, { offerId: id, status })); if (r.ok) toast("Status updated.", "good"); }} />
        <p className="mt-3 text-xs text-ink-3">Delivery plans are sold only while a cluster is <b>Live</b>. Below {Math.round(s.config.watchRatio * 100)}% of the threshold a cluster moves to <b>Watch</b>: new sales pause, existing students keep their promise through the fallback ladder. The threshold ({s.config.activationThreshold}) is a configurable pilot default, not a validated number.</p>
      </Panel>
    </div>
  );
}

function Providers() {
  const s = useApp((x) => x.state);
  const rows = providerPerformance(s);
  return (
    <Panel title="Kitchen performance">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-2">Kitchen</th><th>Rating (sample)</th><th>Active passes</th><th>Meals served</th><th>Fault cancellations</th><th>Fulfilment</th><th>Plan to confirm</th></tr></thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.providerId} className="border-t border-line">
              <td className="py-2 font-bold">{r.name}</td><td>★ {r.rating}</td><td className="tabular">{r.activePasses}</td><td className="tabular">{r.redeemed7d}</td>
              <td className="tabular">{r.cancelledFault}</td>
              <td><Chip tone={r.fulfilmentRate >= 0.97 ? "good" : "warn"}>{(r.fulfilmentRate * 100).toFixed(0)}%</Chip></td>
              <td className="tabular">{(r.planToConfirm * 100).toFixed(0)}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Panel>
  );
}

function Economics() {
  const s = useApp((x) => x.state);
  const cfg = s.config;
  const rows = contributionPerMeal(cfg);
  const sc = scenarios(cfg);
  const sens = sensitivity(cfg);
  const fee = feeModelComparison(cfg);
  const roi = providerRoi(cfg);
  const classes = [5, 6, 7, 8, 9, 10, 12, 14, 18, 24].map((n) => ({ n, e: classifyBatch(n, cfg) }));
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">{ILLUSTRATIVE_LABEL} Everything below is computed from the Assumptions tab.</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Contribution per meal to Swiggy">
          <table className="w-full text-sm"><tbody>
            {rows.map((r) => (
              <tr key={r.mode} className="border-t border-line first:border-0"><td className="py-1.5">{r.mode}<div className="text-[10px] text-ink-3">{r.note}</div></td><td className={clsx("tabular text-right font-bold", r.contribution < 0 ? "text-bad" : "text-good")}>{inr2(r.contribution)}</td></tr>
            ))}
          </tbody></table>
          <p className="mt-2 text-[11px] text-ink-3">Excludes tax, CAC and fixed costs.</p>
        </Panel>
        <Panel title={`Delivery classes at ${inr(cfg.runCost)} per run, ${inr(cfg.deliveryFee)} fee, cap ${cfg.carryCap}`}>
          <table className="w-full text-sm">
            <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left">Meals</th><th className="text-right">Fee − cost</th><th className="text-right">Net</th><th className="pl-3 text-left">Class</th></tr></thead>
            <tbody>
              {classes.map(({ n, e }) => (
                <tr key={n} className="border-t border-line"><td className="py-1.5 font-bold">{n}</td><td className="tabular text-right">{inr(e.deliveryMargin)}</td><td className={clsx("tabular text-right font-bold", e.netMargin < 0 ? "text-bad" : "text-good")}>{inr2(e.netMargin)}</td><td className="pl-3"><ClassChip cls={e.cls} /></td></tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[11px] text-ink-3">Fee-only break-even is {Math.ceil(cfg.runCost / cfg.deliveryFee - 1e-9)} meals. Above {cfg.carryCap}, extra meals go to the cheapest of mess stipend, doorstep or a second run.</p>
        </Panel>
      </div>

      <Panel title="Per subscriber-month scenarios">
        <table className="w-full text-sm">
          <thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left" /><th className="text-right">Conservative</th><th className="text-right">Realistic</th><th className="text-right">Optimistic</th></tr></thead>
          <tbody>
            {([
              ["Contribution per meal", (x: typeof sc[0]) => inr2(x.contributionPerMeal)],
              ["Contribution per subscriber-month", (x: typeof sc[0]) => inr(x.contributionPerSubMonth)],
              ["Expected lifetime (months)", (x: typeof sc[0]) => x.lifetimeMonths.toFixed(1)],
              ["Recurring LTV", (x: typeof sc[0]) => inr(x.ltv)],
              ["LTV/CAC, Swiggy-acquired (incl. first-plan fee)", (x: typeof sc[0]) => x.ltvCacSwiggy.toFixed(2)],
              ["LTV/CAC, provider-brought", (x: typeof sc[0]) => x.ltvCacProvider.toFixed(2)],
              [`Break-even subscribers per city (${inr(cfg.cityOverheadPerMonth)}/month overhead)`, (x: typeof sc[0]) => Math.round(x.breakEvenSubscribers).toLocaleString("en-IN")],
            ] as const).map(([label, f]) => (
              <tr key={label} className="border-t border-line"><td className="py-1.5">{label}</td>{sc.map((x) => <td key={x.key} className="tabular text-right font-bold">{f(x)}</td>)}</tr>
            ))}
          </tbody>
        </table>
        <p className="mt-2 text-xs text-ink-2">This is a thin-margin infrastructure product. The case rests on meal frequency, retention and Tier-2 supply, not per-meal profit. Under conservative assumptions, Swiggy-acquired customers do not pay back.</p>
      </Panel>

      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Sensitivity (realistic contribution per subscriber-month)">
          <table className="w-full text-sm"><thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left">Input</th><th className="text-right">Low case</th><th className="text-right">Base</th><th className="text-right">High case</th></tr></thead>
            <tbody>{sens.map((r) => (
              <tr key={r.variable} className="border-t border-line"><td className="py-1.5">{r.variable}</td><td className="tabular text-right">{inr(r.low.value)} <span className="text-[10px] text-ink-3">({r.low.label})</span></td><td className="tabular text-right font-bold">{inr(r.base)}</td><td className="tabular text-right">{inr(r.high.value)} <span className="text-[10px] text-ink-3">({r.high.label})</span></td></tr>
            ))}</tbody></table>
        </Panel>
        <Panel title="Provider fee models (26-meal plans)">
          <table className="w-full text-sm"><thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left">Provider size</th><th className="text-right">Usage {(cfg.techFeePct * 100).toFixed(1)}%</th><th className="text-right">Flat ₹999</th><th className="text-right">₹60 per sub</th></tr></thead>
            <tbody>{fee.map((r) => (
              <tr key={r.subs} className="border-t border-line"><td className="py-1.5 font-bold">{r.subs} subscribers</td>
                {[r.perMeal, r.flat, r.perSub].map((x, i) => <td key={i} className={clsx("tabular text-right", x.net < 0 && "text-bad")}>{inr(x.fee)} <span className="text-[10px]">(net {inr(x.net)})</span></td>)}</tr>
            ))}</tbody></table>
          <p className="mt-2 text-[11px] text-ink-3">Net = fee minus {inr2(cfg.variableCostPerMeal)} variable cost per meal. Only usage-based pricing covers cost at every size.</p>
          <p className="mt-2 text-xs text-ink-2">Provider ROI: a 50-subscriber mess pays {inr(roi.monthlyFee)} a month and needs about {roi.neededWithSavings.toFixed(0)} to {roi.neededNoSavings.toFixed(0)} incremental subscribers to break even (assumes {(roi.marginAssumed * 100).toFixed(0)}% margin).</p>
        </Panel>
      </div>
    </div>
  );
}

function Scenarios() {
  const s = useApp((x) => x.state);
  const cfg = s.config;
  const [S, setS] = useState(14);
  const [q, setQ] = useState(0.7);
  const [policy, setPolicy] = useState<DeliveryPolicy>("adaptive_provider_fallback");
  const [calc, setCalc] = useState({ runCost: cfg.runCost, fee: cfg.deliveryFee, q: 0.7, tolerance: 2, epsilon: 0.05 });
  const probs = probabilityTable(cfg, [12, 14, 16], [0.6, 0.7, 0.8]);
  const shocks = shockTable(S, cfg);
  const sim = useMemo(() => simulate({ S, days: 2000, seed: 7, policy, shocks: DEFAULT_SHOCKS }, cfg), [S, policy, cfg]);
  const thr = activationThresholdCalc({ ...calc, cap: cfg.carryCap, reserveFloor: cfg.reserveFloor });
  void q;
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">The {cfg.activationThreshold}-subscriber activation threshold is a configurable pilot default. It is not validated. Use the calculator to see how it moves with run cost, fee and confirmation rate. Confirmations are not independent: holidays, exams, festivals and breaks move everyone together.</div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Chance a batch is small (independent confirmations)">
          <table className="w-full text-sm"><thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left">Subscribers</th><th className="text-left">Confirm</th><th className="text-right">&lt; {cfg.reserveFloor}</th><th className="text-right">&lt; fee-only</th><th className="text-right">&gt; cap</th></tr></thead>
            <tbody>{probs.map((r) => (
              <tr key={`${r.S}-${r.q}`} className="border-t border-line"><td className="py-1">{r.S}</td><td>{Math.round(r.q * 100)}%</td><td className="tabular text-right">{(r.belowReserveFloor * 100).toFixed(2)}%</td><td className="tabular text-right">{(r.belowFeeOnly * 100).toFixed(1)}%</td><td className="tabular text-right">{(r.aboveCap * 100).toFixed(1)}%</td></tr>
            ))}</tbody></table>
        </Panel>
        <Panel title="Activation threshold calculator">
          <div className="grid grid-cols-2 gap-2 text-sm">
            {([["Run cost ₹", "runCost", 10], ["Delivery fee ₹", "fee", 1], ["Confirm rate", "q", 0.05], ["Tolerated shortfall ₹/meal", "tolerance", 1], ["Max risk of small batch", "epsilon", 0.01]] as const).map(([label, key, step]) => (
              <label key={key} className="flex flex-col gap-1 text-[11px] font-bold text-ink-3">{label}
                <input type="number" step={step} value={calc[key]} onChange={(e) => setCalc({ ...calc, [key]: Number(e.target.value) })} className="rounded-lg border border-line px-2 py-1.5 text-sm font-semibold text-ink" />
              </label>
            ))}
          </div>
          <div className="mt-3 grid grid-cols-3 gap-2 text-center text-sm">
            <div className="rounded-xl bg-wash p-2"><div className="text-[10px] font-bold uppercase text-ink-3">Fee-only</div><div className="text-xl font-extrabold">{thr.feeOnly}</div></div>
            <div className="rounded-xl bg-wash p-2"><div className="text-[10px] font-bold uppercase text-ink-3">With tolerance</div><div className="text-xl font-extrabold">{thr.withTolerance}</div></div>
            <div className="rounded-xl bg-swiggy-50 p-2"><div className="text-[10px] font-bold uppercase text-swiggy-700">Suggested</div><div className="text-xl font-extrabold text-swiggy" data-testid="suggested-threshold">{thr.recommended}</div></div>
          </div>
          {thr.capacityNote && <p className="mt-2 text-xs text-warn">{thr.capacityNote}</p>}
        </Panel>
      </div>

      <Panel title={`Correlated demand shocks for ${S} subscribers`} right={<input type="range" min={8} max={24} value={S} onChange={(e) => setS(Number(e.target.value))} aria-label="Subscribers" />}>
        <table className="w-full text-sm"><thead className="text-[11px] uppercase text-ink-3"><tr><th className="py-1 text-left">Period</th><th className="text-right">Weight</th><th className="text-right">Confirm</th><th className="text-right">Always run Swiggy</th><th className="text-right">Run above floor, else mess</th></tr></thead>
          <tbody>
            {shocks.rows.map((r) => (
              <tr key={r.label} className="border-t border-line"><td className="py-1.5">{r.label}</td><td className="tabular text-right">{Math.round(r.weight * 100)}%</td><td className="tabular text-right">{Math.round(r.q * 100)}%</td><td className={clsx("tabular text-right font-bold", r.always < 0 && "text-bad")}>{inr2(r.always)}</td><td className={clsx("tabular text-right font-bold", r.adaptive < 0 && "text-bad")}>{inr2(r.adaptive)}</td></tr>
            ))}
            <tr className="border-t-2 border-line font-extrabold"><td className="py-1.5">Weighted year, per cluster-day</td><td /><td /><td className={clsx("tabular text-right", shocks.weightedAlways < 0 && "text-bad")}>{inr2(shocks.weightedAlways)}</td><td className="tabular text-right">{inr2(shocks.weightedAdaptive)}</td></tr>
          </tbody></table>
        <p className="mt-2 text-[11px] text-ink-3">Delivery fees minus delivery cost, excluding technology-fee contribution. Seeded Monte Carlo (2,000 days) below uses the same shocks.</p>
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
          <select value={policy} onChange={(e) => setPolicy(e.target.value as DeliveryPolicy)} className="rounded-lg border border-line px-2 py-1.5 text-xs font-semibold">
            {(Object.keys(POLICY_LABEL) as DeliveryPolicy[]).map((p) => <option key={p} value={p}>{POLICY_LABEL[p]}</option>)}
          </select>
          <Chip>mean {inr2(sim.meanMargin)}/day</Chip><Chip>mean meals {sim.meanConfirmed.toFixed(1)}</Chip><Chip tone="warn">below floor {(sim.shareBelowFloor * 100).toFixed(1)}% of days</Chip><Chip tone="bad">worst day {inr(sim.worstDay)}</Chip><Chip>reserve draw {inr(sim.reserveDraw)}</Chip>
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5 text-[11px]">
          {(Object.entries(sim.classShare) as [keyof typeof CLASS_LABEL, number][]).filter(([, v]) => v > 0).map(([k, v]) => <Chip key={k}>{CLASS_LABEL[k]}: {(v * 100).toFixed(0)}%</Chip>)}
        </div>
      </Panel>
    </div>
  );
}

const FIELDS: { key: string; label: string; get: (c: Config) => number; set: (c: Config, v: number) => void; step?: number }[] = [
  { key: "basePrice", label: "Base meal price ₹", get: (c) => c.basePrice, set: (c, v) => { c.basePrice = v; } },
  { key: "techFeePct", label: "Technology fee %", get: (c) => c.techFeePct * 100, set: (c, v) => { c.techFeePct = v / 100; }, step: 0.5 },
  { key: "firstPlanFeePct", label: "First-plan acquisition %", get: (c) => c.firstPlanFeePct * 100, set: (c, v) => { c.firstPlanFeePct = v / 100; } },
  { key: "firstPlanFeeCap", label: "First-plan cap ₹", get: (c) => c.firstPlanFeeCap, set: (c, v) => { c.firstPlanFeeCap = v; } },
  { key: "guestFeePct", label: "Guest-meal fee %", get: (c) => c.guestFeePct * 100, set: (c, v) => { c.guestFeePct = v / 100; } },
  { key: "deliveryFee", label: "Community delivery fee ₹", get: (c) => c.deliveryFee, set: (c, v) => { c.deliveryFee = v; } },
  { key: "runCost", label: "Swiggy run cost ₹", get: (c) => c.runCost, set: (c, v) => { c.runCost = v; } },
  { key: "carryCap", label: "Rider carry cap (meals)", get: (c) => c.carryCap, set: (c, v) => { c.carryCap = v; } },
  { key: "activationThreshold", label: "Activation threshold (pilot default)", get: (c) => c.activationThreshold, set: (c, v) => { c.activationThreshold = v; } },
  { key: "providerStipend", label: "Mess fallback stipend ₹/meal", get: (c) => c.providerStipend, set: (c, v) => { c.providerStipend = v; } },
  { key: "doorstepCost", label: "Doorstep cost ₹", get: (c) => c.doorstepCost, set: (c, v) => { c.doorstepCost = v; } },
  { key: "variableCostPerMeal", label: "Variable cost per meal ₹", get: (c) => c.variableCostPerMeal, set: (c, v) => { c.variableCostPerMeal = v; }, step: 0.1 },
  { key: "reserveFloor", label: "Reserve-funded floor (meals)", get: (c) => c.reserveFloor, set: (c, v) => { c.reserveFloor = v; } },
  { key: "cityOverheadPerMonth", label: "City overhead ₹/month", get: (c) => c.cityOverheadPerMonth, set: (c, v) => { c.cityOverheadPerMonth = v; } },
];

function ConfigPanel() {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const [draft, setDraft] = useState<Config>(() => cloneConfig(s.config));
  const save = () => {
    const r = run((st) => updateConfig(st, draft));
    toast(r.ok ? "Assumptions saved. All outputs recalculated." : r.error.message, r.ok ? "good" : "bad");
  };
  const setLadderPrice = (i: number, v: number) => {
    const c = cloneConfig(draft);
    c.ladder[i].unitPrice = v;
    setDraft(c);
  };
  return (
    <div className="space-y-4">
      <div className="rounded-2xl bg-amber-50 p-3 text-xs text-amber-900">{ILLUSTRATIVE_LABEL} These are pilot hypotheses. They are not verified Swiggy commercial rates.</div>
      <Panel title="Commercial and delivery assumptions" right={<div className="flex gap-2"><Button size="sm" variant="secondary" onClick={() => setDraft(cloneConfig(DEFAULT_CONFIG))}>Defaults</Button><Button size="sm" onClick={save} data-testid="save-config">Save and recalculate</Button></div>}>
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {FIELDS.map((f) => (
            <label key={f.key} className="flex flex-col gap-1 text-[11px] font-bold text-ink-3">{f.label}
              <input type="number" step={f.step ?? 1} value={Number(f.get(draft).toFixed(2))} onChange={(e) => { const c = cloneConfig(draft); f.set(c, Number(e.target.value)); setDraft(c); }} className="rounded-lg border border-line px-2 py-1.5 text-sm font-semibold text-ink" data-testid={`cfg-${f.key}`} />
            </label>
          ))}
        </div>
      </Panel>
      <Panel title="Price ladder (validated on save)">
        <div className="grid grid-cols-5 gap-2">
          {draft.ladder.map((t, i) => (
            <label key={t.size} className="flex flex-col gap-1 text-[11px] font-bold text-ink-3">{t.size} meals · {t.validityDays} days
              <input type="number" value={t.unitPrice} onChange={(e) => setLadderPrice(i, Number(e.target.value))} className="rounded-lg border border-line px-2 py-1.5 text-sm font-semibold text-ink" />
              <span className="text-[10px] font-semibold">{inr(t.size * t.unitPrice)} total</span>
            </label>
          ))}
        </div>
        <p className="mt-2 text-[11px] text-ink-3">A ladder is rejected if unit prices rise with size, totals do not increase, or one more consumed meal could lower the charge.</p>
      </Panel>
      <p className="text-xs text-ink-3">Slot labels: {Object.values(SLOT_LABEL).join(", ")}.</p>
    </div>
  );
}
