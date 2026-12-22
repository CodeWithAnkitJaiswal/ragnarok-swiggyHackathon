"use client";

import clsx from "clsx";
import { RotateCcw, ShieldCheck } from "lucide-react";
import { Chip, Toggle, toast } from "@/components/ui";
import { PageHeader, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import { ALLERGEN_DISCLAIMER, DIET_LABEL, DIET_NOTE, updateStudentDiet, type DietType } from "@/domain";
import { Button } from "@/components/ui";

const ALLERGENS = ["peanut", "milk", "gluten", "egg", "almond", "cashew", "sesame"];
const DIETS = Object.keys(DIET_LABEL) as DietType[];

export default function Profile() {
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const reset = useApp((x) => x.reset);

  const patch = (p: Parameters<typeof updateStudentDiet>[1]["patch"], note?: string) => {
    const r = run((st) => updateStudentDiet(st, { studentId: student.id, patch: p, key: `diet:${student.id}:${crypto.randomUUID()}` }));
    if (r.ok) toast(r.data.flagged > 0 ? `${r.data.flagged} upcoming item${r.data.flagged === 1 ? "" : "s"} no longer fit. Check My week for options.` : note ?? "Saved.", r.data.flagged > 0 ? "info" : "good");
    else toast(r.error.message, "bad");
  };

  return (
    <div className="pb-6">
      <PageHeader title="Account" sub={student.name} back={false} />
      <div className="space-y-4 px-4 pt-4">
        <section className="rounded-2xl bg-white p-4 shadow-card">
          <div className="flex items-center gap-2 text-sm font-extrabold"><ShieldCheck size={16} className="text-good" /> Diet and allergies</div>
          <p className="mt-1 text-xs text-ink-3">Every meal and add-on is checked against this. Meals that do not fit are never selectable, and nothing is switched for you without your consent.</p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            {DIETS.map((d) => (
              <button key={d} onClick={() => patch({ dietType: d })} aria-pressed={student.dietType === d} className={clsx("rounded-xl border p-2.5 text-left", student.dietType === d ? "border-swiggy bg-swiggy-50" : "border-line bg-white")}>
                <div className="text-xs font-extrabold">{DIET_LABEL[d]}</div>
                <div className="text-[10.5px] leading-snug text-ink-3">{DIET_NOTE[d]}</div>
              </button>
            ))}
          </div>
          <div className="mt-4 text-xs font-bold text-ink-2">Allergies</div>
          <div className="mt-1.5 flex flex-wrap gap-1.5">
            {ALLERGENS.map((a) => {
              const on = student.allergens.includes(a);
              return (
                <button key={a} aria-pressed={on} onClick={() => patch({ allergens: on ? student.allergens.filter((x) => x !== a) : [...student.allergens, a] })} className={clsx("rounded-full border px-3 py-1 text-xs font-bold", on ? "border-bad bg-red-50 text-bad" : "border-line bg-white text-ink-2")}>
                  {a}
                </button>
              );
            })}
          </div>
          <div className="mt-3 flex items-center justify-between rounded-xl bg-wash p-3">
            <div className="pr-3">
              <div className="text-xs font-extrabold">Strict mode</div>
              <div className="text-[11px] text-ink-3">Also block meals that &ldquo;may contain&rdquo; your allergens.</div>
            </div>
            <Toggle on={student.strictAllergens} label="Strict allergen mode" onChange={(v) => patch({ strictAllergens: v })} />
          </div>
          <div className="mt-2 flex items-center justify-between rounded-xl bg-wash p-3">
            <div className="pr-3">
              <div className="text-xs font-extrabold">If my meal runs out, switch to the standard thali</div>
              <div className="text-[11px] text-ink-3">Standing consent. Only a compatible standard thali. Anything else asks you first.</div>
            </div>
            <Toggle on={student.standingConsent} label="Standing consent to switch to the compatible standard thali" onChange={(v) => patch({ standingConsent: v })} />
          </div>
          <p className="mt-3 text-[11px] leading-relaxed text-ink-3">{ALLERGEN_DISCLAIMER}</p>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-card">
          <div className="text-sm font-extrabold">Verified student</div>
          <div className="mt-1 flex items-center gap-2 text-xs text-ink-2">{student.college} <Chip tone="good">Verified (sample)</Chip></div>
          <div className="mt-1 text-xs text-ink-3">{student.phone}</div>
        </section>

        <section className="rounded-2xl bg-white p-4 shadow-card">
          <div className="text-sm font-extrabold">Demo controls</div>
          <p className="text-xs text-ink-3">Restores the original sample data and the demo clock (Tuesday 22 Dec, 7:00 PM) in every open window.</p>
          <Button variant="secondary" size="sm" className="mt-2" onClick={() => { reset(); toast("Demo data restored.", "good"); }} data-testid="reset-demo">
            <RotateCcw size={13} /> Reset demo data
          </Button>
        </section>
        <p className="text-[11px] text-ink-3">{s.config.basePrice > 0 ? "Concept prototype. Not a live Swiggy product. Commercial figures are illustrative pilot hypotheses, not Swiggy rates." : ""}</p>
      </div>
    </div>
  );
}
