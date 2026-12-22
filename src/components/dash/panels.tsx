"use client";

import clsx from "clsx";
import { Clock, FastForward, RotateCcw, Truck } from "lucide-react";
import { type ReactNode } from "react";
import { useApp } from "@/store/app";
import { Button, Chip, Delta, inr, inr2, toast } from "@/components/ui";
import {
  CLASS_HELP,
  CLASS_LABEL,
  DOW_SHORT,
  MODE_LABEL,
  SLOT_LABEL,
  advanceClock,
  dayDiff,
  dow,
  dateOf,
  addMinutes,
  addDays,
  isBefore,
  prettyDayMonth,
  prettyTime,
  windowFor,
  type AppState,
  type BatchRow,
  type OfferRow,
  parseTs,
  fmtTs,
  type Ts,
} from "@/domain";

export function Kpi({ label, value, sub, tone = "neutral", testId }: { label: string; value: ReactNode; sub?: ReactNode; tone?: "neutral" | "good" | "warn" | "bad" | "brand"; testId?: string }) {
  const c = { neutral: "text-ink", good: "text-good", warn: "text-warn", bad: "text-bad", brand: "text-swiggy" }[tone];
  return (
    <div className="rounded-2xl bg-white p-4 shadow-card">
      <div className="text-[11px] font-bold uppercase tracking-wide text-ink-3">{label}</div>
      <div className={clsx("tabular mt-1 text-3xl font-extrabold leading-none", c)} data-testid={testId}>{value}</div>
      {sub && <div className="mt-1.5 text-xs text-ink-3">{sub}</div>}
    </div>
  );
}

export function Panel({ title, right, children, className }: { title: string; right?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={clsx("rounded-2xl bg-white p-4 shadow-card", className)}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-extrabold tracking-tight text-ink">{title}</h2>
        {right}
      </div>
      {children}
    </section>
  );
}

const CLASS_TONE: Record<string, "good" | "info" | "warn" | "brand" | "neutral"> = {
  fee_only: "good",
  contribution_supported: "info",
  reserve_funded: "warn",
  provider_managed: "brand",
  none: "neutral",
};

export function ClassChip({ cls }: { cls: keyof typeof CLASS_LABEL }) {
  return <Chip tone={CLASS_TONE[cls]}>{CLASS_LABEL[cls]}</Chip>;
}

export function BatchPanel({ b, compact }: { b: BatchRow; compact?: boolean }) {
  const e = b.econ;
  const pct = Math.min(100, (b.projected / Math.max(1, b.threshold)) * 100);
  return (
    <div className="rounded-2xl border border-line bg-white p-4" data-testid={`batch-${b.providerId}-${b.slot}-${b.kind}`}>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <div className="flex items-center gap-2 text-sm font-extrabold">
            <Truck size={15} className="text-swiggy" /> {b.providerName} · {SLOT_LABEL[b.slot]}
            <Chip tone={b.kind === "swiggy" ? "brand" : "neutral"}>{b.kind === "swiggy" ? "Swiggy community run" : "Mess-managed"}</Chip>
          </div>
          <div className="mt-0.5 text-xs text-ink-3">{b.clusterName} · dispatch {prettyTime(b.dispatchAt)} · {b.dropPoints.map((d) => `${d.name} (${d.count})`).join(", ")}</div>
        </div>
        <ClassChip cls={e.cls} />
      </div>

      <div className="mt-3 grid grid-cols-[auto_1fr] items-center gap-4">
        <div className="text-center">
          <div className="tabular text-5xl font-extrabold leading-none text-ink" data-testid="batch-projected">{b.projected}</div>
          <div className="mt-1 text-[11px] font-bold uppercase text-ink-3">meals</div>
        </div>
        <div>
          <div className="flex justify-between text-[11px] font-semibold text-ink-3">
            <span>{b.locked} locked · {b.planned} planned or forecast</span>
            <span>activation threshold {b.threshold}</span>
          </div>
          <div className="mt-1 h-2.5 overflow-hidden rounded-full bg-line">
            <div className="h-full bg-swiggy-300" style={{ width: `${pct}%` }} />
          </div>
          <div className="mt-1 text-[11px] text-ink-3">
            Expected final {b.expectedFinal.toFixed(1)} · chance of fewer than 7 meals {(b.pBelowFloor * 100).toFixed(1)}%
          </div>
        </div>
      </div>

      {!compact && (
        <>
          <div className="tabular mt-3 grid grid-cols-2 gap-2 sm:grid-cols-5">
            <Mini label="Delivery fees" v={inr(e.feeRevenue)} />
            <Mini label="Delivery cost" v={inr(e.deliveryCost)} />
            <Mini label="Fee minus cost" v={inr(e.deliveryMargin)} tone={e.deliveryMargin >= 0 ? "good" : "bad"} />
            <Mini label="Tech contribution" v={inr2(e.techContribution)} />
            <Mini label="Net" v={inr2(e.netMargin)} tone={e.netMargin >= 0 ? "good" : "bad"} />
          </div>
          <p className="mt-2 text-xs text-ink-2"><b>{CLASS_LABEL[e.cls]}:</b> {CLASS_HELP[e.cls]}</p>
          {e.runs.length > 0 && (
            <p className="mt-1 text-xs text-ink-3">
              Plan: {e.runs.map((r, i) => `run ${i + 1}: ${r.meals} meals (${inr(r.cost)})`).join(" · ")}
              {e.overflow ? ` · overflow: ${e.overflow.choice.replace("_", " ")}` : ""}
            </p>
          )}
          {e.notes.map((n) => (
            <p key={n} className="mt-1 text-xs text-ink-3">{n}</p>
          ))}
          <p className="mt-2 rounded-lg bg-wash px-2.5 py-1.5 text-[11px] text-ink-2">
            Students pay a locked {inr(10)} fee per delivered meal. It never rises when others skip. Shortfalls come from the Delivery Variance Reserve.
          </p>
        </>
      )}
    </div>
  );
}

function Mini({ label, v, tone }: { label: string; v: string; tone?: "good" | "bad" }) {
  return (
    <div className="rounded-xl bg-wash px-2.5 py-1.5">
      <div className="text-[10px] font-bold uppercase text-ink-3">{label}</div>
      <div className={clsx("text-sm font-extrabold", tone === "good" && "text-good", tone === "bad" && "text-bad")}>{v}</div>
    </div>
  );
}

export function OfferTable({ rows, onStatus }: { rows: OfferRow[]; onStatus?: (id: string, status: "live" | "watch" | "closed_to_new" | "dormant") => void }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-sm">
        <thead className="text-[11px] uppercase text-ink-3">
          <tr><th className="py-2">Cluster</th><th>Mess</th><th>Meal</th><th>Committed</th><th>Status</th>{onStatus && <th />}</tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const pct = Math.min(100, (r.committed / r.threshold) * 100);
            return (
              <tr key={r.offer.id} className="border-t border-line" data-testid={`offer-${r.offer.id}`}>
                <td className="py-2.5 font-bold">{r.clusterName}</td>
                <td>{r.providerName}</td>
                <td className="capitalize">{r.offer.slot}</td>
                <td className="min-w-[150px]">
                  <div className="tabular text-xs font-bold">{r.committed} / {r.threshold}</div>
                  <div className="mt-1 h-1.5 w-32 overflow-hidden rounded-full bg-line"><div className={clsx("h-full", r.offer.status === "live" ? "bg-good" : r.offer.status === "watch" ? "bg-warn" : "bg-swiggy-300")} style={{ width: `${pct}%` }} /></div>
                </td>
                <td><Chip tone={r.offer.status === "live" ? "good" : r.offer.status === "watch" ? "warn" : r.offer.status === "waitlist" ? "info" : "neutral"}>{r.offer.status.replace(/_/g, " ")}</Chip></td>
                {onStatus && (
                  <td className="text-right">
                    <select aria-label="Set status" className="rounded-lg border border-line bg-white px-2 py-1 text-xs" value="" onChange={(e) => e.target.value && onStatus(r.offer.id, e.target.value as never)}>
                      <option value="">Set…</option><option value="live">Live</option><option value="watch">Watch</option><option value="closed_to_new">Closed to new</option><option value="dormant">Dormant (break)</option>
                    </select>
                  </td>
                )}
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

// ---------------------------------------------------------------------------
// Demo clock controls and effects log
// ---------------------------------------------------------------------------

export function prettyClock(ts: Ts) {
  return `${DOW_SHORT[dow(dateOf(ts))]} ${prettyDayMonth(dateOf(ts))} · ${prettyTime(ts)}`;
}

/** Next meaningful instant after the current clock: a cutoff, prep start, dispatch, delivery or window end. */
export function nextMilestone(s: AppState): { at: Ts; label: string } | null {
  let best: { at: Ts; label: string } | null = null;
  const consider = (at: Ts, label: string) => {
    if (!isBefore(s.clock, at)) return;
    if (!best || isBefore(at, best.at)) best = { at, label };
  };
  for (const m of Object.values(s.meals)) {
    if (["skipped", "cancelled", "refunded", "redeemed"].includes(m.status)) continue;
    const w = windowFor(s.config, m.date, m.slot);
    const slot = SLOT_LABEL[m.slot];
    if (m.status === "planned" || m.status === "forecast") consider(m.cutoffAt, `${slot} cutoff`);
    if (m.status === "locked") consider(w.prepStart, `${slot} preparation starts`);
    if (m.status === "preparing") consider(w.dispatch, `${slot} dispatch`);
    if (m.status === "dispatched") consider(w.deliverBy, `${slot} delivered`);
    if (m.status === "delivered") consider(addMinutes(w.deliverBy, 120), `${slot} auto-redeem`);
  }
  return best;
}

export function ClockControls({ dense }: { dense?: boolean }) {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const reset = useApp((x) => x.reset);
  const next = nextMilestone(s);
  const jump = (to: Ts, label: string) => {
    const r = run((st) => advanceClock(st, to), { label });
    if (!r.ok) toast(r.error.message, "bad");
  };
  return (
    <div className={clsx("flex flex-wrap items-center gap-2", dense && "text-xs")} data-testid="clock-controls">
      <div className="flex items-center gap-2 rounded-xl bg-ink px-3 py-1.5 text-white" aria-live="polite">
        <Clock size={14} /> <span className="tabular text-sm font-bold" data-testid="clock">{prettyClock(s.clock)}</span>
      </div>
      {next && (
        <Button size="sm" variant="primary" onClick={() => jump(next.at, next.label)} data-testid="next-event">
          <FastForward size={13} /> {next.label}
        </Button>
      )}
      <Button size="sm" variant="secondary" onClick={() => jump(addMinutes(s.clock, 60), "+1 hour")}>+1h</Button>
      <Button size="sm" variant="secondary" onClick={() => jump(fmtTs(parseTs(s.clock) + 6 * 3600_000), "+6 hours")}>+6h</Button>
      <Button size="sm" variant="secondary" onClick={() => jump(`${addDays(dateOf(s.clock), 1)}T${s.clock.slice(11)}`, "+1 day")}>+1 day</Button>
      <Button size="sm" variant="secondary" onClick={() => jump(`${addDays(dateOf(s.clock), 3)}T09:00`, "Settle (T+2)")}>Settle (+3d)</Button>
      <Button size="sm" variant="danger" onClick={() => { reset(); toast("Demo data restored.", "good"); }} data-testid="reset-button">
        <RotateCcw size={13} /> Reset demo
      </Button>
    </div>
  );
}

export function EffectsPanel({ className }: { className?: string }) {
  const last = useApp((x) => x.lastEffect);
  const s = useApp((x) => x.state);
  if (!last) {
    return (
      <div className={clsx("rounded-2xl bg-white p-4 shadow-card", className)}>
        <h3 className="text-sm font-extrabold">What changed</h3>
        <p className="mt-1 text-xs text-ink-3">Skip tomorrow&rsquo;s lunch on the phone. Every number it touches will appear here, before and after.</p>
      </div>
    );
  }
  const b = last.before;
  const a = last.after;
  const provider = s.providers[last.ctx.providerId];
  const addon = last.ctx.addonId ? s.addonCatalog[last.ctx.addonId]?.name : undefined;
  return (
    <div className={clsx("rounded-2xl bg-white p-4 shadow-card", className)} data-testid="effects-panel">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold">What changed: {last.label}</h3>
        <Chip tone="good">live</Chip>
      </div>
      <div className="mt-3 space-y-2 text-sm">
        <Line label="Student: available credits"><Delta before={b.studentAvailable} after={a.studentAvailable} /></Line>
        <Line label="Student: planned meals"><Delta before={b.studentPlanned} after={a.studentPlanned} /></Line>
        <Line label={`${provider.name}: planned or forecast`}><Delta before={b.kitchenPlanned} after={a.kitchenPlanned} /></Line>
        <Line label={`${provider.name}: locked (binding)`}><Delta before={b.kitchenLocked} after={a.kitchenLocked} /></Line>
        {addon && <Line label={`${addon} prep quantity`}><Delta before={b.kitchenAddonQty} after={a.kitchenAddonQty} /></Line>}
        <Line label="Community batch (meals)"><Delta before={b.batchProjected} after={a.batchProjected} /></Line>
        <Line label="Batch class"><span className="text-xs font-bold">{b.batchClass.replace(/_/g, " ")} → {a.batchClass.replace(/_/g, " ")}</span></Line>
        <Line label="Projected provider earnings (day)"><span className="tabular text-sm font-bold"><span className="text-ink-3 line-through">{inr2(b.projectedEarnings)}</span> → {inr2(a.projectedEarnings)}</span></Line>
        <Line label="Ops: meals tomorrow"><Delta before={b.opsMealsTomorrow} after={a.opsMealsTomorrow} /></Line>
        <Line label="Ops: skipped tomorrow"><Delta before={b.opsSkippedTomorrow} after={a.opsSkippedTomorrow} /></Line>
      </div>
    </div>
  );
}

function Line({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-3 border-b border-line/60 pb-1.5 last:border-0">
      <span className="text-ink-2">{label}</span>
      {children}
    </div>
  );
}

export function EventFeed({ providerId, limit = 8 }: { providerId?: string; limit?: number }) {
  const s = useApp((x) => x.state);
  const items = [...s.events].filter((e) => !providerId || !e.providerId || e.providerId === providerId).reverse().slice(0, limit);
  return (
    <ul className="space-y-1.5 text-xs">
      {items.length === 0 && <li className="text-ink-3">No activity yet.</li>}
      {items.map((e) => (
        <li key={e.id} className="flex gap-2 rounded-lg bg-wash px-2.5 py-1.5">
          <span className="tabular shrink-0 font-bold text-ink-3">{e.ts.slice(11)}</span>
          <span className="text-ink-2">{e.text}</span>
        </li>
      ))}
    </ul>
  );
}

export const modeLabel = (m: string) => MODE_LABEL[m] ?? m;
export { dayDiff };
