"use client";

import { CalendarOff } from "lucide-react";
import { useMemo, useState } from "react";
import { Button, toast } from "@/components/ui";
import { EmptyState, Lnk, PageHeader, useGo, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import { SLOT_LABEL, addDays, declareHold, previewHold, prettyDate, prettyDayMonth, studentPasses, today, type HoldType } from "@/domain";
import clsx from "clsx";

const TYPES: { key: HoldType; label: string; note: string }[] = [
  { key: "holiday", label: "Trip or holiday", note: "Needs 48 hours' notice. Up to 21 days." },
  { key: "institution", label: "College break", note: "Declared academic break. Up to 45 days." },
  { key: "exceptional", label: "Emergency", note: "No notice period. Future meals only." },
];

export default function Hold() {
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const go = useGo();
  const passes = studentPasses(s, student.id);
  const [passId, setPassId] = useState(passes[0]?.id ?? "");
  const [type, setType] = useState<HoldType>("holiday");
  const [from, setFrom] = useState(addDays(today(s), 4));
  const [to, setTo] = useState(addDays(today(s), 9));
  const pass = s.passes[passId];
  const preview = useMemo(() => (pass ? previewHold(s, pass.id, type, from, to) : null), [s, pass, type, from, to]);

  if (passes.length === 0) return (<div><PageHeader title="Holiday hold" /><div className="pt-6"><EmptyState title="No active pass" body="A hold pauses a pass and extends its validity." /></div></div>);

  const confirm = () => {
    const r = run((st) => declareHold(st, { passId, type, from, to, reason: TYPES.find((t) => t.key === type)!.label, key: `hold:${passId}:${crypto.randomUUID()}` }), { label: "Hold declared" });
    if (r.ok) {
      toast(`Hold set. ${r.data.skipped} meals paused, validity extended to ${prettyDayMonth(r.data.newEndDate)}.`, "good");
      go("/mealpass/calendar");
    } else toast(r.error.message, "bad");
  };

  return (
    <div className="pb-28">
      <PageHeader title="Holiday hold" sub="Pause a pass and extend it by the days you miss" />
      <div className="space-y-4 px-4 pt-4">
        <div className="rounded-2xl bg-white p-3 text-xs leading-relaxed text-ink-2 shadow-card">
          <CalendarOff size={14} className="mr-1 inline text-swiggy" /> Skipping a single meal is free any time before its cutoff. A hold is for 3 or more days: it pauses every meal in the window and pushes your end date out by the days actually paused. Meals that are already confirmed are never cancelled by a hold.
        </div>
        <div className="flex gap-2">
          {passes.map((p) => <button key={p.id} onClick={() => setPassId(p.id)} className={clsx("rounded-full border px-3.5 py-1.5 text-xs font-bold", passId === p.id ? "border-swiggy bg-swiggy-50 text-swiggy-700" : "border-line bg-white")}>{SLOT_LABEL[p.slot]} · {s.providers[p.providerId].name}</button>)}
        </div>
        <div className="space-y-2">
          {TYPES.map((t) => (
            <button key={t.key} onClick={() => setType(t.key)} className={clsx("w-full rounded-2xl border p-3 text-left", type === t.key ? "border-swiggy bg-swiggy-50" : "border-line bg-white")}>
              <div className="text-sm font-extrabold">{t.label}</div><div className="text-xs text-ink-3">{t.note}</div>
            </button>
          ))}
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="text-[11px] font-bold text-ink-3">From<input type="date" value={from} onChange={(e) => setFrom(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink" /></label>
          <label className="text-[11px] font-bold text-ink-3">To<input type="date" value={to} onChange={(e) => setTo(e.target.value)} className="mt-1 w-full rounded-xl border border-line bg-white px-3 py-2 text-sm font-semibold text-ink" /></label>
        </div>
        {preview && (
          <div className={clsx("rounded-2xl p-3.5 text-sm", preview.ok ? "bg-white shadow-card" : "bg-red-50 text-red-800")} data-testid="hold-preview">
            {preview.ok ? (
              <div className="space-y-1">
                <div className="font-extrabold">What will happen</div>
                <div>Hold starts {prettyDate(preview.effectiveFrom)} and ends {prettyDate(preview.to)}.</div>
                <div><b>{preview.mealsToSkip.length}</b> planned meals are paused and their add-ons cancelled.</div>
                <div>Your pass is extended by <b>{preview.extensionDays}</b> days.</div>
                {preview.lockedUntouched > 0 && <div className="text-ink-3">{preview.lockedUntouched} confirmed meal(s) stay as they are.</div>}
                {preview.effectiveFrom !== from && <div className="text-xs text-warn">Start moved from {prettyDate(from)} because earlier meals are inside the notice period or already confirmed.</div>}
              </div>
            ) : (
              <span>{preview.error}</span>
            )}
          </div>
        )}
      </div>
      <div className="absolute inset-x-0 bottom-[68px] z-30 border-t border-line bg-white/95 px-4 py-3 backdrop-blur">
        <Button className="w-full" size="lg" disabled={!preview?.ok} onClick={confirm}>Set hold</Button>
        <Lnk href="/mealpass" className="mt-1 block text-center text-xs font-bold text-ink-3">Not now</Lnk>
      </div>
    </div>
  );
}
