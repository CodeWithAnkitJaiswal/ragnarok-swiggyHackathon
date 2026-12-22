"use client";

import clsx from "clsx";
import { Info } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, Chip, Sheet, inr, toast } from "@/components/ui";
import { EmptyState, Lnk, PageHeader, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import {
  SLOT_LABEL,
  allocateLots,
  cancelPass,
  coolingOffEligible,
  consumptionCharge,
  dayDiff,
  prettyDayMonth,
  passCredits,
  reconcilePass,
  refundTable,
  requestGrace,
  studentPasses,
  today,
  tierFor,
  type Pass,
} from "@/domain";

function PassCredits({ pass }: { pass: Pass }) {
  const { s } = useStudent();
  const run = useApp((x) => x.run);
  const [sheet, setSheet] = useState(false);
  const lot = pass.lots[0];
  const c = passCredits(s, pass);
  const alloc = allocateLots(s, pass);
  const consumed = alloc.reduce((a, x) => a + x.consumed, 0);
  const [k, setK] = useState(Math.max(consumed, Math.min(lot.size, consumed + c.planned)));
  const paid = pass.lots.reduce((a, l) => a + l.paid, 0);
  const charge = consumptionCharge(lot.ladder, lot.paid, k, 0);
  const tier = tierFor(lot.ladder, k);
  const refund = Math.max(0, lot.paid - charge);
  const rows = refundTable(lot.ladder, lot.size, lot.paid);
  const cool = coolingOffEligible(s, pass);
  const preview = useMemo(() => (sheet ? cancelPass(s, { passId: pass.id }) : null), [sheet, s, pass.id]);
  const left = dayDiff(today(s), pass.endDate);
  const rec = reconcilePass(s, pass);
  const provider = s.providers[pass.providerId];

  return (
    <section className="rounded-3xl bg-white p-4 shadow-card" data-testid={`credits-${pass.slot}`}>
      <div className="flex items-start justify-between">
        <div>
          <div className="text-[11px] font-bold uppercase text-ink-3">{SLOT_LABEL[pass.slot]} · {provider.name}</div>
          <div className="text-lg font-extrabold">{lot.size} meals at {inr(lot.unitPrice)} = {inr(paid)}</div>
          <div className="text-xs text-ink-3">Valid till {prettyDayMonth(pass.endDate)} ({left} days left)</div>
        </div>
        <Chip tone={pass.status === "active" ? "good" : "neutral"}>{pass.status.replace("_", " ")}</Chip>
      </div>

      <div className="mt-3 grid grid-cols-4 gap-1.5 text-center text-[11px] font-semibold">
        <div className="rounded-xl bg-emerald-50 py-1.5 text-emerald-800"><div className="text-base font-extrabold">{c.available}</div>Available</div>
        <div className="rounded-xl bg-swiggy-50 py-1.5 text-swiggy-700"><div className="text-base font-extrabold">{c.planned}</div>Planned</div>
        <div className="rounded-xl bg-orange-50 py-1.5 text-orange-800"><div className="text-base font-extrabold">{c.locked}</div>Confirmed</div>
        <div className="rounded-xl bg-slate-100 py-1.5 text-slate-700"><div className="text-base font-extrabold">{c.redeemed}</div>Eaten</div>
      </div>

      {pass.status === "active" && (
        <>
          <div className="mt-4 rounded-2xl bg-wash p-3">
            <div className="flex items-center justify-between text-sm font-extrabold">
              <span>Refund calculator</span>
              <span className="tabular text-swiggy">{k} meals eaten</span>
            </div>
            <input type="range" min={0} max={lot.size} value={k} onChange={(e) => setK(Number(e.target.value))} className="mt-2 w-full accent-[var(--color-swiggy)]" aria-label="Meals you will have eaten" data-testid="refund-slider" />
            <div className="mt-2 grid grid-cols-3 gap-2 text-center text-xs">
              <div className="rounded-xl bg-white p-2"><div className="text-ink-3">Rate used</div><div className="text-base font-extrabold">{inr(tier.unitPrice)}</div><div className="text-[10px] text-ink-3">{tier.size}-meal plan</div></div>
              <div className="rounded-xl bg-white p-2"><div className="text-ink-3">You pay</div><div className="tabular text-base font-extrabold" data-testid="charge">{inr(charge)}</div></div>
              <div className="rounded-xl bg-emerald-50 p-2"><div className="text-emerald-700">Refund</div><div className="tabular text-base font-extrabold text-emerald-800" data-testid="refund">{inr(refund)}</div></div>
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-2">
              Buy {lot.size}, use {k}? Your {k} meals are charged at the {tier.size}-meal rate ({inr(tier.unitPrice)}); the rest is refunded. Eating one more meal never lowers what you pay, and a refund is never negative.
            </p>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            {left <= 7 && !pass.graceUsed && (
              <Button size="sm" variant="secondary" onClick={() => {
                const r = run((st) => requestGrace(st, { passId: pass.id, key: `grace:${pass.id}` }));
                toast(r.ok ? `Extended to ${prettyDayMonth(r.data.endDate)}. One free extension per pass.` : r.error.message, r.ok ? "good" : "bad");
              }}>
                7-day grace extension
              </Button>
            )}
            <Button size="sm" variant="danger" onClick={() => setSheet(true)} data-testid="cancel-pass">
              {cool.eligible ? "Cancel (full refund)" : "Cancel pass"}
            </Button>
            <Lnk href="/mealpass/hold"><Button size="sm" variant="secondary">Holiday hold</Button></Lnk>
          </div>
          <p className="mt-2 flex gap-1.5 text-[11px] text-ink-3"><Info size={12} className="mt-0.5 shrink-0" /> You are never forced to renew. At the end of your validity, the refund above is paid to your original payment method.</p>
        </>
      )}

      {pass.closeSummary && (
        <div className="mt-3 rounded-2xl bg-wash p-3 text-xs" data-testid="close-summary">
          <div className="font-extrabold">Closed ({pass.closeSummary.kind.replace("_", " ")})</div>
          <div className="mt-1 tabular grid grid-cols-2 gap-y-0.5 text-ink-2">
            <span>Paid</span><b className="text-right">{inr(rec.paid)}</b>
            <span>Meals eaten at your lot price</span><b className="text-right">{inr(rec.consumedAtLotPrice)}</b>
            <span>Repricing true-up to the mess</span><b className="text-right">{inr(rec.trueUp)}</b>
            <span>Refunded to you</span><b className="text-right text-good">{inr(rec.refund)}</b>
          </div>
          <div className={clsx("mt-1 font-bold", rec.balanced ? "text-good" : "text-bad")}>{rec.balanced ? "Reconciled: paid = eaten + true-up + refund" : "Mismatch"}</div>
        </div>
      )}

      <details className="mt-3 text-xs">
        <summary className="cursor-pointer font-bold text-ink-2">Full refund table for this pass</summary>
        <div className="mt-2 max-h-52 overflow-y-auto rounded-xl border border-line">
          <table className="tabular w-full text-right text-[11px]">
            <thead className="sticky top-0 bg-white text-ink-3"><tr><th className="p-1.5 text-left">Eaten</th><th>Rate</th><th>You pay</th><th className="pr-2">Refund</th></tr></thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.consumed} className={clsx(r.consumed === k && "bg-swiggy-50 font-bold")}>
                  <td className="p-1.5 text-left">{r.consumed}</td><td>{inr(r.tier.unitPrice)}</td><td>{inr(r.charge)}</td><td className="pr-2">{inr(r.refund)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </details>

      <Sheet
        open={sheet}
        onClose={() => setSheet(false)}
        title="Cancel this pass?"
        footer={
          <div className="flex gap-2">
            <Button variant="secondary" className="flex-1" onClick={() => setSheet(false)}>Keep it</Button>
            <Button variant="danger" className="flex-1" onClick={() => {
              const r = run((st) => cancelPass(st, { passId: pass.id, key: `cancel:${pass.id}` }), { label: "Cancelled pass" });
              setSheet(false);
              toast(r.ok ? `Cancelled. ${inr(r.data.refund)} will be refunded.` : r.error.message, r.ok ? "good" : "bad");
            }}>Cancel pass</Button>
          </div>
        }
      >
        {preview?.result.ok && (
          <div className="space-y-2 text-sm">
            <p>{preview.result.data.kind === "cooling_off" ? "You are inside the 24-hour cooling-off window and no meal is confirmed yet, so you get a full refund." : "Confirmed meals count as eaten. The rest is repriced by the usage-based rule."}</p>
            <div className="tabular rounded-2xl bg-wash p-3 text-sm">
              <div className="flex justify-between"><span>Meals counted as eaten</span><b>{preview.result.data.consumed}</b></div>
              <div className="flex justify-between"><span>Charge</span><b>{inr(preview.result.data.consumptionCharge)}</b></div>
              <div className="flex justify-between text-good"><span>Refund</span><b>{inr(preview.result.data.refund)}</b></div>
            </div>
            <p className="text-xs text-ink-3">Planned meals that have not reached their cutoff are skipped. Add-ons for them are cancelled.</p>
          </div>
        )}
      </Sheet>
    </section>
  );
}

export default function Credits() {
  const { s, student } = useStudent();
  const passes = studentPasses(s, student.id, false).sort((a, b) => (a.status === "active" ? -1 : 1) - (b.status === "active" ? -1 : 1));
  const refunds = s.refunds.filter((r) => r.studentId === student.id);
  return (
    <div className="pb-6">
      <PageHeader title="Credits and refunds" sub="Pay for what you eat" />
      <div className="space-y-4 px-4 pt-4">
        {passes.length === 0 && <EmptyState title="No passes yet" body="Buy a pass to see your credits." />}
        {passes.map((p) => <PassCredits key={p.id} pass={p} />)}
        {refunds.length > 0 && (
          <section className="rounded-2xl bg-white p-3.5 shadow-card">
            <h3 className="text-sm font-extrabold">Refunds issued</h3>
            <div className="mt-2 space-y-1.5 text-xs">
              {refunds.map((r) => (
                <div key={r.id} className="flex justify-between"><span className="text-ink-2">{r.kind.replace(/_/g, " ")}{r.note ? ` · ${r.note}` : ""}</span><b className="tabular">{inr(r.amount)}</b></div>
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
