"use client";

import { create } from "zustand";
import {
  createSeedState,
  effectSnapshot,
  type AppState,
  type CmdOut,
  type CommandResult,
  type EffectContext,
  type EffectSnapshot,
} from "@/domain";

/**
 * Shared application state. One logical state, many views: the student phone, provider dashboard,
 * operations dashboard and the Demo Studio all read this same state. Commands run in the pure domain engine.
 * State persists to localStorage and is broadcast to other tabs and iframes through a BroadcastChannel,
 * so changes propagate across every interface in real time without any backend.
 */

const STORAGE_KEY = "mealpass-state-v2";
const CHANNEL = "mealpass-sync-v2";
const ORIGIN = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());

export interface LastEffect {
  label: string;
  at: number;
  ctx: EffectContext;
  before: EffectSnapshot;
  after: EffectSnapshot;
}

interface Store {
  state: AppState;
  rev: number;
  hydrated: boolean;
  lastEffect?: LastEffect;
  flashKey: number;
  init: () => void;
  run: <T>(fn: (s: AppState) => CmdOut<T>, opts?: { label?: string; effect?: EffectContext }) => CommandResult<T>;
  replace: (s: AppState) => void;
  reset: () => void;
}

let channel: BroadcastChannel | null = null;

function persist(rev: number, state: AppState, lastEffect?: LastEffect) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ rev, state, lastEffect }));
  } catch {
    /* storage full or unavailable: the in-memory state still works */
  }
  channel?.postMessage({ origin: ORIGIN, rev, state, lastEffect });
}

export const useApp = create<Store>((set, get) => ({
  state: createSeedState(),
  rev: 0,
  hydrated: false,
  flashKey: 0,
  init: () => {
    if (typeof window === "undefined" || get().hydrated) return;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { rev: number; state: AppState; lastEffect?: LastEffect };
        if (parsed.state?.version === 1) set({ state: parsed.state, rev: parsed.rev, lastEffect: parsed.lastEffect });
      }
    } catch {
      /* ignore corrupt storage and keep the seed */
    }
    if ("BroadcastChannel" in window) {
      channel = new BroadcastChannel(CHANNEL);
      channel.onmessage = (e: MessageEvent) => {
        const m = e.data as { origin: string; rev: number; state: AppState; lastEffect?: LastEffect };
        if (!m || m.origin === ORIGIN) return;
        if (m.rev >= get().rev) set({ state: m.state, rev: m.rev, lastEffect: m.lastEffect, flashKey: get().flashKey + 1 });
      };
    }
    window.addEventListener("storage", (e) => {
      if (e.key !== STORAGE_KEY || !e.newValue) return;
      try {
        const parsed = JSON.parse(e.newValue) as { rev: number; state: AppState; lastEffect?: LastEffect };
        if (parsed.rev > get().rev) set({ state: parsed.state, rev: parsed.rev, lastEffect: parsed.lastEffect, flashKey: get().flashKey + 1 });
      } catch {
        /* ignore */
      }
    });
    set({ hydrated: true });
  },
  run: (fn, opts) => {
    const before = get().state;
    const out = fn(before);
    if (!out.result.ok) return out.result;
    if (out.state === before) return out.result; // replayed or no-op
    const rev = Math.max(get().rev + 1, Date.now());
    let lastEffect = get().lastEffect;
    if (opts?.effect) {
      try {
        lastEffect = { label: opts.label ?? "Change", at: Date.now(), ctx: opts.effect, before: effectSnapshot(before, opts.effect), after: effectSnapshot(out.state, opts.effect) };
      } catch {
        /* effect panel is best effort */
      }
    }
    set({ state: out.state, rev, lastEffect, flashKey: get().flashKey + 1 });
    persist(rev, out.state, lastEffect);
    return out.result;
  },
  replace: (s) => {
    const rev = Math.max(get().rev + 1, Date.now());
    set({ state: s, rev, flashKey: get().flashKey + 1 });
    persist(rev, s, get().lastEffect);
  },
  reset: () => {
    const rev = Math.max(get().rev + 1, Date.now());
    const s = createSeedState();
    set({ state: s, rev, lastEffect: undefined, flashKey: get().flashKey + 1 });
    persist(rev, s, undefined);
  },
}));

export const useAppState = () => useApp((s) => s.state);

/** Shorthand for components. */
export function useActiveStudent() {
  const s = useApp((x) => x.state);
  return s.students[s.activeStudentId];
}
