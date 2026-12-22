"use client";

import clsx from "clsx";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useApp } from "@/store/app";
import { ConceptBanner, Toaster } from "@/components/ui";

function Inner({ title, subtitle, tabs, tab, onTab, right, children }: { title: string; subtitle: string; tabs: { key: string; label: string }[]; tab: string; onTab: (k: string) => void; right?: ReactNode; children: ReactNode }) {
  const embed = useSearchParams().get("embed") === "1";
  const init = useApp((s) => s.init);
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => init(), [init]);
  return (
    <div className="relative min-h-dvh bg-wash">
      {!embed && <ConceptBanner />}
      <header className="sticky top-0 z-30 border-b border-line bg-white">
        <div className={clsx("flex flex-wrap items-center gap-3 px-4", embed ? "py-2" : "py-3")}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/swiggy-square.jpg" alt="Swiggy" width={32} height={32} style={{ width: 32, height: 32, borderRadius: "20%" }} />
          <div className="min-w-0">
            <h1 className="text-[15px] font-extrabold leading-tight text-ink">{title}</h1>
            <p className="text-[11px] text-ink-3">{subtitle}</p>
          </div>
          <div className="ml-auto flex items-center gap-2">{right}</div>
        </div>
        <nav className="no-scrollbar flex gap-1 overflow-x-auto px-3" aria-label="Sections">
          {tabs.map((t) => (
            <button key={t.key} onClick={() => onTab(t.key)} aria-current={tab === t.key ? "page" : undefined} className={clsx("shrink-0 border-b-2 px-3 py-2 text-[13px] font-bold", tab === t.key ? "border-swiggy text-swiggy" : "border-transparent text-ink-3 hover:text-ink")}>
              {t.label}
            </button>
          ))}
        </nav>
      </header>
      <main className="mx-auto max-w-[1280px] p-4">{hydrated ? children : <p className="text-sm text-ink-3">Loading…</p>}</main>
      <div className="fixed inset-x-0 bottom-4 z-50 flex justify-center"><div className="relative w-full max-w-md"><Toaster /></div></div>
    </div>
  );
}

export default function DashShell(props: Parameters<typeof Inner>[0]) {
  return (
    <Suspense fallback={null}>
      <Inner {...props} />
    </Suspense>
  );
}
