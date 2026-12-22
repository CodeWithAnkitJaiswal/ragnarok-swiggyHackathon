"use client";

import clsx from "clsx";
import { AnimatePresence, motion } from "framer-motion";
import { Check, X } from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { create } from "zustand";

export const inr = (n: number) => `₹${Math.round(n).toLocaleString("en-IN")}`;
export const inr2 = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString("en-IN", { minimumFractionDigits: 0, maximumFractionDigits: 2 })}`;

// ---------------------------------------------------------------------------
// Images
// ---------------------------------------------------------------------------

export function FoodImage({ src, alt, className, fallbackEmoji = "🍛" }: { src: string; alt: string; className?: string; fallbackEmoji?: string }) {
  const [failed, setFailed] = useState(false);
  if (failed || !src) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={clsx("flex items-center justify-center bg-gradient-to-br from-swiggy-100 to-swiggy-200 text-3xl", className)}
      >
        <span aria-hidden>{fallbackEmoji}</span>
      </div>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={src} alt={alt} loading="lazy" onError={() => setFailed(true)} className={clsx("object-cover", className)} />;
}

// ---------------------------------------------------------------------------
// Marks and chips
// ---------------------------------------------------------------------------

export function DietMark({ kind, size = 14 }: { kind: "veg" | "egg" | "non_veg"; size?: number }) {
  const color = kind === "veg" ? "var(--color-veg)" : kind === "egg" ? "var(--color-egg)" : "var(--color-nonveg)";
  const label = kind === "veg" ? "Vegetarian" : kind === "egg" ? "Contains egg" : "Non-vegetarian";
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="inline-flex shrink-0 items-center justify-center rounded-[3px] border-[1.5px] bg-white"
      style={{ width: size, height: size, borderColor: color }}
    >
      <span className="rounded-full" style={{ width: size * 0.5, height: size * 0.5, background: color }} />
    </span>
  );
}

export function Chip({
  children,
  tone = "neutral",
  className,
  icon,
}: {
  children: ReactNode;
  tone?: "neutral" | "brand" | "good" | "warn" | "bad" | "info" | "dark";
  className?: string;
  icon?: ReactNode;
}) {
  const tones: Record<string, string> = {
    neutral: "bg-wash text-ink-2",
    brand: "bg-swiggy-50 text-swiggy-700",
    good: "bg-emerald-50 text-emerald-800",
    warn: "bg-amber-50 text-amber-800",
    bad: "bg-red-50 text-red-700",
    info: "bg-indigo-50 text-indigo-700",
    dark: "bg-ink text-white",
  };
  return (
    <span className={clsx("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-semibold leading-5", tones[tone], className)}>
      {icon}
      {children}
    </span>
  );
}

export function Button({
  children,
  variant = "primary",
  size = "md",
  className,
  ...rest
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "secondary" | "ghost" | "danger" | "dark"; size?: "sm" | "md" | "lg" }) {
  const v = {
    primary: "bg-swiggy text-white hover:bg-swiggy-600 active:scale-[0.98] disabled:bg-swiggy-200 disabled:text-white",
    secondary: "border border-line bg-white text-ink hover:bg-wash active:scale-[0.98] disabled:text-ink-3",
    ghost: "text-swiggy hover:bg-swiggy-50 disabled:text-ink-3",
    danger: "bg-white text-bad border border-red-200 hover:bg-red-50 disabled:text-ink-3",
    dark: "bg-ink text-white hover:bg-black active:scale-[0.98] disabled:bg-ink-3",
  }[variant];
  const s = { sm: "h-8 px-3 text-xs", md: "h-10 px-4 text-sm", lg: "h-12 px-5 text-[15px]" }[size];
  return (
    <button {...rest} className={clsx("inline-flex items-center justify-center gap-1.5 rounded-xl font-semibold transition", v, s, className)}>
      {children}
    </button>
  );
}

export function Card({ children, className, ...rest }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div {...rest} className={clsx("rounded-2xl bg-white shadow-card", className)}>
      {children}
    </div>
  );
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <div className="mb-2 flex items-center justify-between px-4">
      <h2 className="text-[15px] font-extrabold tracking-tight text-ink">{children}</h2>
      {right}
    </div>
  );
}

// ---------------------------------------------------------------------------
// Labels required by the build plan: concept banner and MCP / simulation chips
// ---------------------------------------------------------------------------

export function ConceptBanner({ compact = false }: { compact?: boolean }) {
  return (
    <div className={clsx("bg-ink text-center font-medium text-white/90", compact ? "px-3 py-1 text-[10px]" : "px-4 py-1.5 text-[11px]")}>
      Concept prototype. Not a live Swiggy product. Commercial figures are illustrative pilot hypotheses, not Swiggy rates.
    </div>
  );
}

export type McpKind = "live" | "mock" | "sim";
export function McpChip({ kind, className }: { kind: McpKind; className?: string }) {
  const m = {
    live: { t: "Live Swiggy MCP", c: "bg-emerald-50 text-emerald-800 border-emerald-200", d: "bg-emerald-500" },
    mock: { t: "MCP mock (documented schema)", c: "bg-amber-50 text-amber-800 border-amber-200", d: "bg-amber-500" },
    sim: { t: "Simulated MealPass", c: "bg-slate-100 text-slate-700 border-slate-200", d: "bg-slate-400" },
  }[kind];
  return (
    <span className={clsx("inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[10px] font-semibold", m.c, className)}>
      <span className={clsx("h-1.5 w-1.5 rounded-full", m.d)} />
      {m.t}
    </span>
  );
}

/** Official attribution badge: square logo then "Powered by Swiggy" (exact wording, brand guidelines). */
export function PoweredBySwiggy({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 rounded-xl bg-white p-2 shadow-card", className)} style={{ minHeight: 48 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/swiggy-square.jpg" alt="" width={32} height={32} style={{ width: 32, height: 32, borderRadius: "20%" }} />
      <span className="text-[16px] text-ink">
        Powered by <b>Swiggy</b>
      </span>
    </span>
  );
}

export function PoweredByInstamart({ className }: { className?: string }) {
  return (
    <span className={clsx("inline-flex items-center gap-2 rounded-xl bg-white p-2 shadow-card", className)} style={{ minHeight: 48 }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/instamart-square.jpg" alt="" width={32} height={32} style={{ width: 32, height: 32, borderRadius: "20%" }} />
      <span className="text-[16px] text-ink">
        Powered by <b>Instamart</b>
      </span>
    </span>
  );
}

// ---------------------------------------------------------------------------
// Toasts and sheets
// ---------------------------------------------------------------------------

interface ToastItem {
  id: number;
  text: string;
  tone: "good" | "bad" | "info";
  action?: { label: string; run: () => void };
}
const useToasts = create<{ items: ToastItem[]; push: (t: Omit<ToastItem, "id">) => void; drop: (id: number) => void }>((set, get) => ({
  items: [],
  push: (t) => {
    const id = Date.now() + Math.random();
    set({ items: [...get().items.slice(-2), { ...t, id }] });
    setTimeout(() => get().drop(id), 5200);
  },
  drop: (id) => set({ items: get().items.filter((x) => x.id !== id) }),
}));
export const toast = (text: string, tone: ToastItem["tone"] = "info", action?: ToastItem["action"]) => useToasts.getState().push({ text, tone, action });

export function Toaster() {
  const items = useToasts((s) => s.items);
  const drop = useToasts((s) => s.drop);
  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-20 z-[70] flex flex-col items-center gap-2 px-3" aria-live="polite">
      <AnimatePresence>
        {items.map((t) => (
          <motion.div
            key={t.id}
            initial={{ opacity: 0, y: 16, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8 }}
            className={clsx(
              "pointer-events-auto flex w-full max-w-[380px] items-center gap-2 rounded-xl px-3 py-2.5 text-[13px] font-medium text-white shadow-lift",
              t.tone === "good" ? "bg-emerald-700" : t.tone === "bad" ? "bg-red-700" : "bg-ink",
            )}
          >
            <span className="flex-1">{t.text}</span>
            {t.action && (
              <button
                className="rounded-md bg-white/15 px-2 py-1 text-xs font-bold hover:bg-white/25"
                onClick={() => {
                  t.action!.run();
                  drop(t.id);
                }}
              >
                {t.action.label}
              </button>
            )}
          </motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

export function Sheet({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  useEffect(() => {
    if (!open) return;
    const h = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [open, onClose]);
  return (
    <AnimatePresence>
      {open && (
        <div className="absolute inset-0 z-[60]">
          <motion.div className="absolute inset-0 bg-black/45" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={onClose} />
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            className="absolute inset-x-0 bottom-0 flex max-h-[88%] flex-col rounded-t-3xl bg-white shadow-lift"
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 320 }}
          >
            <div className="flex items-center justify-between px-5 pb-2 pt-4">
              <div className="mx-auto absolute left-1/2 top-2 h-1 w-10 -translate-x-1/2 rounded-full bg-line" />
              <h3 className="text-base font-extrabold text-ink">{title}</h3>
              <button aria-label="Close" onClick={onClose} className="rounded-full p-1.5 text-ink-3 hover:bg-wash">
                <X size={18} />
              </button>
            </div>
            <div className="no-scrollbar flex-1 overflow-y-auto px-5 pb-4">{children}</div>
            {footer && <div className="border-t border-line px-5 py-3">{footer}</div>}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}

export function Toggle({ on, onChange, label, disabled }: { on: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <button
      role="switch"
      aria-checked={on}
      aria-label={label}
      disabled={disabled}
      onClick={() => onChange(!on)}
      className={clsx("relative h-6 w-11 shrink-0 rounded-full transition", on ? "bg-swiggy" : "bg-line", disabled && "opacity-50")}
    >
      <span className={clsx("absolute top-0.5 h-5 w-5 rounded-full bg-white shadow transition-all", on ? "left-[22px]" : "left-0.5")} />
    </button>
  );
}

export function Check2({ on }: { on: boolean }) {
  return (
    <span className={clsx("flex h-5 w-5 items-center justify-center rounded-md border-2", on ? "border-swiggy bg-swiggy text-white" : "border-line bg-white")}>
      {on && <Check size={13} strokeWidth={3.5} />}
    </span>
  );
}

export function Delta({ before, after, unit = "" }: { before: number; after: number; unit?: string }) {
  const diff = after - before;
  return (
    <span className="tabular inline-flex items-center gap-1.5 text-sm font-bold">
      <span className="text-ink-3 line-through decoration-1">{before}{unit}</span>
      <span aria-hidden>→</span>
      <span className="text-ink">{after}{unit}</span>
      {diff !== 0 && <span className={clsx("rounded px-1 text-[11px]", diff > 0 ? "bg-emerald-50 text-emerald-700" : "bg-red-50 text-red-700")}>{diff > 0 ? `+${diff}` : diff}</span>}
    </span>
  );
}
