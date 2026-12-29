import { articleBlocks, articleSchema, articleTimestamp, blogIndex, collectionSchema, directoryInfo, excerpt, relatedLinks, searchTitle } from "../src/lib/searchContent.js";
import { readFileSync } from "node:fs";
import { SITE_URL, districts, districtToSlug, categorySlugMap } from "../src/lib/catalog.js";
import { listingMetadata, formatPrice, locationLabel } from "../src/lib/listing.js";
import { homeSearch } from "../src/lib/homeSearch.js";
import { homePageSize } from "../src/lib/publicListings.js";
import { cityFromSlug, homeDirectory } from "../src/lib/localPages.js";
import { generateSitemap, validSlug, adParents } from "../scripts/generate-sitemap.mjs";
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
async function suggestions(kind, slug) {
  try {
    const online = kind === "ad";
    const filters = online
      ? { location: "eq.Online", order: "category.asc,slug.asc", limit: "60" }
      : { limit: "60" };
    const list = await rows(online ? "ads" : "blog_posts", "slug,title", filters, false, true);
    return relatedLinks(list, slug, kind);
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

async function homepage(template, res) {
  let html;
  try {
    // The second, narrow projection keeps links to active districts beyond
    // the first 15 cards without downloading their text or photos.
    const [latest, inventory] = await Promise.all([
      rows("ads", ["status", ...cardFields].join(","), { limit: String(homePageSize) }, false, true),
      rows("ads", "status,slug,location,city,category", { limit: "1000" }, false, true).catch(() => null),
    ]);
    const cards = latest.filter(ad => publicRow(ad) && ad.title && ad.id).slice(0, homePageSize).map(ad => {
      const item = Object.fromEntries(cardFields.map(key => [key, ad[key]]));
      item.description = excerpt(ad.description, 280);
      return item;
    });
    const links = cards.map(ad => [
      "/ad/" + ad.slug, ad.title,
      [locationLabel(ad), ad.category, formatPrice(ad.price_lkr)].filter(Boolean).join(" · "),
    ]);
    const groups = homeDirectory(inventory?.filter(publicRow) || cards);
    html = renderHtml(template, { ...homeSearch, links, groups, cards });
    if (cards.length && inventory) cachePublic(res, 30);
  } catch {
    // A temporary read failure must not strand the interactive homepage.
    // The browser still has both feed paths, the session cache and Retry.
    html = renderHtml(template, { ...homeSearch, groups: homeDirectory() });
  }
  return res.status(200).end(html);
}

async function pageFor(route) {
  const path = "/" + route;
  const [kind, slug, town, extra] = route.split("/");
  if (extra !== undefined || !validSlug(kind) || (slug !== undefined && !validSlug(slug)) ||
    (town !== undefined && (kind !== "district" || !validSlug(town)))) return null;
  if (kind === "ad" && slug) {
    const [ad] = await rows("ads", "slug,title,description,location,city,category,image_url,additional_image_urls,price_lkr", { slug: "eq." + slug }, true);
    if (!ad) return null;
    const metadata = listingMetadata(ad, SITE_URL + path);
    return {
      path, ...metadata, h1: ad.title, byline: ad.city && locationLabel(ad), intro: ad.description, schema: metadata.page,
      price: formatPrice(ad.price_lkr), links: [...adParents(ad), ["/blogs", "Read the blog"]],
      related: ad.location === "Online" ? await suggestions(kind, slug) : [],
      relatedHeading: "More online ads",
    };
  }
  if (kind === "blog" && slug) {
    const [[post], related] = await Promise.all([
      rows("blog_posts", "slug,title,excerpt,content,image_url,author,created_at,updated_at", { slug: "eq." + slug }, true),
      suggestions(kind, slug),
    ]);
    if (!post) return null;
    return {
      path, title: searchTitle(post.title), h1: post.title, article: articleBlocks(post.content), schema: articleSchema(post),
      related, relatedHeading: "More guides", cacheSeconds: 60,
      description: excerpt(post.excerpt || post.content, 160), image: post.image_url,
      links: [["/blogs", "All articles"]],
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
  const all = (await rows("ads", "slug,title,description,location,city,category,price_lkr", filters))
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
