"use client";

import clsx from "clsx";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import type { ReactNode } from "react";
import { useApp } from "@/store/app";
import { Chip, DietMark } from "@/components/ui";
import { foodDiet, type AppState, type Variant } from "@/domain";

/** Link that keeps the ?embed=1 flag used by the Demo Studio. */
export function Lnk({ href, children, className, ...rest }: { href: string; children: ReactNode; className?: string } & Omit<React.ComponentProps<typeof Link>, "href">) {
  const embed = useSearchParams().get("embed") === "1";
  const h = embed ? `${href}${href.includes("?") ? "&" : "?"}embed=1` : href;
  return (
    <Link href={h} className={className} {...rest}>
      {children}
    </Link>
  );
}

export function useGo() {
  const router = useRouter();
  const embed = useSearchParams().get("embed") === "1";
  return (href: string) => router.push(embed ? `${href}${href.includes("?") ? "&" : "?"}embed=1` : href);
}

export function PageHeader({ title, sub, right, back = true }: { title: string; sub?: string; right?: ReactNode; back?: boolean }) {
  const router = useRouter();
  return (
    <header className="sticky top-0 z-30 flex items-center gap-2 bg-white/95 px-3 py-3 shadow-[0_1px_0_var(--color-line)] backdrop-blur">
      {back && (
        <button aria-label="Back" onClick={() => router.back()} className="rounded-full p-1.5 text-ink hover:bg-wash">
          <ArrowLeft size={20} />
        </button>
      )}
      <div className="min-w-0 flex-1">
        <h1 className="truncate text-[17px] font-extrabold leading-tight text-ink">{title}</h1>
        {sub && <p className="truncate text-xs text-ink-3">{sub}</p>}
      </div>
      {right}
    </header>
  );
}

export function dietKind(v: Pick<Variant, "containsMeat" | "containsEgg" | "containsDairy" | "veganOk" | "jainOk" | "allergensContains" | "allergensMay">) {
  return foodDiet(v as never);
}

export function VariantDiet({ v }: { v: Variant }) {
  return (
    <span className="inline-flex items-center gap-1.5">
      <DietMark kind={dietKind(v)} />
      {v.jainOk && <Chip tone="warn">Jain</Chip>}
      {v.veganOk && <Chip tone="good">Vegan</Chip>}
    </span>
  );
}

export function useStudent() {
  const s = useApp((x) => x.state);
  return { s, student: s.students[s.activeStudentId] };
}

export function stateOf(): AppState {
  return useApp.getState().state;
}

export function Skeleton({ className }: { className?: string }) {
  return <div className={clsx("animate-pulse rounded-xl bg-line", className)} />;
}

export function EmptyState({ title, body, action }: { title: string; body: string; action?: ReactNode }) {
  return (
    <div className="mx-4 rounded-2xl border border-dashed border-line bg-white p-6 text-center">
      <p className="text-sm font-bold text-ink">{title}</p>
      <p className="mt-1 text-xs text-ink-3">{body}</p>
      {action && <div className="mt-3">{action}</div>}
    </div>
  );
}
