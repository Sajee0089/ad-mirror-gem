export const SITE_URL = "https://www.ads-sl.com";

export const categorySlugMap = {
  "Spa": "spa-ads",
  "Live Cam": "live-cam-ads",
  "Girls Personal": "girls-personal-ads",
  "Boys Personal": "boys-personal-ads",
  "Shemale Personal": "shemale-personal-ads",
  "Marriage Proposals": "marriage-proposals",
  "Rooms": "rooms-ads",
  "Toys & Accessories": "toys-accessories-ads",
};

export const districts = [
  "Colombo",
  "Gampaha",
  "Kalutara",
  "Kandy",
  "Matale",
  "Nuwara Eliya",
  "Galle",
  "Matara",
  "Hambantota",
  "Jaffna",
  "Kilinochchi",
  "Mannar",
  "Mullaitivu",
  "Vavuniya",
  "Batticaloa",
  "Ampara",
  "Trincomalee",
  "Kurunegala",
  "Puttalam",
  "Anuradhapura",
  "Polonnaruwa",
  "Badulla",
  "Monaragala",
  "Ratnapura",
  "Kegalle",
];

export const districtToSlug = (district) =>
  district.toLowerCase().replace(/\s+/g, "-");

// Use human-readable navigation text independently of saved category names.
export const categoryLabel = name => ({
  "Spa": "Spa ads", "Live Cam": "Live cam ads", "Girls Personal": "Girls personal ads",
  "Boys Personal": "Boys personal ads", "Shemale Personal": "Shemale personal ads",
  "Marriage Proposals": "Marriage proposals", "Rooms": "Rooms", "Toys & Accessories": "Toys and accessories",
})[name] || name;
