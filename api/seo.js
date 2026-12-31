import { articleBlocks, articleSchema, articleTimestamp, blogIndex, collectionSchema, directoryInfo, excerpt, relatedLinks, searchTitle } from "../src/lib/searchContent.js";
import { readFileSync } from "node:fs";
import { SITE_URL, districts, districtToSlug, categorySlugMap } from "../src/lib/catalog.js";
import { listingMetadata, formatPrice, locationLabel } from "../src/lib/listing.js";
import { homeSearch } from "../src/lib/homeSearch.js";
import { browseSize, pageInfo, pageLinks, validPage } from "../src/lib/browse.js";
import { localizedHome } from "../src/lib/languages.js";
import { homePageSize, browseFields } from "../src/lib/publicListings.js";
import { cityFromSlug, homeDirectory } from "../src/lib/localPages.js";
import { generateSitemap, validSlug } from "../scripts/generate-sitemap.mjs";
import { adParents } from "../src/lib/adDiscovery.js";
import { guideDestinations } from "../src/lib/guides.js";
import { discoveryFor, inventory } from "../scripts/related-ads.mjs";
import { renderHtml, renderNotFound } from "../scripts/render-html.mjs";

const categories = new Map(Object.entries(categorySlugMap).map(([name, slug]) => [slug, name]));
const locations = new Map(districts.map(name => [districtToSlug(name), name]));
const pageSize = 500;

// Only anonymous public documents may opt in. Browsers still revalidate.
function cachePublic(res, seconds) {
  res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
  res.setHeader("Vercel-CDN-Cache-Control", "max-age=" + seconds);
}

// No cookies, account token or privileged key. Use the same project and
// public access policies as the site, even for signed-in visitors.
async function rows(table, select, filters = {}, single = false, optional = false) {
  const url = new URL("/rest/v1/" + table, process.env.VITE_SUPABASE_URL);
  const ads = table === "ads";
  const params = new URLSearchParams({
    select, slug: "not.is.null",
    order: ads ? "approved_at.desc.nullslast,id.asc" : "created_at.desc,id.asc",
    limit: single ? "1" : String(pageSize), ...filters,
  });
  if (ads) params.set("status", "eq.approved");
  const result = [];
  for (;;) {
    params.set("offset", String(result.length));
    url.search = params.toString();
    const response = await fetch(url, {
      headers: { apikey: process.env.VITE_SUPABASE_PUBLISHABLE_KEY },
      signal: AbortSignal.timeout(optional ? 1500 : 7000),
    });
    if (!response.ok) throw new Error(`${table} HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid listing response");
    result.push(...data);
    if (single || optional || data.length < pageSize) return result;
  }
}

// A related-links failure must never take the main page offline.
async function relatedGuides(slug) {
  try {
    const list = await rows("blog_posts", "slug,title", { limit: "60" }, false, true);
    return relatedLinks(list, slug, "blog");
  } catch {
    return [];
  }
}

// Keep the initial public document independent of sessions and account
// lookups. Never serialize a full database row into the page.
const cardFields = [
  "id", "slug", "title", "description", "category", "location", "city", "price_lkr",
  "image_url", "badge", "cashback", "verified_member", "approved_at", "created_at",
  "view_count", "favorite_count",
];
const publicRow = ad => ad?.status === "approved" && validSlug(ad.slug);

function listingLinks(items) {
  return items.map(ad => [
    "/ad/" + ad.slug, ad.title,
    [locationLabel(ad), ad.category, formatPrice(ad.price_lkr)].filter(Boolean).join(" · "),
  ]);
}

async function homepage(template, res) {
  let html;
  try {
    // The second, narrow projection keeps links to active districts beyond
    // the first 15 cards without downloading descriptions or photos.
    const [latest, inventory] = await Promise.all([
      rows("ads", ["status", ...cardFields].join(","), { limit: String(homePageSize) }, false, true),
      rows("ads", browseFields, { limit: "1000" }, false, true).catch(() => null),
    ]);
    const cards = latest.filter(ad => publicRow(ad) && ad.title && ad.id).slice(0, homePageSize).map(ad => {
      const item = Object.fromEntries(cardFields.map(key => [key, ad[key]]));
      item.description = excerpt(ad.description, 280);
      return item;
    });
    const active = inventory?.filter(publicRow) || cards;
    const shown = new Set(cards.map(item => item.slug));
    const extra = cards.length === homePageSize
      ? active.slice(homePageSize, browseSize).filter(item => item.title && !shown.has(item.slug)) : [];
    const links = listingLinks([...cards, ...extra]);
    const groups = [...pageLinks(1, Math.ceil(active.length / browseSize)), ...homeDirectory(active)];
    html = renderHtml(template, { ...homeSearch, links, groups, cards });
    if (cards.length && inventory) cachePublic(res, 30);
  } catch {
    // A temporary read failure must not strand the interactive homepage.
    // The browser still has both feed paths, the session cache and Retry.
    html = renderHtml(template, { ...homeSearch, groups: homeDirectory() });
  }
  return res.status(200).end(html);
}

// Do not hold a ready listing open for a slow optional query.
async function optionalMatches(task) {
  let timer;
  try {
    return await Promise.race([task, new Promise(resolve => {
      timer = setTimeout(() => resolve(null), 180);
    })]);
  } finally {
    clearTimeout(timer);
  }
}

async function pageFor(route) {
  const path = "/" + route;
  const [kind, slug, town, extra] = route.split("/");
  if (extra !== undefined || !validSlug(kind) || (slug !== undefined && !validSlug(slug)) ||
    (town !== undefined && (kind !== "district" || !validSlug(town)))) return null;
  if (route === "si" || route === "ta") {
    const items = await rows("ads", browseFields, { limit: "1000" }, false, true);
    return { ...localizedHome(route, items), cacheSeconds: 30 };
  }
  if (kind === "page") {
    if (!validPage(slug)) return null;
    const number = Number(slug);
    const all = (await rows("ads", browseFields, { limit: "1000" }, false, true)).filter(publicRow);
    const items = all.slice((number - 1) * browseSize, number * browseSize);
    if (!items.length) return null;
    return { ...pageInfo(number, items), links: listingLinks(items), cacheSeconds: 30,
      groups: [...pageLinks(number, Math.ceil(all.length / browseSize)), ...homeDirectory(all)] };
  }
  if (kind === "ad" && slug) {
    const primary = rows("ads", "slug,title,description,location,city,category,image_url,additional_image_urls,price_lkr,approved_at,created_at", { slug: "eq." + slug }, true);
    const matches = discoveryFor(slug);
    const [ad] = await primary;
    if (!ad) return null;
    const discovery = await optionalMatches(matches);
    const metadata = listingMetadata(ad, SITE_URL + path);
    return {
      path, ...metadata, h1: ad.title, byline: ad.city && locationLabel(ad), intro: ad.description, schema: metadata.page,
      price: formatPrice(ad.price_lkr), links: [...adParents(ad, discovery?.townPath), ["/blogs", "Ad guides"]],
      adSlug: slug, discovery,
      related: discovery?.matches.map(item => ["/ad/" + item.slug, item.title, [item.place, item.price].filter(Boolean).join(" · ")]) ?? [],
      relatedHeading: "Similar ads",
    };
  }
  if (kind === "blog" && slug) {
    const [[post], related, items] = await Promise.all([
      rows("blog_posts", "slug,title,excerpt,content,image_url,author,created_at,updated_at", { slug: "eq." + slug }, true),
      relatedGuides(slug), inventory().catch(() => []),
    ]);
    if (!post) return null;
    return {
      path, title: searchTitle(post.title), h1: post.title, article: articleBlocks(post.content), schema: articleSchema(post),
      related, relatedHeading: "More guides", cacheSeconds: 60,
      description: excerpt(post.excerpt || post.content, 160), image: post.image_url,
      links: [["/blogs", "All articles"]],
      groups: [{ heading: "Explore Ads SL", links: guideDestinations(slug, items) }],
    };
  }
  if (route === "blogs") {
    const posts = (await rows("blog_posts", "slug,title,excerpt,created_at")).filter(p => validSlug(p.slug));
    return {
      path, ...blogIndex, schema: collectionSchema(path, blogIndex, posts, "blog"),
      links: posts.map(p => ["/blog/" + p.slug, p.title, excerpt(p.excerpt, 135), articleTimestamp(p.created_at)]),
      noIndex: !posts.length, cacheSeconds: 60,
    };
  }
  const district = locations.get(kind === "district" ? slug : kind);
  const category = categories.get(slug || kind);
  if (kind === "district" ? !district : (!category || (slug && !district))) return null;
  const city = town && cityFromSlug(district, town);
  if (town && !city) return null;
  const filters = {};
  if (category) filters.category = "eq." + category;
  if (district) filters.location = "eq." + district;
  const all = (await rows("ads", "slug,title,description,location,city,category,price_lkr" + (city ? ",approved_at,created_at" : ""), filters))
    .filter(ad => validSlug(ad.slug));
  const items = city ? all.filter(ad => ad.city === city) : all;
  const links = items.map(ad => {
    const details = [district ? ad.city : locationLabel(ad), !category && ad.category, formatPrice(ad.price_lkr),
      excerpt(ad.description, 115)].filter(Boolean).join(" · ");
    return ["/ad/" + ad.slug, ad.title, details];
  });
  const info = directoryInfo(category, district, all, city);
  return {
    ...info, links, empty: !links.length, noIndex: info.noIndex || !links.length, cacheSeconds: 30,
    schema: collectionSchema(path, info, items, "ad", info.trail),
  };
}

export default async function handler(req, res) {
  const route = req.query.route;
  res.setHeader("Cache-Control", "no-store");
  if (!["GET", "HEAD"].includes(req.method)) return res.status(405).end();
  if (typeof route !== "string") return res.status(404).end();
  const sitemap = route === "sitemap.xml";
  let template;
  try {
    if (sitemap) {
      const [ads, blogs] = await Promise.all([
        rows("ads", "slug,status,category,location,city"), rows("blog_posts", "slug"),
      ]);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      const xml = generateSitemap(ads, blogs);
      cachePublic(res, 60);
      return res.status(200).end(xml);
    }
    template = readFileSync(process.cwd() + "/dist/app.html", "utf8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    if (route === "home") return await homepage(template, res);
    const page = await pageFor(route);
    if (!page) {
      res.setHeader("X-Robots-Tag", "noindex");
      return res.status(404).end(renderNotFound(template));
    }
    const html = renderHtml(template, page);
    if (page.noIndex || page.empty) res.setHeader("X-Robots-Tag", "noindex, follow");
    else if (page.cacheSeconds) cachePublic(res, page.cacheSeconds);
    return res.status(200).end(html);
  } catch (error) {
    console.error("Public page unavailable", error.message);
    res.setHeader("Retry-After", "60");
    return res.status(503).end(template || "Temporarily unavailable");
  }
}
