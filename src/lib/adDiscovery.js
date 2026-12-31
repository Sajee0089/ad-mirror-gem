import { SITE_URL, categoryLabel, categorySlugMap, districts, districtToSlug } from "./catalog.js";
import { cityFromSlug, cityPath } from "./localPages.js";
import { publisher } from "./homeSearch.js";

// Generate the same destinations for the sitemap, first HTML and client router.
export function adParents(ad, townPath = null) {
  const category = Object.hasOwn(categorySlugMap, ad.category) ? categorySlugMap[ad.category] : null;
  const district = districts.includes(ad.location) ? districtToSlug(ad.location) : null;
  const town = district && ad.city && townPath === cityPath(ad.location, ad.city)
    && cityFromSlug(ad.location, districtToSlug(ad.city)) === ad.city;
  return [
    ...(category && district ? [[`/${district}/${category}`, `${categoryLabel(ad.category)} in ${ad.location}`]] : []),
    ...(town ? [[townPath, `Ads in ${ad.city}`]] : []),
    ...(district ? [[`/district/${district}`, `All ads in ${ad.location}`]] : []),
    ...(category ? [[`/${category}`, `${categoryLabel(ad.category)} across Sri Lanka`]] : []),
  ];
}

export const safety = {
  heading: "Safety tips",
  en: "Confirm the details before paying. Never share an OTP or send money under pressure.",
  si: "ගෙවීමට පෙර විස්තර තහවුරු කරගන්න. OTP කේත කිසිවෙකුට නොදෙන්න. බලපෑමට හසු වී මුදල් යවන්න එපා.",
  report: "Report this ad",
  help: "The ad link is included. Add what happened and send the message to Ads SL support.",
};

// Only the canonical public link goes into the draft. Never include tracking
// parameters, account data, or the advertiser's contact number.
export function reportLinks(slug) {
  const support = publisher.contactPoint;
  const message = encodeURIComponent("Please review this ad on Ads SL.\n" + SITE_URL + "/ad/" + slug + "\n\n");
  return [
    ["https://wa.me/" + support.telephone.replace(/\D/g, "") + "?text=" + message, "Report via WhatsApp"],
    ["mailto:" + support.email + "?subject=Report%20an%20ad&body=" + message, "Report by email"],
  ];
}
