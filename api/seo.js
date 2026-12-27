import { articleBlocks, directoryMeta, excerpt, relatedLinks, searchTitle } from "../src/lib/searchContent.js";
import { readFileSync } from "node:fs";
import { SITE_URL, districts, districtToSlug, categorySlugMap } from "../src/lib/catalog.js";
import { listingMetadata, formatPrice, locationLabel } from "../src/lib/listing.js";
import { generateSitemap, validSlug, adParents } from "../scripts/generate-sitemap.mjs";
import { renderHtml } from "../scripts/render-html.mjs";

const categories = new Map(Object.entries(categorySlugMap).map(([name, slug]) => [slug, name]));
const locations = new Map(districts.map(name => [districtToSlug(name), name]));
const pageSize = 500;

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

async function pageFor(route) {
  const path = "/" + route;
  const [kind, slug, extra] = route.split("/");
  if (extra !== undefined || !validSlug(kind) || (slug !== undefined && !validSlug(slug))) return null;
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
    const [post] = await rows("blog_posts", "slug,title,excerpt,content,image_url", { slug: "eq." + slug }, true);
    if (!post) return null;
    return {
      path, title: searchTitle(post.title), h1: post.title, article: articleBlocks(post.content),
      related: await suggestions(kind, slug), relatedHeading: "More guides",
      description: excerpt(post.excerpt || post.content, 160), image: post.image_url,
      links: [["/blogs", "All articles"]],
    };
  }
  if (route === "blogs") {
    const posts = await rows("blog_posts", "slug,title,excerpt");
    return {
      path, title: "Ads SL Blog | Sri Lanka Classifieds", h1: "Ads SL Blog",
      description: "Guides and articles about classified ads in Sri Lanka.",
      links: posts.filter(p => validSlug(p.slug)).map(p => ["/blog/" + p.slug, p.title, excerpt(p.excerpt, 135)]),
    };
  }
  const district = locations.get(kind === "district" ? slug : kind);
  const category = categories.get(slug || kind);
  if (kind === "district" ? !district : (!category || (slug && !district))) return null;
  const filters = {};
  if (category) filters.category = "eq." + category;
  if (district) filters.location = "eq." + district;
  const items = (await rows("ads", "slug,title,description,location,city,category,price_lkr", filters))
    .filter(ad => validSlug(ad.slug));
  const links = items.map(ad => {
    const details = [district ? ad.city : locationLabel(ad), !category && ad.category, formatPrice(ad.price_lkr),
      excerpt(ad.description, 115)].filter(Boolean).join(" · ");
    return ["/ad/" + ad.slug, ad.title, details];
  });
  // Only link to district/category combinations with published listings.
  const parents = new Map(items.flatMap(adParents));
  const related = [...parents].filter(([href]) => href !== path &&
    (category && district || href.split("/").length === 3 && !href.startsWith("/district/")));
  const area = district || "Sri Lanka";
  const intro = items.length
    ? items.length + (items.length === 1 ? " listing" : " listings") + " in " + area + ", newest first."
    : "No listings are available in " + area + " for this selection.";
  return {
    path, ...directoryMeta(category, district), links, empty: !links.length, intro,
    related, relatedHeading: district && category ? "Browse more" : category ? "Browse by district" : "Browse by category",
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
        rows("ads", "slug,status,category,location"), rows("blog_posts", "slug"),
      ]);
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      res.setHeader("Cache-Control", "public, max-age=0, must-revalidate");
      res.setHeader("Vercel-CDN-Cache-Control", "max-age=60");
      return res.status(200).end(generateSitemap(ads, blogs));
    }
    template = readFileSync(process.cwd() + "/dist/app.html", "utf8");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    const page = await pageFor(route);
    if (!page) {
      res.setHeader("X-Robots-Tag", "noindex");
      return res.status(404).end(template);
    }
    if (page.empty) res.setHeader("X-Robots-Tag", "noindex, follow");
    return res.status(200).end(renderHtml(template, page));
  } catch (error) {
    console.error("Public page unavailable", error.message);
    res.setHeader("Retry-After", "60");
    return res.status(503).end(template || "Temporarily unavailable");
  }
}
