"use client";

import { Eye, Smartphone } from "lucide-react";
import { useEffect, useState } from "react";
import { ClockControls, EffectsPanel, EventFeed } from "@/components/dash/panels";
import { Button, ConceptBanner, McpChip, Toaster, toast } from "@/components/ui";
import { mealCtx } from "@/components/student/meal";
import { useApp } from "@/store/app";
import { AARAV, addDays, skipMeal, restoreSkippedMeal, studentPasses, today } from "@/domain";

/**
 * Demo Studio: the student phone, the kitchen and operations dashboards side by side. All three are
 * separate windows onto one shared state, so a change in one appears in the others immediately.
 */
export default function Studio() {
  const init = useApp((x) => x.init);
  const hydrated = useApp((x) => x.hydrated);
  const s = useApp((x) => x.state);
  const run = useApp((x) => x.run);
  const [view, setView] = useState<"both" | "phone">("both");
  useEffect(() => init(), [init]);

  const tomorrowLunch = () => {
    const pass = studentPasses(s, AARAV).find((p) => p.slot === "lunch");
    if (!pass) return undefined;
    return Object.values(s.meals).find((m) => m.passId === pass.id && m.date === addDays(today(s), 1));
  };

  const scriptedSkip = () => {
    const m = tomorrowLunch();
    if (!m) return toast("No lunch meal found for tomorrow.", "bad");
    const r = run((st) => skipMeal(st, { mealId: m.id, key: `studio-skip:${m.id}:${crypto.randomUUID()}` }), { label: "Aarav skipped tomorrow's lunch", effect: mealCtx(s, m) });
    toast(r.ok ? "Skipped. Watch the kitchen and operations views." : r.error.message, r.ok ? "good" : "bad");
  };
  const scriptedUndo = () => {
    const m = tomorrowLunch();
    if (!m) return;
    const r = run((st) => restoreSkippedMeal(st, { mealId: m.id, key: `studio-undo:${m.id}:${crypto.randomUUID()}` }), { label: "Aarav planned tomorrow's lunch again", effect: mealCtx(s, m) });
    toast(r.ok ? "Planned again." : r.error.message, r.ok ? "good" : "bad");
  };

  return (
    <div className="min-h-dvh bg-slate-200">
      <ConceptBanner />
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white px-4 py-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/brand/swiggy-square.jpg" alt="Swiggy" width={28} height={28} style={{ width: 28, height: 28, borderRadius: "20%" }} />
        <div>
          <h1 className="text-sm font-extrabold leading-tight">MealPass Demo Studio</h1>
          <p className="text-[11px] text-ink-3">One shared state across the student phone, the kitchen and operations. Skip a meal and watch everything move.</p>
        </div>
        <div className="ml-auto flex flex-wrap items-center gap-2">
          <McpChip kind="sim" />
          <Button size="sm" variant="secondary" onClick={() => setView(view === "both" ? "phone" : "both")}>{view === "both" ? <><Smartphone size={13} /> Phone only</> : <><Eye size={13} /> All three</>}</Button>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-3 border-b border-line bg-white/90 px-4 py-2">
        <ClockControls dense />
        <span className="mx-1 hidden h-6 w-px bg-line sm:block" />
        <Button size="sm" onClick={scriptedSkip} data-testid="scripted-skip">Skip Aarav&rsquo;s lunch tomorrow</Button>
        <Button size="sm" variant="secondary" onClick={scriptedUndo}>Undo</Button>
      </div>

      {hydrated && (
        <div className="grid gap-3 p-3 xl:grid-cols-[430px_minmax(0,1fr)_minmax(0,1fr)]">
          <div className="space-y-3">
            <div className="mx-auto h-[780px] w-full max-w-[430px] overflow-hidden rounded-[36px] border-[8px] border-ink bg-white shadow-lift">
              <iframe title="Student phone" src="/?embed=1" className="h-full w-full border-0" data-testid="phone-frame" />
            </div>
          </div>
          {view === "both" && (
            <>
              <div className="space-y-3">
                <div className="h-[560px] overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                  <iframe title="Kitchen dashboard" src="/provider?embed=1" className="h-full w-full border-0" data-testid="provider-frame" />
                </div>
                <EffectsPanel />
              </div>
              <div className="space-y-3">
                <div className="h-[560px] overflow-hidden rounded-2xl border border-line bg-white shadow-card">
                  <iframe title="Operations dashboard" src="/ops?embed=1" className="h-full w-full border-0" data-testid="ops-frame" />
                </div>
                <div className="rounded-2xl bg-white p-4 shadow-card">
                  <h3 className="mb-2 text-sm font-extrabold">Live activity</h3>
                  <EventFeed limit={6} />
                </div>
              </div>
            </>
          )}
        </div>
      )}
      <Toaster />
    </div>
  );
}
