import { categorySlugMap, districtToSlug, districts } from "./catalog.js";
import { homeSearch } from "./homeSearch.js";
import { cityLinks } from "./localPages.js";

const [finding, writing] = homeSearch.related;
const spaGuide = ["/blog/spa-ads-in-sri-lanka-7-questions-before-you-book-ed74bd32-8c8e-4b79-8a79-f3457fee529b", "Seven questions to ask before booking a spa"];
const replies = ["/blog/lanka-ads-6-replies-to-copy-in-sinhala-tamil-and-english-917860e0-e721-43e7-b558-0d0d62e43460", "Sample replies in Sinhala, Tamil and English"];
const options = {
  Spa: ["Comparing spa ads", "Two prices can cover different session lengths. Ask how many minutes the quoted price covers, what the package includes and whether a home visit costs extra.", spaGuide],
  Rooms: ["Comparing room prices", "Check whether the rent is per night, week or month. Ask which utilities are included and arrange a viewing before paying a deposit.", replies],
  "Marriage Proposals": ["Replying to a marriage proposal", "Check whether the person or a family member manages the listing. Ask how they prefer to be contacted and keep identity documents private.", writing],
  "Live Cam": ["Protecting your privacy online", "Keep personal documents, passwords and payment codes private. If someone pressures you to send money, stop the conversation and report the listing to Ads SL.", replies],
  "Toys & Accessories": ["Checking an item before buying", "Ask whether the photos show the actual item. Confirm its condition, the accessories included and the total price with delivery.", replies],
};
const local = {
  "Colombo/Nugegoda": "A listing near Nugegoda junction may be some distance from the railway station. Ask for the nearest public landmark and check travel time before setting out.",
  "Colombo/Dehiwala": "Ask whether the advertiser means the area near Dehiwala railway station, Galle Road or farther inland. Check the nearest junction before planning your journey.",
  "Gampaha/Kadawatha": "The town centre and the expressway interchange are different meeting points. Ask for the nearest bus stop or public landmark when checking a Kadawatha listing.",
  Colombo: "A Colombo District listing may be outside Colombo city. Check the town on each card. If a town search returns few results, select All cities to include ads listed only under the district.",
  Gampaha: "Gampaha can mean the town or the wider district. When comparing ads in Kadawatha, Negombo or Gampaha town, confirm the nearest junction and whether the price includes travel.",
};

export function directoryGuide(category, district, city) {
  if (category) {
    const [heading, text, link] = options[category] || [
      "Replying to personal ads", "Use the advertiser’s preferred contact method. Ask whether the listing is current before sharing personal details. Never send identification documents or verification codes.", replies,
    ];
    return { heading, text, links: [link] };
  }
  const place = city || district;
  const text = local[city ? district + "/" + city : district] || (city
    ? "This page only includes listings tagged with " + city + ". Check the wider " + district + " District page for nearby towns and ads that give only a district."
    : "An ad may name the district without giving a town. Choose All cities to include these listings. Check the nearest town and confirm any travel costs before arranging a visit.");
  return { heading: "Checking a location in " + place, text, links: [finding] };
}

// Keep editorial copy intact. Build at most three useful destinations
// below each guide, based on live inventory rather than every possible URL.
export function guideDestinations(slug, inventory) {
  const items = inventory.filter(row => row.status === "approved" && /^[a-z0-9_-]+$/i.test(row.slug || ""));
  if (slug.startsWith("how-to-post-") || slug.includes("relevant-ad-replies")) {
    return [["/about", "How to post and manage an ad"], ["/terms#posting-rules", "Posting rules"], ["/contact", "Ask about publishing"]];
  }
  if (slug.includes("sinhala-tamil")) return [["/si", "සිංහල"], ["/ta", "தமிழ்"], ["/", "Browse in English"]];
  const category = slug.startsWith("spa-ads-") ? "Spa" : slug.includes("marriage-") ? "Marriage Proposals" : null;
  const rows = category ? items.filter(ad => ad.category === category) : items;
  const counts = new Map();
  for (const { location } of rows) {
    if (districts.includes(location)) counts.set(location, (counts.get(location) || 0) + 1);
  }
  const areas = [...counts].sort((a, b) => b[1] - a[1]).slice(0, 2);
  if (category && rows.length) {
    const part = "/" + categorySlugMap[category];
    return [[part, "Browse " + category + " listings"], ...areas.map(([name]) =>
      ["/" + districtToSlug(name) + part, category + " in " + name])];
  }
  if (slug.startsWith("sl-ads-sri-lanka-") && cityLinks(rows).length) return cityLinks(rows).slice(0, 3);
  return [["/", "Browse current ads"], ...areas.map(([name]) => ["/district/" + districtToSlug(name), "Ads in " + name])];
}
