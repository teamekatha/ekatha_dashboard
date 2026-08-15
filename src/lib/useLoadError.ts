"use client";

import { useEffect } from "react";
import { ApiError, isLeavingForLogin } from "./api";
import { useToast } from "@/components/ui/Toast";

/**
 * What a page should do when the data it needs did not arrive.
 *
 * Every list and detail page had its own copy of "if (error) toast.error(...)",
 * which is wrong in three ways at once, and wrong identically in seven places:
 * it re-fires on every failed revalidation rather than on the failure; it
 * reports a dead session as a fetch error instead of sending the user to log in;
 * and it announces a permission problem in a box that vanishes after four
 * seconds, leaving an empty page behind with no explanation.
 *
 * So the rules live here:
 *
 * - **401 says nothing.** `api()` is already navigating to the login page. A
 *   toast about it would be noise on the way out, and there would be one per
 *   request in flight.
 * - **403 says nothing either.** The page is not the user's to see; the layout
 *   answers that with a screen that stays put, not a notice that fades.
 * - **Anything else is reported once** and also handed back, so the page can
 *   say what happened where the content would have been. A toast is how you
 *   learn something just went wrong; it is not how you learn why the table in
 *   front of you is empty.
 *
 * Returns the message to render inline, or null when there is nothing to say.
 */
export function useLoadError(error: unknown, fallback: string): string | null {
  const toast = useToast();
  const message = describeLoadError(error, fallback);

  useEffect(() => {
    if (message) toast.error(message);
  }, [message, toast]);

  return message;
}

/** The same decision without the toast, for callers that only want the text. */
export function describeLoadError(error: unknown, fallback: string): string | null {
  if (!error) return null;
  if (isLeavingForLogin()) return null;

  if (error instanceof ApiError) {
    if (error.status === 401 || error.status === 403) return null;
    return error.message || fallback;
  }

  // A `fetch` that never reached the server rejects with a TypeError whose
  // message is "Failed to fetch" — true, and useless to a reviewer. Say the
  // thing they can act on instead.
  if (error instanceof TypeError) {
    return "Can't reach the server. Check your connection — this page will refresh itself once it's back.";
  }

  return error instanceof Error ? error.message || fallback : fallback;
}
