"use client";

import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { PageHeader, useStudent } from "@/components/student/common";
import { ShareSheet } from "@/components/student/share";
import { Button } from "@/components/ui";
import { useGo } from "@/components/student/common";

function Share() {
  const id = useSearchParams().get("meal");
  const { s } = useStudent();
  const go = useGo();
  const [open, setOpen] = useState(true);
  const m = id ? s.meals[id] : undefined;
  return (
    <div>
      <PageHeader title="Share My Meal" sub="Hand a confirmed meal to a PG-mate" />
      <div className="px-4 pt-6 text-sm text-ink-2">
        {m ? <p>Your {m.slot} on {m.date} is confirmed. Sharing hands it to someone at your drop point. No money, no credit change.</p> : <p>Pick a confirmed meal from My week to share it.</p>}
        <Button className="mt-4" onClick={() => (m ? setOpen(true) : go("/mealpass/calendar"))}>{m ? "Choose a PG-mate" : "Open My week"}</Button>
      </div>
      <ShareSheet mealId={open && m ? m.id : null} onClose={() => { setOpen(false); go("/mealpass/calendar"); }} />
    </div>
  );
}

export default function Page() {
  return (
    <Suspense fallback={null}>
      <Share />
    </Suspense>
  );
}
