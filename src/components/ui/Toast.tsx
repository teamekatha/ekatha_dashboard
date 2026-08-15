"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";

/**
 * Transient notices.
 *
 * A toast reports an *event*, and the same event repeating is still one thing
 * worth saying once. That distinction is the whole design here, because the
 * things that raise toasts in this dashboard are polls and background
 * revalidations: a list that refreshes every five seconds against an API that is
 * down produces a failure every five seconds, and a provider that appends
 * blindly turns one outage into a column of identical red boxes covering the
 * page — which is exactly what it did.
 *
 * So three rules, all enforced here rather than at each call site, because there
 * are a dozen call sites and any one of them could reintroduce the pile:
 *
 * - **A message already on screen is not shown twice.** Its timer is extended
 *   instead, so a recurring failure keeps the notice alive rather than stacking
 *   copies of it.
 * - **A message that has just been shown stays quiet for a while**
 *   (`REPEAT_COOLDOWN_MS`). Without this a four-second toast against a
 *   five-second poll simply reappears forever.
 * - **The stack is capped** (`MAX_VISIBLE`). Whatever else goes wrong, the
 *   dashboard stays usable; the oldest notice drops off rather than the newest
 *   being hidden, since the newest is the one that just happened.
 */

const VISIBLE_MS = 4000;
const REPEAT_COOLDOWN_MS = 30_000;
const MAX_VISIBLE = 3;

type ToastKind = "success" | "error" | "info";

interface Toast {
  id: number;
  message: string;
  kind: ToastKind;
  /** When this notice should disappear. Extended when the same one recurs. */
  expiresAt: number;
}

interface ToastApi {
  success: (m: string) => void;
  error: (m: string) => void;
  info: (m: string) => void;
}

const ToastContext = createContext<ToastApi | null>(null);

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([]);

  /** message → when it was last shown, so a repeat can be held back. */
  const lastShownAt = useRef(new Map<string, number>());

  // One sweep for every toast rather than a timer each: a timer per toast is a
  // timer per *repeat* too, and those were what kept re-adding messages after
  // the state that created them had gone.
  useEffect(() => {
    if (toasts.length === 0) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setToasts((current) => {
        const kept = current.filter((t) => t.expiresAt > now);
        return kept.length === current.length ? current : kept;
      });
    }, 500);
    return () => clearInterval(timer);
  }, [toasts.length]);

  const push = useCallback((message: string, kind: ToastKind) => {
    const text = message.trim();
    if (!text) return;

    const now = Date.now();

    setToasts((current) => {
      const showing = current.find((t) => t.message === text && t.kind === kind);
      if (showing) {
        // Already saying this. Keep it up rather than saying it again.
        return current.map((t) =>
          t === showing ? { ...t, expiresAt: now + VISIBLE_MS } : t,
        );
      }

      const lastShown = lastShownAt.current.get(text);
      if (lastShown !== undefined && now - lastShown < REPEAT_COOLDOWN_MS) return current;

      lastShownAt.current.set(text, now);
      const next = [...current, { id: now + Math.random(), message: text, kind, expiresAt: now + VISIBLE_MS }];
      return next.slice(-MAX_VISIBLE);
    });
  }, []);

  // Stable identity, and not a nicety: pages hold this in the dependency list of
  // the effect that reports load failures. It used to be rebuilt on every
  // provider render — including the render caused by showing a toast — so each
  // notice re-ran those effects and invited the next one.
  const api = useMemo<ToastApi>(
    () => ({
      success: (m) => push(m, "success"),
      error: (m) => push(m, "error"),
      info: (m) => push(m, "info"),
    }),
    [push],
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <div
        className="fixed bottom-6 right-6 z-[100] flex flex-col gap-2"
        role="status"
        aria-live="polite"
      >
        {toasts.map((t) => (
          <div
            key={t.id}
            className={`ek-toast-in max-w-sm rounded-xl px-4 py-3 text-sm font-semibold text-white shadow-lg ${
              t.kind === "success"
                ? "bg-success"
                : t.kind === "error"
                  ? "bg-danger"
                  : "bg-ink"
            }`}
          >
            {t.message}
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast(): ToastApi {
  const ctx = useContext(ToastContext);
  if (!ctx) throw new Error("useToast must be used within ToastProvider");
  return ctx;
}
