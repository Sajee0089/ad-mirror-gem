import { categorySlugMap, districts, districtToSlug } from "./catalog.js";
import { breadcrumbs, searchTitle, articleTimestamp, excerpt } from "./searchContent.js";
// Shared by the submission forms, React and the public HTML renderer.
export function parsePrice(input) {
  const text = input.trim();
  if (!/^\d{1,9}(?:\.\d{1,2})?$/.test(text)) return null;
  const price = Number(text);
  return price > 0 ? price : null;
}

export function formatPrice(price) {
  if (!Number.isFinite(price) || price <= 0) return "";
  return "LKR " + price.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(price) ? 0 : 2,
    maximumFractionDigits: 2,
  });
}

export function locationLabel({ city = null, location = null }) {
  return city && city !== location ? [city, location].filter(Boolean).join(", ") : location;
}

export function listingMetadata(ad, url) {
  const clean = s => s.replace(/\s+/g, " ").trim();
  const title = clean(ad.title);
  const description = clean(ad.description);
  const price = formatPrice(ad.price_lkr);
  const image = ad.image_url || ad.additional_image_urls?.[0];
  const trail = [];
  if (districts.includes(ad.location)) trail.push(["/district/" + districtToSlug(ad.location), ad.location]);
  if (Object.hasOwn(categorySlugMap, ad.category)) trail.push(["/" + categorySlugMap[ad.category], ad.category]);
  trail.push(["/ad/" + ad.slug, title]);
  const published = articleTimestamp(ad.approved_at || ad.created_at);
  const page = {
    "@context": "https://schema.org",
    "@type": "ItemPage",
    breadcrumb: breadcrumbs(trail),
    name: title, description: description.slice(0, 500), url,
    ...(image && { image }),
    ...(published && { datePublished: published }),
  };
  // Ads SL hosts classifieds. It does not sell or fulfill these listings.
  if (price) page.mainEntity = {
    "@type": "Offer", name: title, url, category: ad.category,
    price: ad.price_lkr, priceCurrency: "LKR",
    areaServed: { "@type": "Country", name: "Sri Lanka" },
  };
  return {
    title: searchTitle(title, ad.location),
    description: excerpt([ad.category, locationLabel(ad), price, description].filter(Boolean).join(" · "), 165),
    image, page,
  };
}
