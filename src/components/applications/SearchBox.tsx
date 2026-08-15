"use client";

import { useEffect, useRef, useState } from "react";

/**
 * One box over the queue, for whatever the reviewer happens to be holding: a
 * printed record carrying `EKA-2026-4F3A9C2B`, a name, or the mobile number the
 * applicant called from.
 *
 * The typed text is held here and released on a delay, so a request goes out per
 * pause rather than per keystroke — this list is polled while OCR is running and
 * does not need a second request racing it on every letter. The delay is short
 * enough that a pasted number feels immediate.
 */
const DEBOUNCE_MS = 250;

export default function SearchBox({
  onChange,
  placeholder = "Search by application no., name or mobile…",
  resultCount,
}: {
  onChange: (value: string) => void;
  placeholder?: string;
  /** Shown once a search is active, so an empty table reads as "no matches". */
  resultCount?: number;
}) {
  const [text, setText] = useState("");

  // `onChange` is typically an inline setState, so a new function identity every
  // render. Held in a ref to keep it out of the debounce's dependencies —
  // otherwise the timer resets on each parent render and nothing is ever sent.
  const latest = useRef(onChange);
  useEffect(() => {
    latest.current = onChange;
  });

  useEffect(() => {
    const t = setTimeout(() => latest.current(text.trim()), DEBOUNCE_MS);
    return () => clearTimeout(t);
  }, [text]);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative flex-1 sm:max-w-md">
        <span
          aria-hidden
          className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-sm text-muted"
        >
          🔍
        </span>
        <input
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={placeholder}
          aria-label={placeholder}
          className="w-full rounded-xl border border-line bg-white py-2 pl-9 pr-3 text-sm text-ink outline-none placeholder:text-muted focus:border-saffron"
        />
      </div>
      {text.trim() !== "" && resultCount !== undefined && (
        <span className="text-xs text-muted">
          {resultCount === 0
            ? "No matches"
            : `${resultCount} ${resultCount === 1 ? "match" : "matches"}`}
        </span>
      )}
    </div>
  );
}
