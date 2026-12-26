import {
  API_CATEGORIES, API_DISTRICTS, MAIN_SITE_URL, categoryByName, deduplicateAds, districtToSlug,
  escapeXml, fetchAll, getCanonicalBase, toIsoDate,
} from "./_seoShared.js";
import { isThin, MIN_LOCAL_LISTINGS, staticPages, validSlug, type Listing } from "../src/lib/searchPages.js";

type Ad = Listing & { contact_phone?: string | null; updated_at?: string | null; approved_at?: string | null };
type Post = { slug: string; updated_at?: string | null; created_at?: string | null };

function entry(path: string, date?: string | null) {
  const last = toIsoDate(date);
  return `  <url><loc>${escapeXml(MAIN_SITE_URL + path)}</loc>${last ? "<lastmod>" + last + "</lastmod>" : ""}</url>\n`;
}
const xmlStart = '<?xml version="1.0" encoding="UTF-8"?>\n';
const xmlns = 'xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"';
const urlset = (items: string[]) => xmlStart + "<urlset " + xmlns + ">\n" + items.join("") + "</urlset>\n";
const missing = { status: 404, xml: xmlStart + "<error>Unknown sitemap</error>" };

export function sitemapParts(rows: Ad[], blogs: Post[]) {
  const parts = new Map<string, string[]>();
  const add = (key: string, tag: string) => {
    const list = parts.get(key) || [];
    list.push(tag);
    parts.set(key, list);
  };
  add("static", entry("/"));
  for (const path of Object.keys(staticPages)) add("static", entry(path));

  const ads = deduplicateAds(rows.filter((ad) => validSlug(ad.slug)));
  const counts = new Map<string, number>();
  const increment = (key: string) => counts.set(key, (counts.get(key) || 0) + 1);
  let standard = 0;
  for (const ad of ads) {
    increment(ad.category);
    if (ad.location) {
      increment(ad.location);
      increment(ad.location + "/" + ad.category);
    }
    const adult = Boolean(categoryByName(ad.category)?.adult);
    if (isThin(ad) || getCanonicalBase(adult) !== MAIN_SITE_URL) continue;
    const part = adult ? "adult" : "ads-" + (Math.floor(standard++ / 10000) + 1);
    // Views and favourites can touch updated_at. Omit optional lastmod if
    // we cannot distinguish a later edit from a counter update.
    const published = toIsoDate(ad.approved_at);
    const updated = toIsoDate(ad.updated_at);
    add(part, entry("/ad/" + encodeURIComponent(ad.slug!), !updated || updated === published ? published : null));
  }
  for (const district of API_DISTRICTS) {
    if (counts.has(district)) add("districts", entry("/district/" + districtToSlug(district)));
  }
  for (const c of API_CATEGORIES) {
    if (!counts.has(c.name) || getCanonicalBase(c.adult) !== MAIN_SITE_URL) continue;
    const part = c.adult ? "adult" : "categories";
    add(part, entry("/" + c.slug));
    for (const district of API_DISTRICTS) {
      if ((counts.get(district + "/" + c.name) || 0) >= MIN_LOCAL_LISTINGS) {
        add(part, entry("/" + districtToSlug(district) + "/" + c.slug));
      }
    }
  }
  for (const b of blogs) {
    if (!validSlug(b.slug)) continue;
    if (!parts.has("blog")) add("blog", entry("/blog"));
    add("blog", entry("/blog/" + encodeURIComponent(b.slug), b.updated_at || b.created_at));
  }
  for (const base of ["adult", "blog"]) {
    const items = parts.get(base);
    if (!items || items.length <= 10000) continue;
    parts.set(base, items.slice(0, 10000));
    for (let i = 10000; i < items.length; i += 10000) {
      parts.set(base + "-" + (i / 10000 + 1), items.slice(i, i + 10000));
    }
  }
  return parts;
}

export function serializeSitemap(type: string, parts: Map<string, string[]>) {
  if (type === "index") {
    const index = Array.from(parts.keys(), (part) =>
      `  <sitemap><loc>${MAIN_SITE_URL}/sitemaps/${part}.xml</loc></sitemap>\n`);
    return { status: 200, xml: xmlStart + "<sitemapindex " + xmlns + ">\n" + index.join("") + "</sitemapindex>\n" };
  }
  const records = parts.get(type);
  return records ? { status: 200, xml: urlset(records) } : missing;
}

export async function buildSitemapXml(type: string) {
  if (!/^(index|static|categories|districts|ads-[1-9]\d*|(?:blog|adult)(?:-[1-9]\d*)?)$/.test(type)) return missing;
  try {
    const [ads, blogs] = await Promise.all([
      fetchAll<Ad>("ads?select=slug,title,category,location,description,image_url,contact_phone,updated_at,approved_at" +
        "&status=eq.approved&slug=not.is.null&order=approved_at.desc.nullslast,id.asc"),
      fetchAll<Post>("blog_posts?select=slug,updated_at,created_at&order=created_at.desc,id.asc"),
    ]);
    return serializeSitemap(type, sitemapParts(ads, blogs));
  } catch {
    return { status: 503, xml: xmlStart + "<error>Catalog temporarily unavailable</error>" };
  }
}

type SitemapResponse = { statusCode: number; setHeader(name: string, value: string): void; end(xml: string): void };
export default async function handler(req: { query?: { type?: string | string[] } }, res: SitemapResponse) {
  const { status, xml } = await buildSitemapXml(String(req.query?.type || "index").replace(/\.xml$/i, ""));
  res.statusCode = status;
  res.setHeader("Content-Type", "application/xml; charset=utf-8");
  res.setHeader("Cache-Control", "no-store, max-age=0");
  res.setHeader("CDN-Cache-Control", "no-store");
  res.setHeader("Vercel-CDN-Cache-Control", "no-store");
  if (status === 503) res.setHeader("Retry-After", "120");
  res.end(xml);
}
