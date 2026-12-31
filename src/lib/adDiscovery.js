import { SITE_URL, categoryLabel, categorySlugMap, districts, districtToSlug } from "./catalog.js";
import { cityFromSlug, cityPath } from "./localPages.js";
import { publisher } from "./homeSearch.js";

// Generate the same destinations for the sitemap, first HTML and client router.
function directories(ad, townPath) {
  const category = Object.hasOwn(categorySlugMap, ad.category) ? categorySlugMap[ad.category] : null;
  const district = districts.includes(ad.location) ? districtToSlug(ad.location) : null;
  const town = district && ad.city && townPath === cityPath(ad.location, ad.city)
    && cityFromSlug(ad.location, districtToSlug(ad.city)) === ad.city;
  return {
    local: category && district ? [`/${district}/${category}`, `${categoryLabel(ad.category)} in ${ad.location}`] : null,
    town: town ? [townPath, `Ads in ${ad.city}`] : null,
    district: district ? [`/district/${district}`, `All ads in ${ad.location}`] : null,
    category: category ? [`/${category}`, `${categoryLabel(ad.category)} across Sri Lanka`] : null,
  };
}

export function adParents(ad, townPath = null) {
  return Object.values(directories(ad, townPath)).filter(Boolean);
}

export function adBrowseLinks(ad, townPath = null) {
  const { local, town, district, category } = directories(ad, townPath);
  const label = category && categoryLabel(ad.category).replace(/\b[a-z]/g, letter => letter.toUpperCase());
  return {
    primary: [
      category && [category[0], "More " + label],
      town || (district && [district[0], "Ads in " + ad.location]),
      ["/", "All Ads"],
    ].filter(Boolean),
    nearby: [local, town && district].filter(Boolean),
  };
}

export const safety = {
  heading: "Safety tips",
  paragraphs: [
    ["si", "Ads SL යනු දැන්වීම් පළ කරන වෙබ් අඩවියකි. පරිශීලකයන් අතර සිදුවන ගනුදෙනු සඳහා අපි සහතිකයක් ලබා නොදෙමු. මිල සහ ස්ථානය දැන්වීම්කරුගෙන් තහවුරු කරගන්න."],
    ["en", "Ads SL publishes classified ads. We don’t guarantee transactions between users. Confirm the price and location directly with the advertiser."],
    ["si", "භාණ්ඩය හෝ සේවාව පරීක්ෂා කිරීමට පෙර අත්තිකාරම් මුදල් යවන්න එපා. බැංකු මුරපද හෝ එක් වරක් භාවිත කරන කේත (OTP) කිසිවෙකුට දෙන්න එපා. සැක සහිත දැන්වීම් අපට දන්වන්න."],
    ["en", "Don’t send a deposit before you check the item or service. Never share a banking password or a one-time code (OTP). Report suspicious ads below."],
  ],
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
