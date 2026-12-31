import { SITE_URL } from "./catalog.js";
import { homePageSize } from "./publicListings.js";
import { collectionSchema } from "./searchContent.js";

// Fetch the first 15 cards as before. The next 15 can be linked by title
// in the document and shown in full when the background batch arrives.
export const browseSize = homePageSize * 2;
export const pagePath = number => number === 1 ? "/" : "/page/" + number;
export const validPage = value => /^[1-9]\d?$/.test(value) && Number(value) > 1 && Number(value) <= Math.ceil(1000 / browseSize);

export function pageInfo(number, items) {
  const path = pagePath(number);
  const h1 = "Sri Lanka classified ads – Page " + number;
  const description = "Browse page " + number + " of recent ads across Sri Lanka. Compare towns, categories and prices or return to the newest listings.";
  return { path, h1, title: h1 + " | Ads SL", description, canonical: SITE_URL + path,
    schema: collectionSchema(path, { h1, description }, items, "ad") };
}

export function pageLinks(current, total) {
  const links = [];
  for (let i = 1; i <= total; i++) {
    if (i !== current && (i === 1 || i === total || Math.abs(i - current) <= 1)) {
      links.push([pagePath(i), i === 1 ? "Newest ads" : "Page " + i]);
    }
  }
  return links.length ? [{ heading: "More listings", links }] : [];
}
