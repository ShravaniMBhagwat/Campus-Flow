import { useEffect, useRef } from "react";

/**
 * Schedules non-overlapping ~30s background polls that pause when the browser tab
 * is hidden and trigger a clean refresh when the tab becomes visible again.
 */
export function useAdminPolling({
  enabled = true,
  intervalMs = 30000,
  onPoll,
}) {
  const timerRef = useRef(null);
  const inFlightRef = useRef(false);
  const onPollRef = useRef(onPoll);
  onPollRef.current = onPoll;

  useEffect(() => {
    if (!enabled) {
      clearTimeout(timerRef.current);
      inFlightRef.current = false;
      return undefined;
    }

    let active = true;

    async function runPoll() {
      if (!active || document.hidden || inFlightRef.current) return;
      inFlightRef.current = true;
      let shouldContinue = true;
      try {
        const result = await onPollRef.current?.();
        if (result === false) {
          shouldContinue = false;
        }
      } finally {
        inFlightRef.current = false;
        if (active && shouldContinue && !document.hidden) {
          scheduleNext();
        }
      }
    }

    function scheduleNext() {
      clearTimeout(timerRef.current);
      if (!active || document.hidden) return;
      timerRef.current = setTimeout(runPoll, intervalMs);
    }

    function handleVisibilityChange() {
      if (document.hidden) {
        clearTimeout(timerRef.current);
      } else if (active) {
        runPoll();
      }
    }

    scheduleNext();
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      active = false;
      clearTimeout(timerRef.current);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, [enabled, intervalMs]);
}
