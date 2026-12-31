import { reportLinks, safety } from "../src/lib/adDiscovery.js";
import { adCopyrightYear, adFooter, adQuestions } from "../src/lib/adFooter.js";
import { languages, alternatives } from "../src/lib/homeSearch.js";
import { SITE_URL } from "../src/lib/catalog.js";
import { articleDateLabel } from "../src/lib/searchContent.js";

export function escape(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

export function renderNotFound(template) {
  return template
    .replace(/<title>.*?<\/title>/, "<title>Page not found | Ads SL</title>")
    .replace('content="index, follow, max-image-preview:large"', 'content="noindex, follow"')
    .replace('<div id="root"></div>', `<div id="root"><main class="public-preview" style="max-width:34rem;margin:4rem auto;padding:1rem">
      <h1>Page not found</h1><p>The address may be incorrect, or the listing may no longer be available.</p>
      <a href="/">Browse current ads</a> · <a href="/contact">Contact support</a>
    </main></div>`);
}

function timeTag(stamp, month = "long") {
  return `<time datetime="${escape(stamp)}">${escape(articleDateLabel(stamp, month))}</time>`;
}

const anchors = entries => entries.map(([href, label, lang]) =>
  `<a href="${escape(href)}"${lang ? ' lang="' + escape(lang) + '"' : ""}>${escape(label)}</a>`).join("");

function listingHelp(slug, browse) {
  const links = reportLinks(slug).map(([href, label]) =>
    `<a rel="nofollow noreferrer" href="${escape(href)}">${escape(label)}</a>`).join(" · ");
  return `<section id="ad-faq" data-nosnippet><h2>Frequently Asked Questions</h2>
    ${adQuestions.map(([q, a]) => `<details><summary>${escape(q)}</summary><p>${escape(a)}</p></details>`).join("")}
  </section>
  <section id="ad-safety" class="ad-safety" data-nosnippet><h2>${escape(safety.heading)}</h2>
    ${safety.paragraphs.map(([lang, text]) => `<p lang="${escape(lang)}">${escape(text)}</p>`).join("")}
    <details><summary>${escape(safety.report)}</summary><p>${escape(safety.help)}</p>${links}</details>
  </section>
  <nav aria-label="Browse more ads" class="ad-browse"><h2>Browse more ads</h2>
    <div class="ad-browse-options">${anchors(browse.primary)}</div>
    ${browse.nearby.length ? `<div class="ad-browse-local">${anchors(browse.nearby)}</div>` : ""}
  </nav>`;
}

function listingFooter() {
  const contact = adFooter.contact.map(([href, label, value]) =>
    `<a href="${escape(href)}">${escape(label)} <strong>${escape(value)}</strong></a>`).join("");
  const menus = adFooter.menus.map(({ title, links }) =>
    `<nav aria-label="${escape(title)}"><h2>${escape(title)}</h2>${anchors(links)}</nav>`).join("");
  return `<footer class="ad-footer"><div class="ad-footer-inner" data-nosnippet>
    <div class="ad-footer-sections">
      <section><h2>About Ads SL</h2><p>${escape(adFooter.about)}</p>
        <nav aria-label="Browse Ads SL" class="ad-footer-featured">${anchors(adFooter.highlights)}</nav>
      </section>
      <section><h2>Contact Ads SL</h2><address>${contact}</address></section>
      ${menus}
    </div>
    <div class="ad-footer-end">
      <p>© ${adCopyrightYear()} <strong>Ads SL</strong>. All rights reserved.</p>
      <p>Find us on Google <a href="${escape(adFooter.google)}" rel="nofollow noopener noreferrer" target="_blank">Ads SL</a></p>
    </div>
  </div></footer>`;
}

// Helmet takes ownership of the marked elements once React loads, including
// when navigating between a listing and a category without a full page load.
export function renderHtml(template, { path, title, description, image = null, h1, byline = null, intro = null, price = null, links = [], schema = null, empty = undefined, noIndex = false, article = null, related = [], relatedHeading = "", groups = [], cards = [], adSlug = null, discovery = null, browse = null, lang = "en", sections = [], latest, more, help, note, guide = null }, renderStaticBody = null) {
  const url = SITE_URL + path;
  const photo = /^https:\/\//i.test(image ?? "") ? image : SITE_URL + "/logo.png";
  const meta = (name, content) =>
    `<meta data-rh="true" ${/^(og|article):/.test(name) ? "property" : "name"}="${name}" content="${escape(content)}" />`;
  const tags = [
    `<link data-rh="true" rel="canonical" href="${escape(url)}" />`,
    meta("description", description), meta("og:url", url), meta("og:site_name", "Ads SL"),
    meta("og:title", title), meta("og:description", description), meta("og:image", photo),
    meta("og:type", path.startsWith("/blog/") ? "article" : "website"),
    meta("twitter:card", "summary_large_image"), meta("twitter:title", title),
    meta("twitter:description", description), meta("twitter:image", photo),
  ];
  // Let the browser start the primary listing photo while the app loads.
  if (adSlug && image && photo === image && /^https:\/\/[\w-]+\.supabase\.co\/storage\/v1\/object\/public\//i.test(image)) {
    tags.push(`<link rel="preload" as="image" fetchpriority="high" href="${escape(image)}" />`);
  }
  const variants = alternatives(path);
  for (const [locale, href] of variants) {
    tags.push(`<link data-rh="true" rel="alternate" hreflang="${locale}" href="${escape(href)}" />`);
  }
  tags.push(meta("og:locale", lang + "_LK"));
  const languageMenu = variants.length ? languages.map(([code, href, label]) =>
    code === lang ? `<span lang="${code}" aria-current="page">${label}</span>`
      : `<a lang="${code}" hreflang="${code}" href="${href}">${label}</a>`).join(" · ") : "";
  const published = article && schema?.datePublished;
  const modified = article && schema?.dateModified;
  if (published) tags.push(meta("article:published_time", published));
  if (modified) tags.push(meta("article:modified_time", modified));
  if (schema) {
    const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
    tags.push(`<script data-rh="true" type="application/ld+json">${json}</script>`);
  }
  const list = entries => entries.map(([href, label, detail, stamp]) =>
    `<li><a href="${escape(href)}">${escape(label)}</a>${stamp ? " · " + timeTag(stamp, "short") : ""}${detail ? `<p>${escape(detail)}</p>` : ""}</li>`).join("");
  const content = article ? article.map(({ heading, parts }) => {
    const tag = heading ? "h2" : "p";
    const text = parts.map((part, i) => i % 2
      ? `<a href="${escape(part)}">${escape(part)}</a>` : escape(part)).join("");
    return `<${tag}>${text}</${tag}>`;
  }).join("\n") : intro ? `<p style="white-space:pre-line">${escape(intro)}</p>` : "";
  const footer = '<footer><a href="/about">About Ads SL</a> · <a href="/contact">Contact support</a> · <a href="/privacy">Privacy policy</a> · <a href="/terms">Terms of service</a></footer>';
  const navigation = groups.map(({ heading, links }) =>
    `<nav aria-label="${escape(heading)}"><h2>${escape(heading)}</h2><ul>${list(links)}</ul></nav>`).join("");
  const seed = path === "/" && cards.length
    ? `<script type="application/json" id="initial-ads">${JSON.stringify(cards).replaceAll("<", "\\u003c")}</script>` : "";
  const localSeed = adSlug && discovery
    ? `<script type="application/json" id="ad-discovery">${JSON.stringify(discovery).replaceAll("<", "\\u003c")}</script>` : "";
  const body = `<main class="public-preview" style="max-width:56rem;margin:auto;padding:1rem;overflow-wrap:anywhere">
    ${path === "/" ? '<header><a href="/">Ads SL</a> · <a href="/blogs">Blogs</a></header>' : ""}
    ${languageMenu ? "<nav>" + languageMenu + "</nav>" : ""}
    ${article ? "<article>" : ""}
    <h1>${escape(h1)}</h1>
    ${published ? `<p>Published ${timeTag(published)}${modified && modified !== published ? " · Updated " + timeTag(modified) : ""}</p>` : ""}
    ${adSlug && schema?.datePublished ? `<p>Posted ${timeTag(schema.datePublished)}</p>` : ""}
    ${byline ? `<p>${escape(byline)}</p>` : ""}
    ${price ? `<p><strong>Price ${escape(price)}</strong></p>` : ""}
    ${renderStaticBody ? renderStaticBody() : content}
    ${article ? "</article>" : ""}
    ${latest ? `<h2>${escape(latest)}</h2><p>${escape(note)}</p>` : ""}
    ${links.length ? `<ul${path === "/" ? ' aria-label="Latest ads"' : ""}>${list(links)}</ul>` : ""}
    ${navigation}
    ${guide ? `<section><h2>${escape(guide.heading)}</h2><p>${escape(guide.text)}</p><ul>${list(guide.links)}</ul></section>` : ""}
    ${sections.map(([heading, text]) => `<section><h2>${escape(heading)}</h2><p>${escape(text)}</p></section>`).join("")}
    ${help ? `<a href="/contact">${escape(help)}</a> · ` : ""}
    ${related.length ? `<section><h2>${escape(relatedHeading)}</h2><ul>${list(related)}</ul></section>` : ""}
    ${adSlug ? listingHelp(adSlug, browse) : empty !== undefined ? footer : ""}
    ${path !== "/" && !adSlug ? `<a href="/">${escape(more || "Browse all ads")}</a>` : ""}
  </main>${adSlug ? listingFooter() : ""}${seed}${localSeed}`;
  return template
    .replace('<html lang="en">', `<html lang="${escape(lang)}">`)
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('content="index, follow, max-image-preview:large"', (noIndex || empty) ? 'content="noindex, follow"' : '$&')
    .replace("</head>", () => tags.join("\n") + "\n</head>")
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}
