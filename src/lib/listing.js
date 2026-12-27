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

export function listingMetadata(ad, url) {
  const clean = s => s.replace(/\s+/g, " ").trim();
  const title = clean(ad.title);
  const description = clean(ad.description);
  const price = formatPrice(ad.price_lkr);
  const image = ad.image_url || ad.additional_image_urls?.[0];
  const page = {
    "@context": "https://schema.org",
    "@type": "ItemPage",
    name: title, description: description.slice(0, 500), url,
    ...(image && { image }),
  };
  // Ads SL hosts classifieds. It does not sell or fulfill these listings.
  if (price) page.mainEntity = {
    "@type": "Offer", name: title, url, category: ad.category,
    price: ad.price_lkr, priceCurrency: "LKR",
    areaServed: { "@type": "Country", name: "Sri Lanka" },
  };
  return {
    title: [Array.from(title).slice(0, 65).join(""), ad.location, "Ads SL"].filter(Boolean).join(" | "),
    description: [ad.category, ad.location, price, description].filter(Boolean).join(" · ").slice(0, 165),
    image, page,
  };
}
