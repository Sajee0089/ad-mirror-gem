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

// Helmet takes ownership of the marked elements once React loads, including
// when navigating between a listing and a category without a full page load.
export function renderHtml(template, { path, title, description, image = null, h1, byline = null, intro = null, price = null, links = [], schema = null, empty = undefined, noIndex = false, article = null, related = [], relatedHeading = "", groups = [], cards = [] }, renderStaticBody = null) {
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
  const body = `<main class="public-preview" style="max-width:56rem;margin:auto;padding:1rem;overflow-wrap:anywhere">
    ${path === "/" ? '<header><a href="/">Ads SL</a> · <a href="/blogs">Blogs</a></header>' : ""}
    ${article ? "<article>" : ""}
    <h1>${escape(h1)}</h1>
    ${published ? `<p>Published ${timeTag(published)}${modified && modified !== published ? " · Updated " + timeTag(modified) : ""}</p>` : ""}
    ${byline ? `<p>${escape(byline)}</p>` : ""}
    ${price ? `<p><strong>Price ${escape(price)}</strong></p>` : ""}
    ${renderStaticBody ? renderStaticBody() : content}
    ${article ? "</article>" : ""}
    ${links.length ? `<ul${path === "/" ? ' aria-label="Latest ads"' : ""}>${list(links)}</ul>` : ""}
    ${navigation}
    ${related.length ? `<section><h2>${escape(relatedHeading)}</h2><ul>${list(related)}</ul></section>` : ""}
    ${schema?.["@type"] === "ItemPage" || empty !== undefined ? footer : ""}
    ${path !== "/" ? '<a href="/">Browse all ads</a>' : ""}
  </main>${seed}`;
  return template
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('content="index, follow, max-image-preview:large"', (noIndex || empty) ? 'content="noindex, follow"' : '$&')
    .replace("</head>", () => tags.join("\n") + "\n</head>")
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}
