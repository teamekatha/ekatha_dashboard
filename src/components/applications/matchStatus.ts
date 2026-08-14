import type { MatchStatus } from "@/lib/types";

/**
 * One word per verdict, shared by the on-screen comparison table and the
 * printed sheet. A reviewer reads the two side by side — the printout is what
 * goes to the committee — so the wording must not be able to drift apart.
 */
export const MATCH_LABEL: Record<MatchStatus, string> = {
  MATCHED: "Matched",
  FOUND: "Found",
  MISMATCH: "Mismatch",
  REVIEW: "Check",
  NOT_FOUND: "Not found",
  SINGLE_SOURCE: "One source",
  NA: "N/A",
};

/**
 * The same colour system as the screen, as literal ink/paper values.
 *
 * The screen carries it in Tailwind classes, which a hand-written print
 * stylesheet in a detached document cannot reference — and the colours are the
 * fastest read on the page, so a monochrome printout would lose the one thing
 * the table is scanned for.
 */
export const MATCH_PRINT_COLOR: Record<MatchStatus, { fg: string; bg: string }> = {
  MATCHED: { fg: "#065f46", bg: "#d1fae5" },
  FOUND: { fg: "#065f46", bg: "#d1fae5" },
  MISMATCH: { fg: "#9f1239", bg: "#ffe4e6" },
  REVIEW: { fg: "#92400e", bg: "#fef3c7" },
  NOT_FOUND: { fg: "#9f1239", bg: "#fff1f2" },
  SINGLE_SOURCE: { fg: "#1d4ed8", bg: "#eff6ff" },
  NA: { fg: "#6b7280", bg: "#f4f4f5" },
};
