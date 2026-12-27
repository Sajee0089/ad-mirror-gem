import { SITE_URL } from "../src/lib/catalog.js";

export function escape(value) {
  return String(value ?? "").replaceAll("&", "&amp;").replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;").replaceAll('"', "&quot;").replaceAll("'", "&#39;");
}

// Helmet takes ownership of the marked elements once React loads, including
// when navigating between a listing and a category without a full page load.
export function renderHtml(template, { path, title, description, image, h1, intro, price, links = [], schema, empty }) {
  const url = SITE_URL + path;
  const photo = /^https:\/\//i.test(image ?? "") ? image : SITE_URL + "/logo.png";
  const meta = (name, content) =>
    `<meta data-rh="true" ${name.startsWith("og:") ? "property" : "name"}="${name}" content="${escape(content)}" />`;
  const tags = [
    `<link data-rh="true" rel="canonical" href="${escape(url)}" />`,
    meta("description", description), meta("og:url", url), meta("og:site_name", "Ads SL"),
    meta("og:title", title), meta("og:description", description), meta("og:image", photo),
    meta("og:type", path.startsWith("/blog/") ? "article" : "website"),
    meta("twitter:card", "summary_large_image"), meta("twitter:title", title),
    meta("twitter:description", description), meta("twitter:image", photo),
  ];
  if (schema) {
    const json = JSON.stringify(schema).replaceAll("<", "\\u003c");
    tags.push(`<script data-rh="true" type="application/ld+json">${json}</script>`);
  }
  const list = links.map(([href, label]) =>
    `<li><a href="${escape(href)}">${escape(label)}</a></li>`).join("");
  const body = `<main style="max-width:56rem;margin:auto;padding:1rem;overflow-wrap:anywhere">
    <h1>${escape(h1)}</h1>
    ${price ? `<p><strong>Price ${escape(price)}</strong></p>` : ""}
    <p style="white-space:pre-line">${escape(intro)}</p>
    ${list ? `<ul>${list}</ul>` : ""}
    ${path !== "/" ? '<a href="/">Browse all ads</a>' : ""}
  </main>`;
  return template
    .replace(/<title>.*?<\/title>/, () => `<title>${escape(title)}</title>`)
    .replace('content="index, follow, max-image-preview:large"', empty ? 'content="noindex, follow"' : '$&')
    .replace("</head>", () => tags.join("\n") + "\n</head>")
    .replace('<div id="root"></div>', () => `<div id="root">${body}</div>`);
}
