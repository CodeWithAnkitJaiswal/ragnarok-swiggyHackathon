"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { PurchaseLine } from "@/domain";

export interface CartLine extends PurchaseLine {
  id: string;
}

interface CartStore {
  lines: CartLine[];
  add: (l: PurchaseLine) => void;
  remove: (id: string) => void;
  clear: () => void;
}

/**
 * Cart for the unified checkout. One line per meal slot; adding the same slot replaces the line.
 * Kept in sessionStorage so a refresh does not lose it. Hydration is manual (see PhoneShell) to avoid SSR mismatches.
 */
export const useCart = create<CartStore>()(
  persist(
    (set, get) => ({
      lines: [],
      add: (l) => {
        const next = get().lines.filter((x) => x.slot !== l.slot);
        next.push({ ...l, id: `${l.slot}-${l.providerId}-${Date.now()}` });
        set({ lines: next });
      },
      remove: (id) => set({ lines: get().lines.filter((x) => x.id !== id) }),
      clear: () => set({ lines: [] }),
    }),
    { name: "mealpass-cart-v1", storage: createJSONStorage(() => sessionStorage), skipHydration: true },
  ),
);
