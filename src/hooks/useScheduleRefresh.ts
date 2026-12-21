import { useEffect, useRef } from "react";

// Only refresh the visible dashboard. The database publishes even when every
// tab is closed. Retry after a delayed job or a temporary connection failure.
export function useScheduleRefresh(
  ads: { status: string; scheduled_at: string | null }[],
  refresh: () => Promise<void>,
) {
  const handler = useRef(refresh);
  handler.current = refresh;
  const next = ads.reduce((soonest, row) => {
    if (row.status !== "scheduled" || !row.scheduled_at) return soonest;
    const ts = Date.parse(row.scheduled_at);
    return Number.isFinite(ts) ? Math.min(soonest, ts) : soonest;
  }, Infinity);

  useEffect(() => {
    if (!Number.isFinite(next)) return;
    let timer: number;
    let stopped = false;
    let busy = false;
    const plan = () => {
      clearTimeout(timer);
      if (stopped || document.hidden || busy) return;
      const wait = next - Date.now() + 1500;
      timer = window.setTimeout(check, wait > 0 ? Math.min(wait, 86400000) : 10000);
    };
    const check = async () => {
      if (busy || stopped || document.hidden) return;
      if (Date.now() >= next) {
        busy = true;
        try { await handler.current(); }
        finally { busy = false; plan(); }
      } else plan();
    };
    plan();
    document.addEventListener("visibilitychange", check);
    return () => {
      stopped = true;
      clearTimeout(timer);
      document.removeEventListener("visibilitychange", check);
    };
  }, [next]);
}
