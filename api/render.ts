import {
  MAIN_SITE_URL,
  MIN_COMBO_ADS_FOR_INDEX,
  categoryByName,
  categoryFromSlug,
  deduplicateAds,
  districtFromSlug,
  districtToSlug,
  escapeHtml,
  fetchSupabase,
  getCanonicalBase,
  isThinAdRow,
  truncate,
} from "./_seoShared";

interface AdRow {
  id?: string;
  slug: string | null;
  title: string;
  description: string | null;
  category: string;
  location: string | null;
  image_url: string | null;
  contact_phone?: string | null;
  status?: string;
  created_at?: string | null;
  updated_at: string | null;
  approved_at: string | null;
}

interface BlogRow {
  slug: string;
  title: string;
  excerpt: string | null;
  content?: string | null;
  image_url: string | null;
  updated_at: string | null;
  created_at: string | null;
}

interface PageContent {
  status: number;
  title: string;
  description: string;
  canonical: string;
  h1: string;
  intro: string;
  body?: string;
  noIndex: boolean;
  image?: string;
  schemas?: object[];
}

export interface RenderResult {
  status: number;
  html: string;
  noIndex: boolean;
}

const AD_COLUMNS = "slug,title,description,category,location,image_url,contact_phone,status,created_at,updated_at,approved_at";
const LIST_PAGE_SIZE = 15;
const HOME_TITLE = "Ads SL – SL Ads & Free Classified Ads in Sri Lanka";
const HOME_H1 = "Ads SL – Free Classified Ads in Sri Lanka";
const HOME_DESCRIPTION = "Post and browse free SL Ads and Lanka Ads in Sri Lanka. Find spa ads, personal ads, rooms and local listings in Colombo, Kandy and beyond.";

function adUrl(ad: Pick<AdRow, "slug" | "category">): string {
  return `${getCanonicalBase(Boolean(categoryByName(ad.category)?.adult))}/ad/${encodeURIComponent(ad.slug || "")}`;
}

function normalizedPath(route: string): string {
  const path = new URL(route, MAIN_SITE_URL).pathname.replace(/\/{2,}/g, "/");
  return path.length > 1 ? path.replace(/\/+$/, "") : "/";
}

function pageNumber(route: string): number | null {
  const raw = new URL(route, MAIN_SITE_URL).searchParams.get("page");
  if (!raw) return 1;
  if (!/^[1-9]\d*$/.test(raw)) return null;
  const page = Number(raw);
  return Number.isSafeInteger(page) ? page : null;
}

function pageCanonical(base: string, path: string, page: number): string {
  const root = `${base}${path === "/" ? "/" : path}`;
  return page > 1 ? `${root}?page=${page}` : root;
}

function adLinks(ads: AdRow[]): string {
  if (!ads.length) return "";
  return `<ul>${ads.map((ad) => `<li><a href="${escapeHtml(adUrl(ad))}">${escapeHtml(ad.title)}</a></li>`).join("")}</ul>`;
}

function paginationLinks(path: string, page: number, total: number): string {
  if (total <= 1) return "";
  const links: string[] = [];
  if (page > 1) links.push(`<a href="${path}?page=${page - 1}" rel="prev">Previous</a>`);
  for (let n = 1; n <= total; n++) {
    const href = n === 1 ? path : `${path}?page=${n}`;
    links.push(n === page ? `<span aria-current="page">${n}</span>` : `<a href="${href}">${n}</a>`);
  }
  if (page < total) links.push(`<a href="${path}?page=${page + 1}" rel="next">Next</a>`);
  return `<nav aria-label="Pagination">${links.join(" ")}</nav>`;
}

function listingSchemas(title: string, canonical: string, ads: AdRow[], h1: string): object[] {
  return [
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Home", item: `${MAIN_SITE_URL}/` },
        { "@type": "ListItem", position: 2, name: h1, item: canonical },
      ],
    },
    {
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      url: canonical,
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: ads.length,
        itemListElement: ads.map((ad, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: ad.title,
          url: adUrl(ad),
        })),
      },
    },
  ];
}

function listingPage(options: {
  path: string;
  page: number;
  title: string;
  description: string;
  h1: string;
  intro: string;
  ads: AdRow[];
  allAds: AdRow[];
  noIndex?: boolean;
  base?: string;
}): PageContent | null {
  const totalPages = Math.ceil(options.allAds.length / LIST_PAGE_SIZE);
  if (options.page > Math.max(1, totalPages)) return null;
  const start = (options.page - 1) * LIST_PAGE_SIZE;
  const ads = options.allAds.slice(start, start + LIST_PAGE_SIZE);
  const base = options.base || MAIN_SITE_URL;
  const suffix = options.page > 1 ? ` – Page ${options.page}` : "";
  const canonical = pageCanonical(base, options.path, options.page);
  return {
    status: 200,
    title: `${options.title}${suffix}`,
    description: truncate(`${options.description}${suffix}`, 155),
    canonical,
    h1: options.h1,
    intro: options.intro,
    body: `${adLinks(ads)}${paginationLinks(options.path, options.page, totalPages)}`,
    noIndex: Boolean(options.noIndex),
    schemas: listingSchemas(`${options.title}${suffix}`, canonical, ads, options.h1),
  };
}

function notFound(path: string): PageContent {
  return {
    status: 404,
    title: "Page Not Found | Ads SL",
    description: "The requested Ads SL page could not be found. Browse current classified advertisements in Sri Lanka.",
    canonical: `${MAIN_SITE_URL}${path}`,
    h1: "Page Not Found",
    intro: "This page does not exist or its address is incorrect.",
    body: `<p><a href="${MAIN_SITE_URL}/">Browse current classified ads</a></p>`,
    noIndex: true,
  };
}

function goneAd(ad: AdRow, activeAds: AdRow[], canonical: string): PageContent {
  const similar = activeAds.filter((item) => item.category === ad.category).slice(0, 6);
  return {
    status: 410,
    title: "Advertisement No Longer Available | Ads SL",
    description: "This advertisement is no longer available. Browse similar current classified advertisements on Ads SL.",
    canonical,
    h1: "Advertisement No Longer Available",
    intro: "This advertisement has expired, been rejected, or been removed. The links below show current advertisements.",
    body: `${similar.length ? `<h2>Similar current ads</h2>${adLinks(similar)}` : ""}<p><a href="${MAIN_SITE_URL}/">Browse all current ads</a></p>`,
    noIndex: true,
  };
}

function staticPage(path: string): PageContent | null {
  const pages: Record<string, { title: string; description: string; h1: string; intro: string }> = {
    "/about": {
      title: "About Ads SL | Free Classified Ads in Sri Lanka",
      description: "Learn how Ads SL helps people post and discover free classified advertisements across Sri Lanka.",
      h1: "About Ads SL",
      intro: "Ads SL is a free classified advertising platform connecting people across Sri Lanka's 25 districts.",
    },
    "/contact": {
      title: "Contact Ads SL | Advertising Support",
      description: "Contact Ads SL for help with posting, editing or removing a classified advertisement in Sri Lanka.",
      h1: "Contact Ads SL",
      intro: "Get help with your classified advertisement from the Ads SL support team.",
    },
    "/safety-tips": {
      title: "Safety Tips for Classified Ads | Ads SL",
      description: "Read practical safety advice for contacting advertisers, meeting people and making payments through classified ads.",
      h1: "Classified Ad Safety Tips",
      intro: "Verify listings, meet in safe public places and never send advance payments to unknown advertisers.",
    },
    "/posting-rules": {
      title: "Classified Ad Posting Rules | Ads SL",
      description: "Read the posting rules for accurate, lawful and useful classified advertisements on Ads SL.",
      h1: "Ad Posting Rules",
      intro: "Post accurate information in the correct category and follow Sri Lankan law and the Ads SL moderation rules.",
    },
    "/terms": {
      title: "Terms of Service | Ads SL",
      description: "Read the terms governing classified advertisements and use of the Ads SL website in Sri Lanka.",
      h1: "Terms of Service",
      intro: "These terms explain the rules for posting, viewing and responding to advertisements on Ads SL.",
    },
    "/privacy": {
      title: "Privacy Policy | Ads SL",
      description: "Read how Ads SL handles account information, advertisement data, cookies and privacy requests.",
      h1: "Privacy Policy",
      intro: "This policy explains how Ads SL collects, uses and protects personal information.",
    },
  };
  const page = pages[path];
  if (!page) return null;
  return { status: 200, canonical: `${MAIN_SITE_URL}${path}`, noIndex: false, ...page };
}

async function fetchActiveAds(): Promise<AdRow[]> {
  const rows = await fetchSupabase<AdRow>(
    `ads?select=${AD_COLUMNS}&status=eq.approved&slug=not.is.null&order=updated_at.desc&limit=50000`,
  );
  return deduplicateAds(rows.filter((ad) => ad.slug));
}

async function buildPage(route: string): Promise<PageContent> {
  const path = normalizedPath(route);
  const page = pageNumber(route);
  if (page === null) return notFound(path);

  const ads = await fetchActiveAds();

  if (path === "/") {
    return listingPage({
      path,
      page,
      title: HOME_TITLE,
      description: HOME_DESCRIPTION,
      h1: HOME_H1,
      intro: "Post and browse free Lanka Ads and SL Ads across Sri Lanka. Discover local spa ads, personal ads, rooms, marriage proposals and other classified listings in Colombo, Kandy and beyond.",
      ads,
      allAds: ads,
    }) || notFound(path);
  }

  const districtMatch = /^\/district\/([^/]+)$/.exec(path);
  if (districtMatch) {
    const district = districtFromSlug(decodeURIComponent(districtMatch[1]));
    if (!district) return notFound(path);
    const districtAds = ads.filter((ad) => ad.location === district);
    return listingPage({
      path,
      page,
      title: `Free Classified Ads in ${district} | Ads SL`,
      description: `Browse current SL Ads and Lanka Ads in ${district}, Sri Lanka. Find local services, rooms, personal ads and other classified listings.`,
      h1: `Free Ads in ${district}`,
      intro: `Browse current classified advertisements in ${district}. Explore local categories or post your own free ad on Ads SL.`,
      ads: districtAds,
      allAds: districtAds,
      noIndex: districtAds.length === 0,
    }) || notFound(path);
  }

  const category = categoryFromSlug(path.slice(1));
  if (category) {
    const categoryAds = ads.filter((ad) => ad.category === category.name);
    return listingPage({
      path,
      page,
      title: `${category.name} Ads in Sri Lanka | Ads SL`,
      description: `Browse current ${category.name.toLowerCase()} ads across Sri Lanka. View local classified listings or post your own free ad on Ads SL.`,
      h1: `${category.name} Ads - Sri Lanka`,
      intro: `Find current ${category.name.toLowerCase()} classified advertisements across Sri Lanka and browse listings by district.`,
      ads: categoryAds,
      allAds: categoryAds,
      noIndex: categoryAds.length === 0,
      base: getCanonicalBase(category.adult),
    }) || notFound(path);
  }

  const comboMatch = /^\/([^/]+)\/([^/]+)$/.exec(path);
  if (comboMatch) {
    const district = districtFromSlug(decodeURIComponent(comboMatch[1]));
    const comboCategory = categoryFromSlug(decodeURIComponent(comboMatch[2]));
    if (!district || !comboCategory) return notFound(path);
    const comboAds = ads.filter((ad) => ad.location === district && ad.category === comboCategory.name);
    return listingPage({
      path,
      page,
      title: `${comboCategory.name} Ads in ${district} | Ads SL`,
      description: `Browse current ${comboCategory.name.toLowerCase()} ads in ${district}, Sri Lanka. View local classified listings and post free on Ads SL.`,
      h1: `${comboCategory.name} Ads in ${district}`,
      intro: `Find current ${comboCategory.name.toLowerCase()} classified advertisements in ${district} on Ads SL.`,
      ads: comboAds,
      allAds: comboAds,
      noIndex: comboAds.length < MIN_COMBO_ADS_FOR_INDEX,
      base: getCanonicalBase(comboCategory.adult),
    }) || notFound(path);
  }

  const adMatch = /^\/ad\/([^/]+)$/.exec(path);
  if (adMatch) {
    const slug = decodeURIComponent(adMatch[1]);
    const matches = await fetchSupabase<AdRow>(`ads?select=${AD_COLUMNS}&slug=eq.${encodeURIComponent(slug)}&limit=2`);
    const ad = matches[0];
    if (!ad) return notFound(path);
    const canonical = adUrl(ad);
    if (ad.status !== "approved") return goneAd(ad, ads, canonical);
    const duplicate = !ads.some((item) => item.slug === ad.slug);
    const related = ads.filter((item) => item.category === ad.category && item.slug !== ad.slug).slice(0, 6);
    return {
      status: 200,
      title: `${truncate(ad.title, 45)} | Ads SL`,
      description: truncate(ad.description || `${ad.title} in ${ad.location || "Sri Lanka"} on Ads SL.`, 155),
      canonical,
      h1: ad.title,
      intro: ad.description || `View this ${ad.category} advertisement on Ads SL.`,
      body: `<p>${escapeHtml(`${ad.category}${ad.location ? ` in ${ad.location}` : " in Sri Lanka"}`)}</p>${related.length ? `<h2>Related ads</h2>${adLinks(related)}` : ""}`,
      noIndex: isThinAdRow(ad) || duplicate,
      image: ad.image_url || undefined,
      schemas: [{
        "@context": "https://schema.org",
        "@type": "WebPage",
        name: ad.title,
        description: ad.description || ad.title,
        url: canonical,
        image: ad.image_url || undefined,
      }],
    };
  }

  if (path === "/blog" || path === "/blogs") {
    const blogs = await fetchSupabase<BlogRow>("blog_posts?select=slug,title,excerpt,image_url,updated_at,created_at&order=updated_at.desc&limit=100");
    const links = blogs.map((blog) => `<li><a href="${MAIN_SITE_URL}/blog/${encodeURIComponent(blog.slug)}">${escapeHtml(blog.title)}</a></li>`).join("");
    return {
      status: 200,
      title: "Ads SL Blog | Classified Advertising Tips",
      description: "Read practical classified advertising guides, safety advice and Sri Lankan local advertising news from Ads SL.",
      canonical: `${MAIN_SITE_URL}/blog`,
      h1: "Ads SL Blog",
      intro: "Guides and safety advice for people posting and browsing classified advertisements in Sri Lanka.",
      body: links ? `<ul>${links}</ul>` : "",
      noIndex: false,
    };
  }

  const blogMatch = /^\/blog\/([^/]+)$/.exec(path);
  if (blogMatch) {
    const slug = decodeURIComponent(blogMatch[1]);
    const blogs = await fetchSupabase<BlogRow>(`blog_posts?select=slug,title,excerpt,content,image_url,updated_at,created_at&slug=eq.${encodeURIComponent(slug)}&limit=1`);
    const blog = blogs[0];
    if (!blog) return notFound(path);
    const canonical = `${MAIN_SITE_URL}/blog/${encodeURIComponent(blog.slug)}`;
    return {
      status: 200,
      title: `${truncate(blog.title, 50)} | Ads SL Blog`,
      description: truncate(blog.excerpt || blog.title, 155),
      canonical,
      h1: blog.title,
      intro: blog.excerpt || blog.title,
      body: blog.content ? `<article>${escapeHtml(blog.content)}</article>` : "",
      noIndex: false,
      image: blog.image_url || undefined,
      schemas: [{
        "@context": "https://schema.org",
        "@type": "Article",
        headline: blog.title,
        image: blog.image_url || undefined,
        datePublished: blog.created_at,
        dateModified: blog.updated_at,
        mainEntityOfPage: canonical,
      }],
    };
  }

  const fixed = staticPage(path);
  if (fixed) return fixed;
  return notFound(path);
}

function injectDocument(template: string, page: PageContent): string {
  let html = template;
  html = html.replace(/<title>[\s\S]*?<\/title>/i, "");
  html = html.replace(/\s*<meta\s+(?:name|property)="(?:description|robots|og:title|og:description|og:url|og:image|twitter:title|twitter:description|twitter:image)"[^>]*>/gi, "");
  html = html.replace(/\s*<link\s+rel="(?:canonical|alternate)"[^>]*>/gi, "");
  const robots = page.noIndex ? "noindex, follow" : "index, follow, max-snippet:-1, max-image-preview:large";
  const image = page.image || `${MAIN_SITE_URL}/logo.png`;
  const head = [
    `<title>${escapeHtml(page.title)}</title>`,
    `<meta name="description" content="${escapeHtml(page.description)}" />`,
    `<meta name="robots" content="${robots}" />`,
    `<link rel="canonical" href="${escapeHtml(page.canonical)}" />`,
    `<link rel="alternate" hreflang="en-LK" href="${escapeHtml(page.canonical)}" />`,
    `<link rel="alternate" hreflang="si-LK" href="${escapeHtml(page.canonical)}" />`,
    `<link rel="alternate" hreflang="x-default" href="${escapeHtml(page.canonical)}" />`,
    `<meta property="og:title" content="${escapeHtml(page.title)}" />`,
    `<meta property="og:description" content="${escapeHtml(page.description)}" />`,
    `<meta property="og:url" content="${escapeHtml(page.canonical)}" />`,
    `<meta property="og:image" content="${escapeHtml(image)}" />`,
    `<meta name="twitter:title" content="${escapeHtml(page.title)}" />`,
    `<meta name="twitter:description" content="${escapeHtml(page.description)}" />`,
    `<meta name="twitter:image" content="${escapeHtml(image)}" />`,
    ...(page.schemas || []).map((schema) => `<script type="application/ld+json">${JSON.stringify(schema).replace(/</g, "\\u003c")}</script>`),
  ];
  html = html.replace("</head>", `${head.join("\n")}\n</head>`);
  const content = `<main><h1>${escapeHtml(page.h1)}</h1><p>${escapeHtml(page.intro)}</p>${page.body || ""}<nav aria-label="Main links"><a href="${MAIN_SITE_URL}/">Ads SL home</a> <a href="${MAIN_SITE_URL}/spa-ads">Spa ads</a> <a href="${MAIN_SITE_URL}/rooms-ads">Rooms ads</a></nav></main>`;
  const rootPattern = /<div id="root">[\s\S]*?<\/div>(\s*<script type="module")/i;
  if (rootPattern.test(html)) {
    html = html.replace(rootPattern, `<div id="root">${content}</div>$1`);
  } else {
    html = html.replace(/<div id="root">[\s\S]*?<\/div>/i, `<div id="root">${content}</div>`);
  }
  return html;
}

export async function renderRoute(route: string, template: string): Promise<RenderResult> {
  const page = await buildPage(route);
  return { status: page.status, html: injectDocument(template, page), noIndex: page.noIndex };
}

async function fetchAppShell(req: any): Promise<string | null> {
  const host = String(req.headers?.host || new URL(MAIN_SITE_URL).host);
  if (!/^[a-z0-9.-]+(?::\d+)?$/i.test(host)) return null;
  const protocol = String(req.headers?.["x-forwarded-proto"] || "https").split(",")[0];
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(`${protocol}://${host}/__app-shell`, {
      headers: { Accept: "text/html", "User-Agent": "AdsSL-Server-Renderer" },
      cache: "no-store",
      signal: controller.signal,
    });
    if (!response.ok) return null;
    const html = await response.text();
    return html.includes('<div id="root">') ? html : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

export default async function handler(req: any, res: any) {
  const route = String(req.query?.route || req.url || "/");
  const url = new URL(route, MAIN_SITE_URL);
  if (req.query?.page && !url.searchParams.has("page")) url.searchParams.set("page", String(req.query.page));
  const template = await fetchAppShell(req);
  if (!template) {
    res.statusCode = 503;
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex");
    res.end("<!doctype html><html><head><title>Temporarily unavailable</title><meta name=\"robots\" content=\"noindex\"></head><body><h1>Temporarily unavailable</h1><p>Please try again shortly.</p></body></html>");
    return;
  }
  const result = await renderRoute(`${url.pathname}${url.search}`, template);
  res.statusCode = result.status;
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.setHeader("Cache-Control", "public, s-maxage=300, stale-while-revalidate=3600");
  if (result.noIndex) res.setHeader("X-Robots-Tag", "noindex, follow");
  res.end(result.html);
}
