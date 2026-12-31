import { homePageSize, publicListings, readListings } from "./publicListings";
import type { DbAd } from "./adCards";

// This element is inside #root, so it disappears on the initial React mount.
// Client-side navigation will never pick up a previous document's preview.
export function initialCards(doc: Document): DbAd[] | null {
  const raw = doc.querySelector('#root > script#initial-ads[type="application/json"]')?.textContent;
  if (!raw) return null;
  try {
    const cards = JSON.parse(raw);
    if (Array.isArray(cards) && cards.length > 0 && cards.length <= homePageSize &&
        cards.every(ad => ad && typeof ad.id === "string" && typeof ad.slug === "string" &&
          /^[a-z0-9_-]+$/i.test(ad.slug) && typeof ad.title === "string" && typeof ad.description === "string")) {
      return cards.map(ad => ({ ...ad, contact_phone: null, additional_image_urls: null }));
    }
  } catch { /* Fall back to the existing cache and public feed. */ }
  return null;
}

// A slow direct request can still win while the same-origin fallback is running.
export type PublicPart = "browse" | "first" | "more" | "directory" | "ad" | "blog" | "blogs";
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
