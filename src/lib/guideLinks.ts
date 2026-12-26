import { CATEGORIES } from "../config/catalog.js";
import { districts } from "../data/districts.js";
import { districtSlug, staticPages, validSlug } from "./searchPages.js";

const destinations = new Map<string, string>([
  ["/", "Browse Sri Lanka ads"],
  ["/blog", "Ads SL guides"],
  ...Object.entries(staticPages).map(([path, p]): [string, string] => [path, p.h1]),
]);
for (const c of CATEGORIES) destinations.set("/" + c.slug, c.shortLabel + " listings");
for (const d of districts) destinations.set("/district/" + districtSlug(d), "Ads in " + d);

// Treat article text as plain text. Only link known, public paths on our site.
export function articleParts(content: string) {
  const parts: {text: string; href?: string}[] = [];
  let start = 0;
  const pattern = /(?:\[([^\]\n]{1,120})\]\()?(https?:\/\/(?:www\.)?ads-sl\.com(\/[^\s<>"'()]*)?)(?=[\s)\]<>]|$)/gi;
  for (const match of content.matchAll(pattern)) {
    const [raw, label, url, path] = match;
    const href = (path || "/").replace(/[.,;:!?]+$/, "").replace(/\/$/, "") || "/";
    const name = destinations.get(href);
    if (!name) continue;
    const end = match.index! + raw.length;
    if (label && content[end] !== ")") continue;
    const before = content.slice(start, match.index);
    const wrapped = !label && before.endsWith("(") && content[end] === ")";
    const quoted = wrapped ? before.match(/["“]([^"“”\n]{1,120})["”]\s*\($/) : null;
    parts.push({ text: quoted ? before.slice(0, quoted.index) : before });
    parts.push({ href, text: label || quoted?.[1] || name });
    if (!label) parts.push({ text: url.match(/[.,;:!?]+$/)?.[0] || "" });
    start = end + (quoted || label ? 1 : 0);
  }
  parts.push({ text: content.slice(start) });
  return parts;
}

export type Guide = { title: string; slug: string };
export function guideLinks(posts: Guide[], current?: string) {
  return posts.filter(p => validSlug(p.slug) && p.slug !== current).slice(0, 3)
    .map(p => ({ href: "/blog/" + encodeURIComponent(p.slug), text: p.title }));
}
