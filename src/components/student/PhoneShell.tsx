"use client";

import clsx from "clsx";
import { CalendarDays, Compass, Home, Soup, UserRound } from "lucide-react";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { Suspense, useEffect, type ReactNode } from "react";
import { useApp } from "@/store/app";
import { useCart } from "@/store/cart";
import { ConceptBanner, Toaster } from "@/components/ui";

const NAV = [
  { href: "/", label: "Swiggy", icon: Home },
  { href: "/mealpass", label: "MealPass", icon: Soup },
  { href: "/mealpass/calendar", label: "My week", icon: CalendarDays },
  { href: "/mealpass/discover", label: "Discover", icon: Compass },
  { href: "/mealpass/profile", label: "Account", icon: UserRound },
];

function Shell({ children }: { children: ReactNode }) {
  const path = usePathname();
  const embed = useSearchParams().get("embed") === "1";
  const init = useApp((s) => s.init);
  const hydrated = useApp((s) => s.hydrated);
  useEffect(() => {
    init();
    void useCart.persist.rehydrate();
  }, [init]);
  const active = (href: string) => (href === "/" ? path === "/" : href === "/mealpass" ? path === "/mealpass" : path.startsWith(href));

  return (
    <div className={clsx("flex min-h-dvh items-start justify-center", !embed && "md:bg-gradient-to-b md:from-slate-200 md:to-slate-300 md:py-6")}>
      <div
        className={clsx(
          "relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-wash",
          !embed && "md:h-[860px] md:rounded-[44px] md:border-[10px] md:border-ink md:shadow-lift",
        )}
        data-testid="phone"
      >
        <ConceptBanner compact />
        <main className="no-scrollbar relative flex-1 overflow-y-auto overflow-x-hidden pb-24" id="phone-scroll">
          {hydrated ? children : <div className="p-6 text-sm text-ink-3">Loading…</div>}
        </main>
        <nav aria-label="Primary" className="absolute inset-x-0 bottom-0 z-40 grid grid-cols-5 border-t border-line bg-white/95 pb-2 pt-1.5 backdrop-blur">
          {NAV.map(({ href, label, icon: Icon }) => (
            <Link
              key={href}
              href={embed ? `${href}?embed=1` : href}
              className={clsx("flex flex-col items-center gap-0.5 py-1 text-[10.5px] font-semibold", active(href) ? "text-swiggy" : "text-ink-3")}
              aria-current={active(href) ? "page" : undefined}
            >
              <Icon size={21} strokeWidth={active(href) ? 2.6 : 2} />
              {label}
            </Link>
          ))}
        </nav>
        <Toaster />
      </div>
    </div>
  );
}

export default function PhoneShell({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Shell>{children}</Shell>
    </Suspense>
  );
}
