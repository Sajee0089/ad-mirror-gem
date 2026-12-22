// Shared by React, static builds and Vercel. Keep this module browser-independent.
import { MAIN_SITE_URL, CATEGORIES } from "../config/catalog.js";
import { districts } from "../data/districts.js";

export const PAGE_SIZE = 15;
export const MIN_LOCAL_LISTINGS = 3;
export const HOME_HEADING = "SL Ads – Free Classified Ads in Sri Lanka";
export const BLOG_TITLE = "Sri Lanka Classified Ads Guide | Ads SL Blog";
export const BLOG_DESCRIPTION = "Learn how to post an ad, compare local listings and contact advertisers safely on Ads SL.";
export const INDEX_ROBOTS = "index, follow, max-snippet:-1, max-image-preview:large, max-video-preview:-1";
export const DEFAULT_IMAGE = MAIN_SITE_URL + "/logo.jpg";

export const staticPages = {
  "/about": {
    title: "About Ads SL | Sri Lanka Classifieds", h1: "About Ads SL",
    description: "Learn how Ads SL connects people browsing and posting free classified ads across Sri Lanka’s 25 districts.",
  },
  "/contact": {
    title: "Contact Ads SL | Classified Ad Support", h1: "Contact Ads SL",
    description: "Contact Ads SL by WhatsApp or email for help posting, editing or reporting a classified ad in Sri Lanka.",
  },
  "/posting-rules": {
    title: "Posting Rules & Moderation Guidelines | Ads SL", h1: "Ads SL Posting Rules",
    description: "Check the rules for titles, photos, contact details and permitted content before posting your ad for review.",
  },
  "/safety-tips": {
    title: "Safety Tips for Classified Ads in Sri Lanka | Ads SL", h1: "Safety Tips on Ads SL",
    description: "Check an advertiser’s details, avoid payment scams and learn how to report suspicious listings on Ads SL.",
  },
  "/privacy": {
    title: "Privacy Policy | Ads SL", h1: "Privacy Policy",
    description: "Read how Ads SL handles account details, advertisement data, cookies and privacy requests.",
  },
  "/terms": {
    title: "Terms of Service | Ads SL", h1: "Terms of Service",
    description: "Read the terms for browsing, posting and responding to classified ads on Ads SL in Sri Lanka.",
  },
};

export function truncate(str: string, limit: number) {
  const text = Array.from((str || "").replace(/\s+/g, " ").trim());
  if (text.length <= limit) return text.join("");
  const slice = text.slice(0, limit - 1);
  const stop = slice.lastIndexOf(" ");
  return (stop > limit * 0.65 ? slice.slice(0, stop) : slice).join("").trim() + "…";
}

export function validSlug(slug?: string | null): slug is string {
  if (!slug?.trim() || slug === "." || slug === "..") return false;
  return !Array.from(slug).some(ch => ch === "/" || ch === "\\" || ch.charCodeAt(0) < 32);
}

export function pageFrom(params: URLSearchParams): number | null {
  const values = params.getAll("page");
  if (!values.length) return 1;
  const n = Number(values[0]);
  return values.length === 1 && /^[1-9]\d*$/.test(values[0]) && Number.isSafeInteger(n) ? n : null;
}

export const districtSlug = (district: string) => district.toLowerCase().replace(/\s+/g, "-");
export const pagePath = (path: string, page: number) => page > 1 ? path + "?page=" + page : path;
export const isThin = (ad: {description?: string | null; image_url?: string | null}) =>
  (ad.description || "").trim().length < 40 || !(ad.image_url || "").trim();

export type Listing = {
  slug?: string | null;
  approved_at?: string | null;
  title: string;
  description?: string | null;
  image_url?: string | null;
  category: string;
  location?: string | null;
};

export function deduplicateAds<T extends {
  slug?: string | null; title?: string | null; contact_phone?: string | null;
  category?: string | null; location?: string | null; description?: string | null;
}>(ads: T[]): T[] {
  const seen = new Set<string>();
  return ads.filter((ad) => {
    const title = (ad.title || "").toLowerCase().replace(/\s+/g, " ").trim();
    const phone = (ad.contact_phone || "").replace(/\D/g, "");
    if (!title || !phone) return true;
    const key = JSON.stringify([title, phone, ad.category, ad.location, ad.description?.trim()]);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

// The server and the interactive homepage must describe the same public inventory.
// Keep feed order separate from the district counts used in the search snippet.
export function homeBrowse(rows: Listing[]) {
  const counts = new Map<string, number>();
  for (const ad of deduplicateAds(rows)) {
    if (!validSlug(ad.slug)) continue;
    for (const key of [ad.category, ad.location, ad.location && ad.location + "/" + ad.category]) {
      if (key) counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  const active = CATEGORIES.filter(c => counts.has(c.name));
  const places = districts.filter(d => counts.has(d));
  const label = (name: string) => name === "Rooms" ? "Rooms for rent"
    : name === "Marriage Proposals" ? name : name + " ads";
  const categories = active.map(c => ({ href: "/" + c.slug, label: label(c.name) }));
  const areas = places.map(d => ({ href: "/district/" + districtSlug(d), label: "Ads in " + d }));
  const local = places.flatMap(d => active
    .filter(c => (counts.get(d + "/" + c.name) || 0) >= MIN_LOCAL_LISTINGS)
    .map(c => ({ href: "/" + districtSlug(d) + "/" + c.slug, label: label(c.name) + " in " + d })));
  const topics = [
    active.some(c => c.slug.endsWith("-personal-ads")) && "personal ads",
    counts.has("Spa") && "spa services",
    counts.has("Rooms") && "rooms for rent",
    counts.has("Marriage Proposals") && "marriage proposals",
  ].filter(Boolean).slice(0, 2);
  const topic = topics.join(" and ") || "classified ads";
  const popular = [...places].sort((a, b) => counts.get(b)! - counts.get(a)!).slice(0, 2);
  const where = popular.length ? "in " + popular.join(" and ") : "by category";
  return {
    categories, areas, local,
    tagline: "Find " + topic + " in Sri Lanka.",
    description: "Browse " + topic + " in Sri Lanka. Explore listings " + where + " or post a free ad on Ads SL.",
  };
}

export function breadcrumbs(items: [string, string][]) {
  return {
    "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [["Home", MAIN_SITE_URL + "/"], ...items].map(([name, item], i) =>
      ({ "@type": "ListItem", position: i + 1, name, item })),
  };
}

export function listingMeta(category: string | null, district: string | null, page: number, base = MAIN_SITE_URL, home?: ReturnType<typeof homeBrowse>) {
  const group = CATEGORIES.find((c) => c.name === category);
  const place = district || "Sri Lanka";
  const label = category === "Rooms" ? "Rooms for Rent" : category === "Marriage Proposals"
    ? category : category ? category + " Ads" : "Classified Ads";
  const h1 = !category && !district ? HOME_HEADING : label + " in " + place;
  const path = group
    ? (district ? "/" + districtSlug(district) : "") + "/" + group.slug
    : district ? "/district/" + districtSlug(district) : "/";
  const suffix = page > 1 ? " – Page " + page : "";
  const canonical = base + pagePath(path, page);
  const isHome = !category && !district;
  let description = home?.description || "Browse classified ads in Sri Lanka by district or category and post a free ad on Ads SL.";
  if (group) {
    description = category === "Spa"
      ? `Browse spa ads in ${place}. Compare locations and advertised services, then confirm prices and opening hours directly with the provider.`
      : `Browse ${label.toLowerCase()} in ${place}. Check listing details and contact advertisers directly, or post your own classified ad on Ads SL.`;
  } else if (district) {
    description = `See the latest ads in ${district} District, Sri Lanka. Browse by category, check each advertiser’s location or post a free local ad on Ads SL.`;
  }
  return {
    title: isHome ? "SL Ads | Free Classified Ads in Sri Lanka" + suffix : h1 + suffix + " | Ads SL", h1, canonical,
    description: truncate(description, 155 - suffix.length) + suffix,
    isAdult: Boolean(group?.adult),
  };
}

export function collectionSchemas(
  meta: { title: string; canonical: string; h1: string }, ads: { title: string; slug?: string | null; category?: string | null }[], page: number,
  district: string | null, category: string | null, adultBase = MAIN_SITE_URL,
) {
  const items = ads.filter((ad) => validSlug(ad.slug)).map((ad, index) => ({
    "@type": "ListItem", position: (page - 1) * PAGE_SIZE + index + 1, name: ad.title,
    url: (CATEGORIES.some((c) => c.name === ad.category && c.adult) ? adultBase : MAIN_SITE_URL)
      + "/ad/" + encodeURIComponent(ad.slug!),
  }));
  const result: object[] = [];
  if (!category && !district && page === 1) {
    result.push({
      "@context": "https://schema.org", "@type": "WebSite", name: "Ads SL",
      alternateName: ["SL Ads", "ads-sl.com"], url: MAIN_SITE_URL + "/",
      publisher: { "@type": "Organization", name: "Ads SL", url: MAIN_SITE_URL + "/", logo: DEFAULT_IMAGE },
    });
  } else if (category || district) {
    const trail: [string, string][] = [];
    if (category && district) trail.push([district, MAIN_SITE_URL + "/district/" + districtSlug(district)]);
    result.push(breadcrumbs([...trail, [meta.h1, meta.canonical]]));
  }
  if (items.length) result.push({
    "@context": "https://schema.org", "@type": "CollectionPage",
    name: meta.title, url: meta.canonical,
    mainEntity: { "@type": "ItemList", numberOfItems: items.length, itemListElement: items },
  });
  return result;
}

// Use the public approval date. A view or favourite can also change updated_at.
export function publishedDate(stamp?: string | null) {
  if (!stamp || !Number.isFinite(Date.parse(stamp))) return null;
  const at = new Date(stamp);
  return {
    iso: at.toISOString(),
    label: new Intl.DateTimeFormat("en-GB", {
      day: "numeric", month: "short", year: "numeric", timeZone: "Asia/Colombo",
    }).format(at),
  };
}

// Each listing links to its next neighbours, wrapping at the oldest listing.
// Keep the selected links in feed order and do not change the feed itself.
export function relatedListings<T extends Listing>(rows: T[], current: Listing) {
  const group = rows.filter(a => a.category === current.category && validSlug(a.slug));
  const position = group.findIndex(a => a.slug === current.slug);
  const next = group.slice(position + 1, position + 5);
  const earlier = position > 0 ? group.slice(0, Math.min(position, 4 - next.length)) : [];
  return [...earlier, ...next];
}

function snippetText(value: string) {
  return value.replace(/(^|[^0-9])(?:\+?94|0)(?:[ .-]?\d){9}(?!\d)/g, "$1")
    .replace(/\s+/g, " ").trim();
}

export function adMeta(ad: Listing, base = MAIN_SITE_URL) {
  const group = CATEGORIES.find((c) => c.name === ad.category);
  const canonical = base + "/ad/" + encodeURIComponent(ad.slug || "");
  const local = ad.location && districts.includes(ad.location) ? ad.location : null;
  const heading = snippetText(ad.title) || group?.name || "Classified ad";
  const short = truncate(heading, 62);
  const hasPlace = local && short.toLowerCase().includes(local.toLowerCase());
  const suffix = local && !hasPlace ? " in " + local : "";
  const title = truncate(heading, 62 - suffix.length) + suffix + " | Ads SL";
  const description = truncate(snippetText(ad.description || "") || heading + suffix + " on Ads SL.", 155);
  const published = publishedDate(ad.approved_at);
  const trail: [string, string][] = [];
  if (local) trail.push([local, MAIN_SITE_URL + "/district/" + districtSlug(local)]);
  if (group) trail.push([ad.category, base + "/" + group.slug]);
  return {
    title, description, canonical, ogImage: ad.image_url || DEFAULT_IMAGE,
    isAdult: Boolean(group?.adult), noIndex: isThin(ad),
    schemas: [
      { "@context": "https://schema.org", "@type": "WebPage", name: ad.title,
        description, url: canonical, image: ad.image_url || undefined, datePublished: published?.iso },
      breadcrumbs([...trail, [ad.title, canonical]]),
    ],
  };
}

export function blogMeta(post: {
  title: string; slug: string; content?: string | null; excerpt?: string | null; author?: string | null;
  image_url?: string | null; created_at?: string | null; updated_at?: string | null;
}) {
  const canonical = MAIN_SITE_URL + "/blog/" + encodeURIComponent(post.slug);
  const description = truncate(post.excerpt?.trim() || post.content || post.title, 155);
  return {
    title: truncate(post.title, 50) + " | Ads SL Blog", description, canonical,
    ogImage: post.image_url || DEFAULT_IMAGE, ogType: "article",
    schemas: [
      {
        "@context": "https://schema.org", "@type": "BlogPosting", headline: post.title,
        description, image: post.image_url || undefined, url: canonical, mainEntityOfPage: canonical,
        author: post.author ? { "@type": "Person", name: post.author } : undefined,
        publisher: { "@type": "Organization", name: "Ads SL", logo: DEFAULT_IMAGE },
        datePublished: post.created_at || undefined, dateModified: post.updated_at || undefined,
      },
      breadcrumbs([["Blog", MAIN_SITE_URL + "/blog"], [post.title, canonical]]),
    ],
  };
}
