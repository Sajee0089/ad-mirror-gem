import { SITE_URL } from "../src/lib/catalog.js";
import { escape } from "./render-html.mjs";
import { adParents } from "../src/lib/adDiscovery.js";
import { cityLinks } from "../src/lib/localPages.js";

export const validSlug = slug => typeof slug === "string" && /^[a-z0-9_-]+$/i.test(slug);

export function generateSitemap(ads, blogs) {
  const paths = new Set(["/", "/si", "/ta", "/about", "/contact", "/privacy", "/terms", "/blogs"]);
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
