"use client";

import clsx from "clsx";
import { ChevronLeft, ChevronRight, Plus } from "lucide-react";
import { useState } from "react";
import { Chip, FoodImage, SectionTitle, inr } from "@/components/ui";
import { Lnk, PageHeader, useStudent } from "@/components/student/common";
import { EditSheet, MealCard, SkipSheet, TONE_STYLE, useMealSheets } from "@/components/student/meal";
import { useApp } from "@/store/app";
import { restoreSkippedMeal } from "@/domain";
import {
  DOW_SHORT,
  SLOT_LABEL,
  SLOTS,
  addDays,
  dow,
  mealView,
  mealsForPass,
  prettyDate,
  relativeDay,
  studentPasses,
  today,
  type MealView,
  type Slot,
} from "@/domain";
import { toast } from "@/components/ui";
import { ShareSheet } from "@/components/student/share";

function cellFor(v: MealView | undefined) {
  if (!v) return { cls: "bg-white text-ink-3 border border-dashed border-line", label: "·", title: "No meal" };
  const m = v.meal;
  if (m.status === "skipped") return { cls: "bg-slate-100 text-slate-400 line-through", label: v.provider.name[0], title: "Skipped" };
  if (m.status === "cancelled") return { cls: "bg-red-50 text-red-600", label: "!", title: "Cancelled" };
  if (m.status === "redeemed") return { cls: "bg-emerald-100 text-emerald-800", label: "✓", title: "Redeemed" };
  return { cls: TONE_STYLE[v.tone], label: v.provider.name[0], title: v.statusLabel };
}

export default function Calendar() {
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const { skipId, setSkipId, editId, setEditId } = useMealSheets();
  const [shareId, setShareId] = useState<string | null>(null);
  const [weekOff, setWeekOff] = useState(0);
  const [selected, setSelected] = useState(addDays(today(s), 1));
  const passes = studentPasses(s, student.id);
  const start = addDays(today(s), weekOff * 7);
  const days = Array.from({ length: 7 }, (_, i) => addDays(start, i));

  const mealOn = (slot: Slot, date: string): MealView | undefined => {
    const p = passes.find((x) => x.slot === slot);
    if (!p) return undefined;
    const m = mealsForPass(s, p.id).find((x) => x.date === date && x.status !== "refunded" && !(x.status === "skipped" && x.movedTo));
    return m ? mealView(s, m) : undefined;
  };

  const dayViews = SLOTS.map((sl) => ({ slot: sl, pass: passes.find((p) => p.slot === sl), view: mealOn(sl, selected) }));
  const guest = Object.values(s.guestOrders).filter((g) => g.studentId === student.id && g.date === selected && g.status !== "cancelled");

  return (
    <div>
      <PageHeader title="My week" sub="Plan, skip or change any meal before its cutoff" back={false} />
      <div className="flex items-center justify-between bg-white px-4 pb-2 pt-1">
        <button aria-label="Previous week" disabled={weekOff <= 0} onClick={() => setWeekOff((w) => w - 1)} className="rounded-full p-1.5 disabled:opacity-30"><ChevronLeft size={18} /></button>
        <span className="text-sm font-extrabold">{prettyDate(days[0])} to {prettyDate(days[6])}</span>
        <button aria-label="Next week" disabled={weekOff >= 1} onClick={() => setWeekOff((w) => w + 1)} className="rounded-full p-1.5 disabled:opacity-30"><ChevronRight size={18} /></button>
      </div>

      {/* Week grid: rows are meal slots */}
      <div className="bg-white px-3 pb-3">
        <div className="grid grid-cols-[52px_repeat(7,1fr)] gap-1">
          <div />
          {days.map((d) => (
            <button key={d} onClick={() => setSelected(d)} className={clsx("rounded-xl py-1.5 text-center", selected === d ? "bg-swiggy text-white" : "text-ink-2")} aria-pressed={selected === d} data-testid={`day-${d}`}>
              <div className="text-[9.5px] font-bold uppercase">{DOW_SHORT[dow(d)]}</div>
              <div className="text-sm font-extrabold leading-tight">{d.slice(8)}</div>
            </button>
          ))}
          {SLOTS.map((sl) => (
            <GridRow key={sl} slot={sl} hasPass={!!passes.find((p) => p.slot === sl)}>
              {days.map((d) => {
                const v = mealOn(sl, d);
                const c = cellFor(v);
                return (
                  <button
                    key={d}
                    onClick={() => setSelected(d)}
                    title={c.title}
                    aria-label={`${SLOT_LABEL[sl]} ${prettyDate(d)}: ${c.title}`}
                    className={clsx("flex aspect-square items-center justify-center rounded-lg text-[11px] font-extrabold transition", c.cls, selected === d && "ring-2 ring-swiggy ring-offset-1")}
                  >
                    {c.label}
                  </button>
                );
              })}
            </GridRow>
          ))}
        </div>
        <div className="mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[10px] font-semibold text-ink-3">
          <Legend c="bg-slate-100 text-slate-700" t="Planned" />
          <Legend c="bg-indigo-50 text-indigo-700" t="Forecast" />
          <Legend c="bg-swiggy-50 text-swiggy-700" t="Confirmed" />
          <Legend c="bg-amber-50 text-amber-800" t="In progress" />
          <Legend c="bg-emerald-100 text-emerald-800" t="Redeemed" />
        </div>
      </div>

      <div className="mt-4">
        <SectionTitle>{relativeDay(selected, today(s))} · {prettyDate(selected)}</SectionTitle>
        <div className="space-y-3 px-4">
          {dayViews.map(({ slot, pass, view }) =>
            view ? (
              <MealCard
                key={view.meal.id}
                view={view}
                onSkip={() => setSkipId(view.meal.id)}
                onEdit={() => setEditId(view.meal.id)}
                onShare={() => setShareId(view.meal.id)}
                onUndo={() => {
                  const r = run((st) => restoreSkippedMeal(st, { mealId: view.meal.id, key: `unskip:${view.meal.id}:${crypto.randomUUID()}` }));
                  toast(r.ok ? "Meal planned again." : r.error.message, r.ok ? "good" : "bad");
                }}
              />
            ) : pass ? (
              <div key={slot} className="rounded-2xl border border-dashed border-line bg-white p-3 text-xs text-ink-3">
                <b className="text-ink-2">{SLOT_LABEL[slot]}</b>: nothing planned. {s.providers[pass.providerId].name} is not on your {DOW_SHORT[dow(selected)]} pattern, or the day is on hold.
              </div>
            ) : (
              <Lnk key={slot} href="/mealpass/discover" className="flex items-center gap-2 rounded-2xl border border-dashed border-swiggy-300 bg-swiggy-50 p-3 text-xs font-bold text-swiggy-700">
                <Plus size={14} /> Add a {SLOT_LABEL[slot].toLowerCase()} pass
              </Lnk>
            ),
          )}
          {guest.map((g) => (
            <div key={g.id} className="flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card">
              <FoodImage src={s.variants[g.variantId].image} alt={s.variants[g.variantId].name} className="h-14 w-14 rounded-xl" />
              <div className="flex-1">
                <div className="text-[11px] font-bold uppercase text-ink-3">Guest meal · {SLOT_LABEL[g.slot]}</div>
                <div className="text-sm font-extrabold">{s.variants[g.variantId].name}</div>
                <div className="text-xs text-ink-3">{s.providers[g.providerId].name} · {inr(g.price)}</div>
              </div>
              <Chip tone="info">{g.status}</Chip>
            </div>
          ))}
        </div>
      </div>
      <p className="mx-4 mb-4 mt-4 text-[11px] leading-relaxed text-ink-3">
        Your weekly plan is a forecast the mess uses to prepare. Each meal only becomes binding at its own cutoff, so you stay free to change it until then.
      </p>

      <SkipSheet mealId={skipId} onClose={() => setSkipId(null)} />
      <EditSheet mealId={editId} onClose={() => setEditId(null)} />
      <ShareSheet mealId={shareId} onClose={() => setShareId(null)} />
    </div>
  );
}

function GridRow({ slot, hasPass, children }: { slot: Slot; hasPass: boolean; children: React.ReactNode }) {
  return (
    <>
      <div className={clsx("flex items-center text-[9.5px] font-extrabold uppercase", hasPass ? "text-ink-2" : "text-ink-3")}>{{ breakfast: "B'fast", lunch: "Lunch", dinner: "Dinner" }[slot]}</div>
      {children}
    </>
  );
}
function Legend({ c, t }: { c: string; t: string }) {
  return (
    <span className="inline-flex items-center gap-1">
      <span className={clsx("h-2.5 w-2.5 rounded-sm", c)} />
      {t}
    </span>
  );
}
