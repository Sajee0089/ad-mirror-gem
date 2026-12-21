import { readFileSync } from "node:fs";
import { join } from "node:path";
import { CATEGORIES, MAIN_SITE_URL } from "../src/config/catalog.js";
import { districts } from "../src/data/districts.js";
import { districtSlug, isThin, MIN_LOCAL_LISTINGS } from "../src/lib/searchPages.js";

export { CATEGORIES as API_CATEGORIES, MAIN_SITE_URL, districts as API_DISTRICTS,
  districtSlug as districtToSlug, isThin as isThinAdRow, MIN_LOCAL_LISTINGS as MIN_COMBO_ADS_FOR_INDEX };
export const districtFromSlug = (slug: string) => districts.find((d) => districtSlug(d) === slug);
export const categoryFromSlug = (slug: string) => CATEGORIES.find((c) => c.slug === slug);
export const categoryByName = (name?: string | null) => CATEGORIES.find((c) => c.name === name);

type PublicSettings = { url?: string; anonKey?: string; adultBase?: string };
let bundled: PublicSettings | undefined;
function buildSettings(): PublicSettings {
  if (!bundled) {
    try {
      bundled = JSON.parse(readFileSync(join(process.cwd(), "seo-runtime", "public.json"), "utf8"));
    } catch { return {}; }
  }
  return bundled || {};
}

export function getCanonicalBase(adult: boolean): string {
  const raw = process.env.VITE_ADULT_BASE_URL || process.env.ADULT_BASE_URL || buildSettings().adultBase;
  return adult && raw?.trim() ? raw.trim().replace(/\/+$/, "") : MAIN_SITE_URL;
}

// Use the anonymous Data API only. Never send a visitor session or a privileged key.
export async function fetchSupabase<T>(restPath: string): Promise<T[]> {
  const runtimeUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const runtimeKey = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const cfg = buildSettings();
  const url = (runtimeUrl || cfg.url || "").trim().replace(/\/+$/, "");
  const key = (runtimeKey || (runtimeUrl && url !== cfg.url ? "" : cfg.anonKey) || "").trim();
  if (!url || !key || key.startsWith("sb_secret_")) throw new Error("Missing public catalog configuration");
  const headers: Record<string, string> = { apikey: key, Accept: "application/json" };
  if (!key.startsWith("sb_publishable_")) headers.Authorization = "Bearer " + key;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const res = await fetch(url + "/rest/v1/" + restPath, { headers, signal: controller.signal });
    if (!res.ok) throw new Error("Public catalog unavailable (" + res.status + ")");
    const data = await res.json();
    if (!Array.isArray(data)) throw new Error("Invalid catalog response");
    return data;
  } finally {
    clearTimeout(timer);
  }
}

// PostgREST can cap a response even when a higher limit is requested.
export async function fetchAll<T>(query: string): Promise<T[]> {
  const batchSize = 500;
  const rows: T[] = [];
  for (;;) {
    const batch = await fetchSupabase<T>(query + "&limit=" + batchSize + "&offset=" + rows.length);
    rows.push(...batch);
    if (batch.length < batchSize) return rows;
  }
}

export function escapeHtml(str = ""): string {
  return String(str).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#39;");
}
export const escapeXml = escapeHtml;

export function deduplicateAds<T extends {
  slug?: string | null; title?: string | null; contact_phone?: string | null;
  category?: string | null; location?: string | null; description?: string | null;
}>(ads: T[]): T[] {
  const seen = new Set<string>();
  return ads.filter((ad) => {
    const title = (ad.title || "").toLowerCase().replace(/\s+/g, " ").trim();
    const phone = (ad.contact_phone || "").replace(/\D/g, "");
    if (!title || !phone) return true;
    const key = JSON.stringify([title, phone, ad.category, ad.location, ad.description?.trim()]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

export function toIsoDate(iso?: string | null): string | null {
  if (!iso) return null;
  const d = new Date(iso);
  return Number.isNaN(d.getTime()) ? null : d.toISOString().split("T")[0];
}
