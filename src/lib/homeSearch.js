import { SITE_URL } from "./catalog.js";

// One source for the initial HTML and the interactive homepage.
const description = "Browse Sri Lanka ads by district, city and category. Compare personal ads and spa listings, or learn how to post a classified ad on Ads SL.";
export const homeSearch = {
  path: "/",
  title: "SL Ads by City and District | Ads SL Sri Lanka",
  description,
  image: SITE_URL + "/logo.png",
  h1: "Ads SL — Classified Ads in Sri Lanka",
  intro: "Ads SL is a Sri Lankan classifieds directory. Choose a district and then a city to narrow your search. Select All cities to include listings that specify only a district.",
  relatedHeading: "Using Ads SL",
  related: [
    ["/blog/sl-ads-sri-lanka-7-smart-ways-to-find-local-ads-a43dca22-eb04-4606-bea0-3d12bad250a4", "How to find and compare local ads in Sri Lanka"],
    ["/blog/lanka-ads-8-ways-to-get-more-relevant-ad-replies-6847d333-518f-49df-b99e-63a99907cf68", "How to write a listing that gets relevant replies"],
    ["/about", "About Ads SL"],
    ["/contact", "Contact Ads SL about a listing"],
  ],
  schema: {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": SITE_URL + "/#website",
    name: "Ads SL",
    alternateName: "ads-sl.com",
    url: SITE_URL + "/",
    description,
    spatialCoverage: { "@type": "Country", name: "Sri Lanka" },
  },
};
