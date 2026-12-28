import { SITE_URL, categorySlugMap, districts, districtToSlug } from "../src/lib/catalog.js";
import { escape } from "./render-html.mjs";
import { cityLinks } from "../src/lib/localPages.js";

export const validSlug = slug => typeof slug === "string" && /^[a-z0-9_-]+$/i.test(slug);

export function adParents(ad) {
  const category = Object.hasOwn(categorySlugMap, ad.category) ? categorySlugMap[ad.category] : null;
  const district = districts.includes(ad.location) ? districtToSlug(ad.location) : null;
  return [
    ...(category ? [[`/${category}`, ad.category]] : []),
    ...(district ? [[`/district/${district}`, ad.location]] : []),
    ...(category && district ? [[`/${district}/${category}`, `${ad.category} in ${ad.location}`]] : []),
  ];
}

export function generateSitemap(ads, blogs) {
  const paths = new Set(["/", "/about", "/contact", "/privacy", "/terms", "/blogs"]);
  for (const ad of ads) {
    if (ad.status !== "approved" || !validSlug(ad.slug)) continue;
    paths.add("/ad/" + ad.slug);
    for (const [path] of adParents(ad)) paths.add(path);
  }
  for (const [path] of cityLinks(ads.filter(ad => ad.status === "approved"))) paths.add(path);
  for (const post of blogs) if (validSlug(post.slug)) paths.add("/blog/" + post.slug);
  // The ads.updated_at trigger also runs for views and likes. It is not a
  // reliable content modification date, so avoid reporting it as lastmod.
  const urls = [...paths].map(path => `  <url><loc>${escape(SITE_URL + path)}</loc></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${urls.join("\n")}
</urlset>`;
}
