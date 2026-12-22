"use client";

import { Leaf, ShieldAlert, Snowflake } from "lucide-react";
import { Chip, DietMark, FoodImage, Toggle, inr, toast } from "@/components/ui";
import { InstamartPreview } from "@/components/student/InstamartPreview";
import { EmptyState, Lnk, PageHeader, useStudent } from "@/components/student/common";
import { useApp } from "@/store/app";
import { Button } from "@/components/ui";
import { SLOT_LABEL, addonTraits, checkCompatibility, setRecurringAddon, studentPasses } from "@/domain";

export default function HealthPlus() {
  const { s, student } = useStudent();
  const run = useApp((x) => x.run);
  const passes = studentPasses(s, student.id);

  return (
    <div className="pb-6">
      <PageHeader title="Health+" sub="Fruit, curd and more, with the same meal" />
      <div className="space-y-5 px-4 pt-4">
        <div className="rounded-2xl bg-emerald-50 p-3 text-xs leading-relaxed text-emerald-900">
          Add-ons come from your own mess and travel in the same bag as your meal, so there is no extra trip. If you skip, move or hold a meal, its add-ons are cancelled automatically. Items are checked against your diet and allergies. No health claims are made.
        </div>
        {passes.length === 0 && <EmptyState title="Add a pass first" body="Health+ attaches to a meal pass." action={<Lnk href="/mealpass/discover"><Button>Find a mess</Button></Lnk>} />}
        {passes.map((pass) => {
          const provider = s.providers[pass.providerId];
          const items = Object.values(s.addonCatalog).filter((a) => a.providerId === provider.id);
          return (
            <section key={pass.id} data-testid={`healthplus-${pass.slot}`}>
              <div className="mb-2 flex items-center justify-between">
                <h2 className="text-[15px] font-extrabold">{SLOT_LABEL[pass.slot]} · {provider.name}</h2>
                <Chip icon={<Leaf size={10} />} tone="good">{pass.recurringAddonIds.length} recurring</Chip>
              </div>
              <div className="space-y-2">
                {items.map((a) => {
                  const c = checkCompatibility(student, addonTraits(a), provider);
                  const noAttest = a.tempSensitive && !provider.tempAttestation;
                  const blocked = !c.ok || noAttest || !a.available;
                  const on = pass.recurringAddonIds.includes(a.id);
                  return (
                    <div key={a.id} className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-card ${blocked ? "opacity-60" : ""}`}>
                      <FoodImage src={a.image} alt={a.name} className="h-14 w-14 shrink-0 rounded-xl" fallbackEmoji="🥛" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5 text-sm font-extrabold"><DietMark kind={a.containsEgg ? "egg" : "veg"} /> {a.name}</div>
                        <div className="text-xs text-ink-3">{a.detail} · {inr(a.price)} per meal</div>
                        <div className="mt-1 flex flex-wrap gap-1">
                          {a.tempSensitive && <Chip tone="info" icon={<Snowflake size={10} />}>Cold-chain</Chip>}
                          {a.allergensContains.length > 0 && <Chip tone="warn">Contains {a.allergensContains.join(", ")}</Chip>}
                        </div>
                        {!c.ok && <p className="mt-1 flex items-center gap-1 text-[11px] font-semibold text-bad"><ShieldAlert size={11} /> Not for your profile: {c.reasons[0]}</p>}
                        {c.ok && noAttest && <p className="mt-1 text-[11px] font-semibold text-warn">This mess has not attested to cold handling, so this item is off.</p>}
                      </div>
                      <Toggle
                        on={on}
                        disabled={blocked}
                        label={`${a.name} on every ${pass.slot}`}
                        onChange={(v) => {
                          const r = run((st) => setRecurringAddon(st, { passId: pass.id, addonId: a.id, on: v, key: `rec:${pass.id}:${a.id}:${crypto.randomUUID()}` }));
                          if (r.ok) toast(v ? `${a.name} added to ${r.data.attached} upcoming meals.` : `${a.name} removed from upcoming meals.`, "good");
                          else toast(r.error.message, "bad");
                        }}
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          );
        })}
        <InstamartPreview />
      </div>
    </div>
  );
}
