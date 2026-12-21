export interface CategoryConfig {
  name: string;
  slug: string;
  adult: boolean;
  shortLabel: string;
  description: string;
}

export const CATEGORIES: CategoryConfig[] = [
  {
    name: "Spa",
    slug: "spa-ads",
    adult: false,
    shortLabel: "Spa & Wellness",
    description: "Ayurvedic, massage, and wellness spa listings across Sri Lanka.",
  },
  {
    name: "Live Cam",
    slug: "live-cam-ads",
    adult: true,
    shortLabel: "Live Cam",
    description: "Adult online listings. Avoid advance payments and sharing private images.",
  },
  {
    name: "Girls Personal",
    slug: "girls-personal-ads",
    adult: true,
    shortLabel: "Girls Personal",
    description: "Adult personal classifieds posted by women across Sri Lanka.",
  },
  {
    name: "Boys Personal",
    slug: "boys-personal-ads",
    adult: true,
    shortLabel: "Boys Personal",
    description: "Adult personal classifieds posted by men across Sri Lanka.",
  },
  {
    name: "Shemale Personal",
    slug: "shemale-personal-ads",
    adult: true,
    shortLabel: "Shemale Personal",
    description: "Adult personal classifieds across Sri Lanka.",
  },
  {
    name: "Marriage Proposals",
    slug: "marriage-proposals",
    adult: false,
    shortLabel: "Marriage Proposals",
    description: "Matrimonial listings from Sri Lankan families and individuals.",
  },
  {
    name: "Rooms",
    slug: "rooms-ads",
    adult: false,
    shortLabel: "Rooms",
    description: "Short-stay and monthly rooms for rent across all 25 Sri Lankan districts.",
  },
  {
    name: "Toys & Accessories",
    slug: "toys-accessories-ads",
    adult: true,
    shortLabel: "Toys & Accessories",
    description: "Adult wellness accessories. Check availability and delivery with the seller.",
  },
];

export const MAIN_SITE_URL = "https://www.ads-sl.com";
