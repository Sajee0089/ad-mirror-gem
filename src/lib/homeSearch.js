import { SITE_URL } from "./catalog.js";

// One source for the initial HTML and the interactive homepage.
export const publisher = {
  "@type": "Organization",
  "@id": SITE_URL + "/#organization",
  name: "Ads SL",
  url: SITE_URL + "/",
  logo: SITE_URL + "/logo.png",
  areaServed: { "@type": "Country", name: "Sri Lanka" },
  contactPoint: {
    "@type": "ContactPoint", contactType: "customer support",
    url: SITE_URL + "/contact", email: "support@ads-sl.com", telephone: "+94789663179",
  },
};

export const aboutPage = {
  path: "/about",
  h1: "About Ads SL",
  title: "About Ads SL | How to Post an Ad in Sri Lanka",
  description: "Learn how to post an ad on Ads SL, choose a city, check approval status and report a suspicious listing in Sri Lanka.",
  intro: "Ads SL is a classified ads directory for Sri Lanka. Browse by category or choose a district and city. You can read listings and contact advertisers without an account.",
  posting: "Contact Ads SL support about publishing. Sign in, choose Post Ad and select a category. For a local listing, choose your district and the nearest city. Enter a price in Sri Lankan rupees, add your contact number and upload a photo. Submit the listing for review, then check My Ads for its status.",
  schema: {
    "@context": "https://schema.org", "@type": "AboutPage", name: "About Ads SL",
    url: SITE_URL + "/about", mainEntity: publisher,
  },
};

export const contactPage = {
  path: "/contact",
  h1: "Contact Ads SL",
  title: "Contact Ads SL | Support and WhatsApp",
  description: "Contact Ads SL support about posting, managing or reporting a classified ad in Sri Lanka. Include the ad link so we can find the right listing.",
  intro: "For help with an ad, contact Ads SL on WhatsApp at +94 78 966 3179 or email support@ads-sl.com. Include the ad link when reporting an issue.",
  schema: {
    "@context": "https://schema.org", "@type": "ContactPage", name: "Contact Ads SL",
    url: SITE_URL + "/contact", about: publisher,
  },
};

const description = "Browse the latest SL ads by city, district and category in Sri Lanka. Compare listings, check prices where shown and contact advertisers without signing in.";
export const homeSearch = {
  path: "/",
  title: "SL Ads by City and District | Ads SL Sri Lanka",
  description,
  image: SITE_URL + "/logo.png",
  h1: "SL Ads by City and District",
  intro: "To find Sri Lanka ads near you, choose a district and then a city. For example, select Colombo, then Nugegoda, Kottawa or Malabe. Choose All cities to include ads that only name the district.",
  relatedHeading: "Using Ads SL",
  related: [
    ["/blog/sl-ads-sri-lanka-7-smart-ways-to-find-local-ads-a43dca22-eb04-4606-bea0-3d12bad250a4", "How to find and compare local ads in Sri Lanka"],
    ["/blog/lanka-ads-8-ways-to-get-more-relevant-ad-replies-6847d333-518f-49df-b99e-63a99907cf68", "How to write a listing that gets relevant replies"],
    ["/about", "How to add a listing on Ads SL"],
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
    publisher,
    spatialCoverage: { "@type": "Country", name: "Sri Lanka" },
  },
};
