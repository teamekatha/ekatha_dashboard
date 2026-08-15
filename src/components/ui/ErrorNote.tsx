"use client";

/**
 * What went wrong, said where the missing content would have been.
 *
 * A toast is the wrong place for this: it fades, and what it leaves behind is a
 * page that looks empty rather than broken — a reviewer reads "no applications"
 * when the truth is "we couldn't ask". This stays until the data arrives.
 */
export default function ErrorNote({
  message,
  onRetry,
}: {
  message: string;
  onRetry?: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-center gap-3 rounded-xl border border-danger/25 bg-danger/5 px-5 py-4 text-center text-sm text-ink">
      <span aria-hidden className="text-lg">
        ⚠️
      </span>
      <span className="font-medium">{message}</span>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-ink shadow-sm transition hover:bg-surface"
        >
          Try again
        </button>
      )}
    </div>
  );
}
