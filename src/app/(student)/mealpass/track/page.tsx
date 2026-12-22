"use client";

import clsx from "clsx";
import { CheckCircle2, Circle, QrCode, ScanLine, Truck } from "lucide-react";
import { Button, Chip, FoodImage, McpChip, toast } from "@/components/ui";
import { EmptyState, PageHeader, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import { MODE_LABEL, SLOT_LABEL, addDays, isDeliveryMode, mealView, mealsForPass, prettyTime, redeemMeal, studentPasses, today, windowFor, type MealView } from "@/domain";

const ORDER = ["locked", "preparing", "dispatched", "delivered", "redeemed"] as const;
const LABEL: Record<string, string> = { locked: "Confirmed", preparing: "Preparing", dispatched: "On the way", delivered: "Arrived", redeemed: "Collected" };

function FakeQr({ seed }: { seed: string }) {
  // Decorative pattern derived from the code. Not a scannable QR: dine-in scanning is simulated.
  const cells = Array.from({ length: 49 }, (_, i) => ((seed.charCodeAt(i % seed.length) * (i + 3)) % 7) < 3);
  return (
    <div className="grid h-28 w-28 grid-cols-7 gap-[2px] rounded-xl bg-white p-2 shadow-card" aria-label="Counter QR (simulated)">
      {cells.map((on, i) => <span key={i} className={on ? "bg-ink" : "bg-wash"} />)}
    </div>
  );
}

function TrackCard({ v }: { v: MealView }) {
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const m = v.meal;
  const w = windowFor(s.config, m.date, m.slot);
  const delivery = isDeliveryMode(m.mode);
  const steps = delivery ? ORDER : (["locked", "preparing", "redeemed"] as const);
  const idx = Math.max(0, steps.indexOf(m.status as never));
  const student = s.students[m.studentId];
  const dp = s.clusters[student.clusterId].dropPoints.find((d) => d.id === student.dropPointId)?.name;
  const handover = () => {
    const r = run((st) => redeemMeal(st, { mealId: m.id, type: delivery ? "OTP" : "QR", otp: delivery ? m.otp : undefined, key: `handover:${m.id}` }));
    toast(r.ok ? "Handover confirmed. Enjoy your meal." : r.error.message, r.ok ? "good" : "bad");
  };
  const sharedTo = m.sharedTo ? s.students[m.sharedTo].name : null;
  return (
    <div className="overflow-hidden rounded-3xl bg-white shadow-card" data-testid={`track-${m.slot}`}>
      <div className="flex gap-3 p-4">
        <FoodImage src={v.variant.image} alt={v.variant.name} className="h-16 w-16 rounded-2xl" />
        <div className="flex-1">
          <div className="text-[11px] font-bold uppercase text-ink-3">{SLOT_LABEL[m.slot]} · {v.provider.name}</div>
          <div className="text-base font-extrabold">{v.variant.name}</div>
          <div className="mt-1 flex flex-wrap gap-1.5"><Chip>{MODE_LABEL[m.mode]}</Chip>{delivery && <Chip>{dp}</Chip>}{sharedTo && <Chip tone="info">Shared with {sharedTo}</Chip>}</div>
        </div>
      </div>
      <div className="px-4 pb-4">
        <ol className="flex items-center justify-between">
          {steps.map((st, i) => (
            <li key={st} className="flex flex-1 flex-col items-center gap-1 text-center">
              <div className="flex w-full items-center">
                <span className={clsx("h-0.5 flex-1", i === 0 ? "opacity-0" : i <= idx ? "bg-good" : "bg-line")} />
                {i <= idx ? <CheckCircle2 size={20} className="text-good" /> : <Circle size={20} className="text-line" />}
                <span className={clsx("h-0.5 flex-1", i === steps.length - 1 ? "opacity-0" : i < idx ? "bg-good" : "bg-line")} />
              </div>
              <span className={clsx("text-[10.5px] font-bold", i <= idx ? "text-ink" : "text-ink-3")}>{LABEL[st]}</span>
            </li>
          ))}
        </ol>
        <div className="mt-3 flex items-center justify-between rounded-2xl bg-wash p-3 text-xs text-ink-2">
          <span className="flex items-center gap-1.5"><Truck size={14} /> {delivery ? `Dispatch ${prettyTime(w.dispatch)} · arrives by ${prettyTime(w.deliverBy)}` : `Ready from ${prettyTime(w.dispatch)} · until ${prettyTime(w.windowEnd)}`}</span>
          <McpChip kind="sim" />
        </div>
        {m.status !== "redeemed" && (
          <div className="mt-3 flex items-center gap-4 rounded-2xl border border-dashed border-line p-3">
            {delivery ? (
              <div className="text-center">
                <div className="text-[11px] font-bold uppercase text-ink-3">Your code</div>
                <div className="tabular text-3xl font-extrabold tracking-[0.2em]" data-testid="otp">{m.otp ?? "----"}</div>
              </div>
            ) : (
              <FakeQr seed={m.otp ?? m.id} />
            )}
            <div className="flex-1 text-xs text-ink-2">
              {delivery ? "Show this code to the person handing over your meal. They enter it to confirm." : "Show this at the counter. The mess scans it to confirm your meal."}
              <Button size="sm" className="mt-2" variant="secondary" onClick={handover} disabled={delivery && m.status !== "delivered"} data-testid="handover">
                {delivery ? <><ScanLine size={13} /> Simulate rider entering code</> : <><QrCode size={13} /> Simulate counter scan</>}
              </Button>
              {delivery && m.status !== "delivered" && <div className="mt-1 text-[10.5px] text-ink-3">Available once the meal has arrived.</div>}
            </div>
          </div>
        )}
        {m.status === "redeemed" && <p className="mt-3 rounded-xl bg-emerald-50 p-2.5 text-xs font-semibold text-emerald-800">Collected ({m.redemption?.type.replace("_", " ").toLowerCase()}). The mess is paid two days after service.</p>}
      </div>
    </div>
  );
}

export default function Track() {
  const { s, student } = useStudent();
  const t = today(s);
  const views = studentPasses(s, student.id)
    .flatMap((p) => mealsForPass(s, p.id))
    .filter((m) => (m.date === t || m.date === addDays(t, 1)) && ["locked", "preparing", "dispatched", "delivered", "redeemed"].includes(m.status))
    .map((m) => mealView(s, m))
    .sort((a, b) => b.meal.date.localeCompare(a.meal.date) || a.meal.slot.localeCompare(b.meal.slot));
  return (
    <div className="pb-6">
      <PageHeader title="Track my meals" sub="Collection and handover" />
      <div className="space-y-3 px-4 pt-4">
        {views.length === 0 && <EmptyState title="Nothing to track yet" body="Confirmed meals appear here after their cutoff. Move the demo clock past a cutoff to see one." />}
        {views.map((v) => <TrackCard key={v.meal.id} v={v} />)}
        <p className="text-[11px] text-ink-3">Tracking in this prototype is simulated from the demo clock. It is not live Swiggy tracking.</p>
      </div>
    </div>
  );
}
