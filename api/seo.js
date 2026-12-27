import { readFileSync } from "node:fs";
import { SITE_URL, districts, districtToSlug, categorySlugMap } from "../src/lib/catalog.js";
import { listingMetadata, formatPrice } from "../src/lib/listing.js";
import { generateSitemap, validSlug, adParents } from "../scripts/generate-sitemap.mjs";
import { renderHtml } from "../scripts/render-html.mjs";

const categories = new Map(Object.entries(categorySlugMap).map(([name, slug]) => [slug, name]));
const locations = new Map(districts.map(name => [districtToSlug(name), name]));
const pageSize = 500;

// No cookies, account token or privileged key. Use the same project and
// public access policies as the site, even for signed-in visitors.
async function rows(table, select, filters = {}, single = false) {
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
      signal: AbortSignal.timeout(7000),
    });
    if (!response.ok) throw new Error(`${table} HTTP ${response.status}`);
    const data = await response.json();
    if (!Array.isArray(data)) throw new Error("Invalid listing response");
    result.push(...data);
    if (single || data.length < pageSize) return result;
  }
}

async function pageFor(route) {
  const path = "/" + route;
  const [kind, slug, extra] = route.split("/");
  if (extra !== undefined || !validSlug(kind) || (slug !== undefined && !validSlug(slug))) return null;
  if (kind === "ad" && slug) {
    const [ad] = await rows("ads", "slug,title,description,location,category,image_url,additional_image_urls,price_lkr", { slug: "eq." + slug }, true);
    if (!ad) return null;
    const metadata = listingMetadata(ad, SITE_URL + path);
    return {
      path, ...metadata, h1: ad.title, intro: ad.description, schema: metadata.page,
      price: formatPrice(ad.price_lkr), links: adParents(ad),
    };
  }
  if (kind === "blog" && slug) {
    const [post] = await rows("blog_posts", "slug,title,excerpt,content,image_url", { slug: "eq." + slug }, true);
    if (!post) return null;
    return {
      path, title: post.title + " | Ads SL", h1: post.title, intro: post.content,
      description: post.excerpt || post.content.slice(0, 165), image: post.image_url,
      links: [["/blogs", "All articles"]],
    };
  }
  if (route === "blogs") {
    const posts = await rows("blog_posts", "slug,title");
    return {
      path, title: "Ads SL Blog | Sri Lanka Classifieds", h1: "Ads SL Blog",
      description: "Guides and articles about classified ads in Sri Lanka.",
      links: posts.filter(p => validSlug(p.slug)).map(p => ["/blog/" + p.slug, p.title]),
    };
  }
  const district = locations.get(kind === "district" ? slug : kind);
  const category = categories.get(slug || kind);
  if (kind === "district" ? !district : (!category || (slug && !district))) return null;
  const filters = {};
  if (category) filters.category = "eq." + category;
  if (district) filters.location = "eq." + district;
  const items = await rows("ads", "slug,title", filters);
  const heading = `${category || "Classified"} ads in ${district || "Sri Lanka"}`;
  const links = items.filter(ad => validSlug(ad.slug)).map(ad => ["/ad/" + ad.slug, ad.title]);
  return {
    path, h1: heading, title: heading + " | Ads SL", links, empty: !links.length,
    description: `Browse ${heading} on Ads SL. View individual listings, photos and contact details.`,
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
