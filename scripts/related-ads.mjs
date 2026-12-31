import { categorySlugMap, districts } from "../src/lib/catalog.js";
import { cityLinks, cityPath } from "../src/lib/localPages.js";
import { excerpt } from "../src/lib/searchContent.js";
import { formatPrice, locationLabel } from "../src/lib/listing.js";
import { readListings } from "../src/lib/publicListings.js";
import { validSlug } from "./generate-sitemap.mjs";

// Use one small anonymous projection across ad visits in a warm function.
// Never cache a session, a full listing, or a failed read.
const limit = 250;
let snapshot;
let pending;
export async function inventory() {
  const origin = process.env.VITE_SUPABASE_URL;
  if (snapshot?.origin === origin && snapshot?.until > Date.now()) return snapshot.items;
  if (pending) return pending;
  const url = new URL("/rest/v1/ads", origin);
  url.search = new URLSearchParams({
    select: "slug,status,title,category,location,city,price_lkr,image_url",
    status: "eq.approved", slug: "not.is.null",
    order: "approved_at.desc.nullslast,id.asc", limit: String(limit),
  }).toString();
  pending = readListings(url, {
    credentials: "omit", headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
    signal: AbortSignal.timeout(1200),
  }).then(items => {
    snapshot = { origin, items, until: Date.now() + 30_000 };
    return items;
  }).finally(() => { pending = undefined; });
  return pending;
}

// Preserve newest-first order within each distance group. City eligibility
// uses all categories in the district, just as the sitemap does.
export function selectMatches(ad, items) {
  const active = items.filter(row => row.status === "approved" && validSlug(row.slug));
  const area = districts.includes(ad.location) && ad.city && cityPath(ad.location, ad.city);
  const townPath = area && cityLinks(active, ad.location).some(([path]) => path === area) ? area : null;
  const seen = new Set([ad.slug]);
  const groups = [[], [], []];
  for (const row of active) {
    if (row.category !== ad.category || !row.title?.trim() || seen.has(row.slug)) continue;
    seen.add(row.slug);
    const local = ad.location && row.location === ad.location;
    const priority = local ? (area && row.city === ad.city ? 0 : 1) : 2;
    groups[priority].push(row);
  }
  const matches = groups.flat().slice(0, 4).map(row => ({
    slug: row.slug, title: excerpt(row.title, 80),
    place: locationLabel(row) || "Sri Lanka", price: formatPrice(row.price_lkr),
    image: /^https:\/\//i.test(row.image_url || "") ? row.image_url : null,
  }));
  return { slug: ad.slug, townPath, matches };
}

export async function discoveryFor(slug) {
  try {
    const items = await inventory();
    let ad = items.find(row => row.slug === slug && row.status === "approved");
    if (!ad && items.length === limit && validSlug(slug)) {
      const url = new URL("/rest/v1/ads", process.env.VITE_SUPABASE_URL);
      url.search = new URLSearchParams({
        select: "slug,status,category,location,city", status: "eq.approved", slug: "eq." + slug, limit: "1",
      }).toString();
      const [older] = await readListings(url, {
        credentials: "omit", headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
        signal: AbortSignal.timeout(1000),
      });
      if (older?.status === "approved" && older.slug === slug) ad = older;
    }
    if (!ad || !Object.hasOwn(categorySlugMap, ad.category)) return null;
    return selectMatches(ad, items);
  } catch {
    // An unavailable optional feed must never take the main ad offline.
    return null;
  }
}
