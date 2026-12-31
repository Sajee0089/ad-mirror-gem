// Keep the app shell independent of a specific page. Interactive routes
// use it directly and the public renderer adds per-request metadata.
import { readFileSync, renameSync, writeFileSync } from "node:fs";
import { renderToStaticMarkup } from "react-dom/server";
import { privacyPage, termsPage } from "../src/lib/policies.js";
import { categorySlugMap, districts, districtToSlug } from "../src/lib/catalog.js";
import { homeSearch, aboutPage, contactPage } from "../src/lib/homeSearch.js";
import { homeDirectory } from "../src/lib/localPages.js";
import { renderHtml } from "./render-html.mjs";

const STATIC_PAGES = [
  { ...homeSearch, groups: homeDirectory() },
  { ...aboutPage, intro: [aboutPage.intro, aboutPage.findHeading, aboutPage.find,
      "How to post an ad in Sri Lanka", aboutPage.posting, "Report a suspicious ad", aboutPage.report].join("\n\n"),
    relatedHeading: "Get help", related: [["/contact", "Contact support"], ["/blogs", "Read the guides"]] },
  { ...contactPage, links: [["https://wa.me/94789663179", "Chat on WhatsApp"], ["mailto:support@ads-sl.com", "Email support"]] },
  { ...privacyPage, links: [["/about", "About Us"], ["/terms", "Terms of Service"]] },
  { ...termsPage, links: [["/about", "About Us"], ["/privacy", "Privacy Policy"]] },
];

const template = readFileSync("dist/index.html", "utf8");
// A physical index.html can shadow the root rewrite. On Vercel the
// renderer serves / from app.html. Keep index.html for local Vite preview.
renameSync("dist/index.html", "dist/app.html");
// Unknown routes should have a true 404, even for clients without JavaScript.
writeFileSync("dist/404.html", [
  '<!doctype html><html lang="en"><head><meta charset="utf-8">',
  '<meta name="viewport" content="width=device-width, initial-scale=1">',
  '<meta name="robots" content="noindex, follow"><title>Page not found | Ads SL</title></head>',
  '<body style="margin:4rem auto;padding:1rem;max-width:34rem;color:#1a2744;font:1rem system-ui">',
  '<main><a href="/">Ads SL</a><h1>Page not found</h1>',
  '<p>The address may be incorrect, or the listing may no longer be available.</p>',
  '<a href="/">Browse current ads</a> · <a href="/contact">Contact support</a></main></body></html>',
].join(""));
const outputs = new Set();
for (const page of STATIC_PAGES) {
  if (page.path === "/" && process.env.VERCEL === "1") continue;
  const links = page.path === "/about" ? [
    ...Object.entries(categorySlugMap).map(([name, slug]) => [`/${slug}`, name]),
    ...districts.map(name => [`/district/${districtToSlug(name)}`, name]),
    ["/blogs", "Blog"],
  ] : (page.links || []);
  const html = renderHtml(template, { ...page, links }, page.body && (() => renderToStaticMarkup(page.body)));
  const file = page.path === "/" ? "index" : page.path.slice(1);
  if (outputs.has(file)) throw new Error("Duplicate public HTML output for " + file);
  outputs.add(file);
  writeFileSync(`dist/${file}.html`, html);
}
