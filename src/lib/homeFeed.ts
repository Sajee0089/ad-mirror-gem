import { publicListings, readListings } from "./publicListings";

// A slow direct request can still win while the same-origin fallback is running.
export type PublicPart = "first" | "more" | "directory" | "ad" | "blog" | "blogs";
export async function loadBatch(part: PublicPart, parent: AbortSignal, filters: Record<string, string> = {}) {
  const controller = new AbortController();
  const stop = () => controller.abort();
  if (parent.aborted) throw new Error("Cancelled");
  parent.addEventListener("abort", stop, { once: true });
  let startBackup!: () => void;
  const backupReady = new Promise<void>(resolve => { startBackup = resolve; });
  const delay = setTimeout(startBackup, 4000);
  const deadline = setTimeout(stop, 15000);
  const { signal } = controller;
  try {
    const direct = Promise.resolve().then(() => publicListings(
      import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, part, signal, filters
    ));
    direct.catch(startBackup);
    const backup = backupReady.then(() => {
      if (signal.aborted) throw new Error("Cancelled");
      return readListings("/listing-feed?" + new URLSearchParams({ part, ...filters }), { signal, credentials: "omit" });
    });
    return await Promise.any([direct, backup]);
  } finally {
    clearTimeout(delay);
    clearTimeout(deadline);
    parent.removeEventListener("abort", stop);
    stop();
  }
}
