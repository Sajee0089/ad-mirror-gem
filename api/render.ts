import type { ServerResponse } from "node:http";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import {
  API_CATEGORIES, API_DISTRICTS, MAIN_SITE_URL, categoryByName, categoryFromSlug,
  deduplicateAds, districtFromSlug, districtToSlug, escapeHtml as esc, fetchAll,
  fetchSupabase, getCanonicalBase,
} from "./_seoShared.js";
import {
  adMeta, BLOG_DESCRIPTION, BLOG_TITLE, blogMeta, collectionSchemas, DEFAULT_IMAGE,
  homeBrowse, INDEX_ROBOTS, listingMeta, MIN_LOCAL_LISTINGS, PAGE_SIZE, pageFrom, pagePath, staticPages,
  validSlug, truncate, publishedDate, relatedListings, type Listing,
} from "../src/lib/searchPages.js";

interface AdRow extends Listing {
  slug: string;
  contact_phone?: string | null;
  status?: string;
}
interface BlogRow {
  slug: string; title: string; excerpt: string | null; content?: string; author?: string;
  image_url?: string | null; updated_at?: string; created_at?: string;
}
interface Page {
  title: string; description: string; canonical: string; h1: string; intro: string;
  body?: string; noIndex?: boolean; ogImage?: string; ogType?: string; schemas?: object[];
  isAdult?: boolean; status?: number; adPreview?: { slug: string; lead: string }; firstPhoto?: string;
}
type Snapshot = { ads: AdRow[]; blogs: BlogRow[] };

const AD_QUERY = "ads?select=slug,title,description,category,location,image_url,contact_phone,status,approved_at" +
  "&status=eq.approved&slug=not.is.null&order=approved_at.desc.nullslast,id.asc";
const BLOG_QUERY = "blog_posts?select=slug,title,excerpt,content,image_url,author,updated_at,created_at";
const blogList = () => fetchAll<BlogRow>(BLOG_QUERY + "&order=created_at.desc,id.asc");
const activeAds = () => fetchAll<AdRow>(AD_QUERY);

export async function loadSnapshot(): Promise<Snapshot> {
  const [ads, blogs] = await Promise.all([activeAds(), blogList()]);
  return { ads, blogs };
}

function anchor(path: string, label: string) {
  return `<a href="${esc(path)}">${esc(label)}</a>`;
}

function photoSource(url?: string | null) {
  const src = url?.trim();
  if (!src || /[\s"<>\\]/.test(src)) return;
  if (src.startsWith("/") && !src.startsWith("//")) return src;
  if (!/^https:\/\//i.test(src)) return;
  try {
    const parsed = new URL(src);
    if (!parsed.username && !parsed.password) return src;
  } catch { /* Ignore malformed image URLs. */ }
}

function adLinks(ads: AdRow[]) {
  return ads.length ? "<ul>" + ads.map((ad) => {
    const path = "/ad/" + encodeURIComponent(ad.slug);
    return `<li>${anchor(path, truncate(ad.title, 95))} <span>${esc(ad.location || "Sri Lanka")}</span></li>`;
  }).join("") + "</ul>" : "";
}

function pagination(path: string, page: number, total: number) {
  if (total < 2) return "";
  const links: string[] = [];
  const pages = new Set([1, page - 1, page, page + 1, total]);
  for (const i of pages) {
    if (i < 1 || i > total) continue;
    if (i === page) links.push(`<span aria-current="page">${i}</span>`);
    else {
      const rel = i === page - 1 ? ' rel="prev"' : i === page + 1 ? ' rel="next"' : "";
      links.push(`<a href="${esc(pagePath(path, i))}"${rel}>${i}</a>`);
    }
  }
  return `<nav aria-label="Pagination">${links.join(" ")}</nav>`;
}

function missing(path: string, status = 404): Page {
  const h1 = status === 410 ? "Ad no longer available" : "Page not found";
  const message = "This page is unavailable. Browse the current listings on Ads SL.";
  return { status, h1, title: h1 + " | Ads SL", intro: message, description: message,
    canonical: MAIN_SITE_URL + path, noIndex: true, body: anchor("/", "Browse current ads") };
}

function browseLinks(ads: AdRow[], category: string | null, district: string | null, home?: ReturnType<typeof homeBrowse>) {
  if (home) {
    const items = [...home.categories, ...home.areas, ...home.local];
    return items.length ? '<nav aria-label="Browse listings">' +
      items.map(item => anchor(item.href, item.label)).join(" · ") + "</nav>" : "";
  }
  const links: string[] = [];
  if (category) links.push(anchor("/" + categoryByName(category)!.slug, "All " + category + " listings"));
  if (district) links.push(anchor("/district/" + districtToSlug(district), "All ads in " + district));
  if (!category) {
    for (const c of API_CATEGORIES) {
      const matches = ads.filter((a) => a.category === c.name).length;
      if (!matches) continue;
      const local = district && matches >= MIN_LOCAL_LISTINGS;
      links.push(anchor((local ? "/" + districtToSlug(district) : "") + "/" + c.slug,
        local ? c.name + " in " + district : c.name));
    }
  }
  if (!district) {
    for (const d of API_DISTRICTS) {
      const count = ads.filter((a) => a.location === d).length;
      if (!count) continue;
      const local = category && count >= MIN_LOCAL_LISTINGS;
      links.push(anchor(local ? "/" + districtToSlug(d) + "/" + categoryByName(category)!.slug
        : "/district/" + districtToSlug(d), local ? category + " in " + d : "Ads in " + d));
    }
  }
  return links.length ? '<nav aria-label="Browse listings">' + links.join(" · ") + "</nav>" : "";
}

async function buildPage(route: string, snapshot?: Snapshot): Promise<Page> {
  const url = new URL(route, MAIN_SITE_URL);
  const path = url.pathname.replace(/\/+$/, "") || "/";
  const page = pageFrom(url.searchParams);
  if (page === null || url.origin !== MAIN_SITE_URL) return missing(path);
  const parts = path === "/" ? [] : path.slice(1).split("/");
  if (parts.length > 2) return missing(path);
  const [first, second] = parts;
  let slug = "";
  try { slug = decodeURIComponent(second || ""); } catch { return missing(path); }
  if (parts.length === 2 && !validSlug(slug)) return missing(path);
  const fixed = staticPages[path as keyof typeof staticPages];
  if (fixed) {
    if (page > 1) return missing(path);
    return { ...fixed, intro: fixed.description, canonical: MAIN_SITE_URL + path };
  }

  // Match ad and article details before the generic /district/category pattern.
  if (first === "blog" || (first === "blogs" && !second)) {
    if (page > 1) return missing(path);
    if (!second) {
      const blogs = (snapshot?.blogs ?? await blogList()).filter((b) => validSlug(b.slug));
      const items = blogs.map((b) => "<li>" + anchor("/blog/" + encodeURIComponent(b.slug), b.title) + "</li>");
      return { title: BLOG_TITLE, h1: "Ads SL Blog", description: BLOG_DESCRIPTION, intro: BLOG_DESCRIPTION,
        canonical: MAIN_SITE_URL + "/blog", noIndex: !items.length,
        body: items.length ? "<ul>" + items.join("") + "</ul>" : "" };
    }
    const post = snapshot ? snapshot.blogs.find((b) => b.slug === slug)
      : (await fetchSupabase<BlogRow>(BLOG_QUERY + "&slug=eq." + encodeURIComponent(slug) + "&limit=1"))[0];
    if (!post || post.slug !== slug) return missing(path);
    return { ...blogMeta(post), h1: post.title, intro: post.excerpt || "",
      body: '<article style="white-space:pre-wrap">' + esc(post.content) + "</article>" + anchor("/blog", "All guides") };
  }

  const isAd = first === "ad" && Boolean(second);
  if (isAd && page > 1) return missing(path);
  const district = first === "district" ? districtFromSlug(slug) : second && !isAd ? districtFromSlug(first) : null;
  const group = !first || isAd || first === "district" ? null : categoryFromSlug(second || first);
  if (first === "district" && !district) return missing(path);
  if (first && !isAd && first !== "district" && (!group || (second && !district))) return missing(path);

  const rows = (snapshot?.ads ?? await activeAds()).filter((a) =>
    validSlug(a.slug) && (!a.status || a.status === "approved"));
  if (isAd) {
    const ad = rows.find((a) => a.slug === slug);
    if (!ad) {
      if (snapshot) return missing(path);
      // RLS normally hides unavailable rows. Never expose their details.
      const [record] = await fetchSupabase<{status: string}>(
        "ads?select=status&slug=eq." + encodeURIComponent(slug) + "&limit=1");
      if (record?.status === "approved") throw new Error("Catalog changed during request");
      return missing(path, record && ["expired", "removed", "rejected"].includes(record.status) ? 410 : 404);
    }
    const cat = categoryByName(ad.category);
    const meta = adMeta(ad, getCanonicalBase(Boolean(cat?.adult)));
    const unique = deduplicateAds(rows);
    const related = relatedListings(unique, ad);
    const published = publishedDate(ad.approved_at);
    const src = photoSource(ad.image_url);
    const lead = src
      ? `<img src="${esc(src)}" alt="${esc(ad.title)}" fetchpriority="high" decoding="async" class="w-full rounded-lg aspect-video object-cover mb-4">`
      : "";
    const trail = [cat ? anchor("/" + cat.slug, cat.name) : "",
      ad.location && API_DISTRICTS.includes(ad.location) ? anchor("/district/" + districtToSlug(ad.location), ad.location) : ""];
    const date = published ? ` · <time datetime="${published.iso}">${esc(published.label)}</time>` : "";
    return { ...meta, h1: ad.title, intro: ad.description || ad.title, noIndex: meta.noIndex || !unique.includes(ad),
      adPreview: { slug, lead },
      body: trail.filter(Boolean).join(" · ") + date + (related.length
        ? '<section data-related><h2>More listings</h2>' + adLinks(related) + '</section>' : "") };
  }

  const scoped = rows.filter((a) => (!district || a.location === district) && (!group || a.category === group.name));
  const total = Math.ceil(scoped.length / PAGE_SIZE);
  if (page > Math.max(1, total)) return missing(path);
  const pageRows = scoped.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const category = group?.name || null;
  const home = !category && !district ? homeBrowse(scoped) : undefined;
  const meta = listingMeta(category, district || null, page, getCanonicalBase(Boolean(group?.adult)), home);
  const empty = !scoped.length && Boolean(district || group);
  const localCount = district && group ? deduplicateAds(scoped).length : 0;
  return {
    ...meta, firstPhoto: photoSource(pageRows[0]?.image_url),
    // Empty location filters keep their browse UI. Re-evaluate on every request after approval.
    status: empty && district ? 404 : 200,
    intro: empty ? "No current listings here. Browse other areas or post a free ad." : meta.description,
    noIndex: empty || Boolean(district && group && localCount < MIN_LOCAL_LISTINGS),
    body: empty ? anchor("/", "Browse current ads")
      : adLinks(pageRows) + pagination(path, page, total) + browseLinks(scoped, category, district || null, home),
    schemas: collectionSchemas(meta, pageRows, page, district || null, category, getCanonicalBase(true)),
  };
}

function injectDocument(template: string, page: Page) {
  // The Vite shell has an empty root. Mark managed tags so Helmet can replace them on SPA navigation.
  const clean = template.replace(/<title\b[^>]*>[\s\S]*?<\/title>/gi, "")
    .replace(/<(meta|link)\b[^>]*\bdata-rh="true"[^>]*>/gi, "")
    .replace(/<script\b[^>]*type="application\/ld\+json"[^>]*>[\s\S]*?<\/script>/gi, "");
  const image = page.ogImage || DEFAULT_IMAGE;
  const head = [
    `<title>${esc(page.title)}</title>`,
    ...(page.firstPhoto ? [`<link rel="preload" as="image" href="${esc(page.firstPhoto)}" fetchpriority="high">`] : []),
    `<link data-rh="true" rel="canonical" href="${esc(page.canonical)}">`,
    ...Object.entries({
      description: page.description, robots: page.noIndex ? "noindex, follow" : INDEX_ROBOTS,
      ...(page.isAdult ? { rating: "adult" } : {}),
      "og:title": page.title, "og:description": page.description, "og:url": page.canonical,
      "og:image": image, "og:type": page.ogType || "website", "og:site_name": "Ads SL", "og:locale": "en_LK",
      "twitter:card": "summary_large_image", "twitter:title": page.title,
      "twitter:description": page.description, "twitter:image": image,
    }).map(([key, value]) => `<meta data-rh="true" ${key.startsWith("og:") ? "property" : "name"}="${key}" content="${esc(value)}">`),
    ...(page.schemas || []).map((s) =>
      `<script data-rh="true" type="application/ld+json">${JSON.stringify(s).replace(/</g, "\\u003c")}</script>`),
  ].join("\n");
  const links = [anchor("/", "Ads SL"), anchor("/blog", "Blog"), anchor("/safety-tips", "Safety tips"),
    anchor("/posting-rules", "Posting rules"), anchor("/contact", "Contact"), anchor("/about", "About"),
    anchor("/privacy", "Privacy policy"), anchor("/terms", "Terms")];
  const opening = page.adPreview
    ? `<main class="mx-auto max-w-4xl px-4 py-6" data-ad-slug="${esc(page.adPreview.slug)}">${page.adPreview.lead}`
    : '<main class="mx-auto max-w-5xl px-4 py-6">';
  const body = `${opening}<h1 class="text-2xl font-bold">${esc(page.h1)}</h1><p>${esc(page.intro)}</p>${page.body || ""}<nav aria-label="Main links">${links.join(" · ")}</nav></main>`;
  return clean.replace("</head>", () => head + "\n</head>")
    .replace(/<div id="root">\s*<\/div>/i, () => '<div id="root">' + body + "</div>");
}

export async function renderRoute(route: string, template: string, snapshot?: Snapshot) {
  const page = await buildPage(route, snapshot);
  return { status: page.status || 200, html: injectDocument(template, page), noIndex: Boolean(page.noIndex) };
}

let shell: string;
type PageRequest = { url?: string; query?: { route?: string | string[]; page?: string | string[] } };
export default async function handler(req: PageRequest, res: ServerResponse) {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  let route = req.query?.route ?? req.url ?? "/";
  if (typeof route !== "string" || !route.startsWith("/") || route.startsWith("//")) route = "/invalid-url";
  try {
    shell ||= readFileSync(join(process.cwd(), "seo-runtime", "shell.html"), "utf8");
    const url = new URL(route, MAIN_SITE_URL);
    if (req.query?.page !== undefined && !url.searchParams.has("page")) url.searchParams.set("page", String(req.query.page));
    const result = await renderRoute(url.pathname + url.search, shell);
    res.statusCode = result.status;
    if (result.noIndex) res.setHeader("X-Robots-Tag", "noindex, follow");
    res.end(result.html);
  } catch {
    // An outage isn't a permanent removal. Let React retry while crawlers back off.
    res.statusCode = 503;
    res.setHeader("Retry-After", "120");
    res.end(shell || "<!doctype html><title>Ads SL</title><h1>Temporarily unavailable</h1>");
  }
}
