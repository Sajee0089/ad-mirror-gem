import { directoryGuide } from "./guides.js";
import { publisher } from "./homeSearch.js";
import { SITE_URL, categoryLabel, categorySlugMap, districts, districtToSlug } from "./catalog.js";
import { cityLinks, cityPath } from "./localPages.js";

// Keep the initial HTML and the titles after client navigation consistent.
const segmenter = typeof Intl.Segmenter === "function"
  ? new Intl.Segmenter("si", { granularity: "grapheme" }) : null;
export function excerpt(text, max) {
  const value = (text || "").replace(/\s+/g, " ").trim();
  if (value.length <= max) return value;
  let part = "";
  for (const token of segmenter?.segment(value) ?? value) {
    const segment = typeof token === "string" ? token : token.segment;
    if (part.length + segment.length >= max) break;
    part += segment;
  }
  const lastSpace = part.lastIndexOf(" ");
  if (lastSpace >= max * 0.55) part = part.slice(0, lastSpace);
  return part.replace(/[\s|,.:–—-]+$/u, "") + "…";
}

export function searchTitle(title, location = "") {
  const name = title.replace(/\s*[|–—-]\s*(?:ads-sl\.com|ads sl(?: blog)?)\s*$/i, "").trim() || title;
  const suffix = (location && location.length <= 24 ? " | " + location : "") + " | Ads SL";
  return excerpt(name, 66 - suffix.length) + suffix;
}

export function directoryMeta(category, district) {
  if (category === "Spa" && !district) {
    return {
      h1: "Spa ads in Sri Lanka", title: "Spa Ads in Sri Lanka by District | Ads SL",
      description: "Browse spa ads by district in Sri Lanka. Compare advertised prices, check session lengths and see what to ask before booking.",
    };
  }
  if (district && !category) {
    const h1 = "SL Ads in " + district + " District";
    return {
      h1, title: searchTitle(h1),
      description: "Browse current classified ads in " + district + " District, Sri Lanka. Filter by city and compare locations, listings and advertised prices.",
    };
  }
  const heading = (category || "Classified") + " ads in " + (district || "Sri Lanka");
  return {
    h1: heading, title: searchTitle(heading),
    description: "Browse " + heading + ". Compare listings by location and check the price and contact details in each ad.",
  };
}

// Link to adjacent guides in publication order.
export function relatedLinks(items, slug, kind) {
  const list = items.filter(item => /^[a-z0-9_-]+$/i.test(item.slug || "") && item.title);
  const index = list.findIndex(item => item.slug === slug);
  const picks = index < 0 ? list.slice(0, 2) : [list[index - 1], list[index + 1]];
  return picks.filter(Boolean).map(item => ["/" + kind + "/" + item.slug, excerpt(item.title, 82)]);
}

// Preserve authors' plain text. Interpret numbered headings and only link
// supported Ads SL paths. Never inject article text as HTML.
export function articleBlocks(content) {
  return content.split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
    const heading = line.length <= 100 && /^(?:\d{1,2}\.\s+|Frequently asked questions\b|How to |How should |Example \d+ [—–]|Safety Tips\b|\d+ questions to ask\b|Which spa package\b|What belongs in\b)/i.test(line);
    const parts = line.split(/(https:\/\/www\.ads-sl\.com\/(?:[a-z0-9-]+(?:\/[a-z0-9-]+)?)?)(?=[\s).,"”]|$)/gi);
    return { heading, parts };
  });
}

export const blogIndex = {
  title: "Ads SL Blog | Sri Lanka Classifieds",
  h1: "Ads SL Blog",
  description: "Guides to finding Sri Lanka ads, comparing listings and writing an ad that gets useful replies.",
};

// The legacy importer used the author field for URL slugs on some posts.
// Do not describe these identifiers as authors.
export function articleAuthor(value) {
  const name = value?.trim();
  return name && !/^[a-z0-9]+(?:-[a-z0-9]+){2,}$/i.test(name) ? name : "";
}

// Use the saved timestamp for metadata and display the corresponding
// calendar day in Sri Lanka, even when the server runs in another time zone.
export function articleTimestamp(value) {
  if (typeof value !== "string" || !value.trim()) return undefined;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : undefined;
}

export function articleDateLabel(timestamp, month = "long") {
  return new Date(timestamp).toLocaleDateString("en-US", {
    timeZone: "Asia/Colombo", year: "numeric", month, day: "numeric",
  });
}

export function articleSchema(post) {
  const url = SITE_URL + "/blog/" + post.slug;
  const author = articleAuthor(post.author);
  const published = articleTimestamp(post.created_at);
  const modified = articleTimestamp(post.updated_at);
  return {
    "@context": "https://schema.org", "@type": "BlogPosting",
    url, headline: post.title, description: excerpt(post.excerpt || post.content, 160),
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    publisher: { "@type": "Organization", "@id": publisher["@id"], name: publisher.name, url: publisher.url },
    ...(author && { author: { "@type": /^Ads SL( Team)?$/i.test(author) ? "Organization" : "Person", name: author } }),
    ...(post.image_url && { image: post.image_url }),
    ...(published && { datePublished: published }),
    ...(modified && published && modified >= published && { dateModified: modified }),
  };
}

export function breadcrumbs(entries) {
  return {
    "@type": "BreadcrumbList",
    itemListElement: [["/", "Home"], ...entries].map(([path, name], index) => ({
      "@type": "ListItem", position: index + 1, item: SITE_URL + path, name,
    })),
  };
}

export function collectionSchema(path, meta, items, kind, trail = []) {
  const links = items.filter(row => /^[a-z0-9_-]+$/i.test(row.slug || "") && row.title);
  if (!links.length) return null;
  return {
    "@context": "https://schema.org", "@type": "CollectionPage",
    name: meta.h1, url: SITE_URL + path, description: meta.description,
    breadcrumb: breadcrumbs([...trail, [path, meta.h1]]),
    mainEntity: {
      "@type": "ItemList", numberOfItems: links.length,
      itemListElement: links.map((row, i) => ({
        "@type": "ListItem", position: i + 1, name: row.title, url: SITE_URL + "/" + kind + "/" + row.slug,
      })),
    },
  };
}

// Give both renderers the same public links and local information.
// Never generate district/category pages from arbitrary user text.
export function directoryInfo(category, district, items, city = undefined) {
  const slug = category && categorySlugMap[category];
  const area = district && districtToSlug(district);
  const districtPath = "/district/" + area;
  const localLinks = district && !category ? cityLinks(items, district) : [];
  if (city && district && !category) {
    const path = cityPath(district, city);
    const listings = items.filter(ad => ad.city === city);
    const count = listings.length;
    const categories = Object.keys(categorySlugMap).filter(name => listings.some(ad => ad.category === name));
    const breakdown = categories.map(name => categoryLabel(name) + " (" + listings.filter(ad => ad.category === name).length + ")");
    const latest = listings.map(ad => articleTimestamp(ad.approved_at || ad.created_at)).filter(Boolean).sort().pop();
    const summary = [
      count + (count === 1 ? " listing" : " listings") + " in " + city + ", " + district + " District, newest first.",
      latest && "Latest post on " + articleDateLabel(latest) + ".",
      breakdown.join(" · "),
    ].filter(Boolean).join(" ");
    const districtCategories = categories.filter(name => items.some(ad => ad.city !== city && ad.category === name))
      .map(name => ["/" + area + "/" + categorySlugMap[name], categoryLabel(name) + " across " + district + " District"]);
    const h1 = "SL Ads in " + city;
    return {
      path, h1, title: searchTitle(h1, district),
      description: "Browse classified ads in " + city + ", " + district + " District, Sri Lanka. Compare recent listings and check details with the advertiser.",
      intro: summary,
      trail: [[districtPath, district]], groups: [], guide: count ? directoryGuide(category, district, city) : null,
      relatedHeading: "Browse more in " + district,
      related: [[districtPath, "All ads in " + district], ...localLinks.filter(([href]) => href !== path), ...districtCategories],
      noIndex: !localLinks.some(([href]) => href === path),
    };
  }
  const path = slug ? (area ? "/" + area : "") + "/" + slug : districtPath;
  const meta = directoryMeta(category, district);
  const trail = district && category ? [[districtPath, district]] : [];
  const related = [];
  if (category && district) {
    related.push([districtPath, "All ads in " + district], ["/" + slug, categoryLabel(category) + " across Sri Lanka"]);
  } else if (category) {
    for (const name of districts) {
      if (items.some(ad => ad.location === name)) related.push(["/" + districtToSlug(name) + "/" + slug, categoryLabel(category) + " in " + name]);
    }
  } else {
    for (const [name, part] of Object.entries(categorySlugMap)) {
      if (items.some(ad => ad.category === name)) related.push(["/" + area + "/" + part, categoryLabel(name) + " in " + district]);
    }
  }
  const cities = [...new Set(items.map(item => item.city).filter(Boolean))].sort();
  const local = district && cities.length ? " Locations include " + cities.slice(0, 5).join(", ") + "." : "";
  const intro = items.length
    ? items.length + (items.length === 1 ? " listing" : " listings") + " in " + (district || "Sri Lanka") + ", newest first." + local
    : "No listings are available in " + (district || "Sri Lanka") + " for this selection.";
  return {
    ...meta, path, intro, related, trail, noIndex: false, guide: items.length ? directoryGuide(category, district) : null,
    groups: localLinks.length ? [{ heading: "Browse by city", links: localLinks }] : [],
    relatedHeading: category && district ? "Browse more" : category ? "Browse by district" : "Browse by category",
  };
}

// Only needed when a schema lacks the automatic blog slug trigger.
export function newBlogSlug(title, id) {
  const stem = title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 72).replace(/^-+|-+$/g, "");
  return (stem || "guide") + "-" + id;
}
