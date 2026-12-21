import { publicSupabase } from "@/lib/publicSupabase";

// A visitor sees only approved rows. Check the newest ID just after each
// minute, and fetch the full list again only when its head actually changes.
export function watchPublications(
  newest: () => string | null | undefined,
  reload: () => Promise<void>,
  category?: string | null,
  district?: string | null,
) {
  let stopped = false;
  let pending = false;
  let timer: number;

  function plan() {
    window.clearTimeout(timer);
    if (stopped || pending || document.hidden) return;
    const delay = 60000 - ((Date.now() - 2500) % 60000);
    timer = window.setTimeout(check, delay);
  }

  async function check() {
    if (stopped || pending || document.hidden) return;
    const current = newest();
    if (current === undefined) return plan();
    pending = true;
    try {
      let request = publicSupabase.from("ads").select("id")
        .eq("status", "approved")
        .order("approved_at", { ascending: false, nullsFirst: false }).order("id").limit(1);
      if (category || district) request = request.not("slug", "is", null);
      if (category) request = request.eq("category", category);
      if (district) request = request.eq("location", district);
      const { data, error } = await request;
      if (!stopped && !error && data && (data[0]?.id ?? null) !== current) await reload();
    } catch {
      // Preserve the current page on a temporary outage and retry next minute.
    } finally {
      pending = false;
      plan();
    }
  }

  plan();
  document.addEventListener("visibilitychange", check);
  return () => {
    stopped = true;
    window.clearTimeout(timer);
    document.removeEventListener("visibilitychange", check);
  };
}
