import catalog from "@/data/cities.json";

export function citiesFor(district?: string | null): string[] {
  return district && Object.prototype.hasOwnProperty.call(catalog, district) ? catalog[district as keyof typeof catalog] : [];
}

export type AdArea = { district: string; city: string };
export const emptyArea: AdArea = { district: "", city: "" };

export function adLocation(category: string, area: AdArea) {
  const location = category === "Live Cam" || !area.district || area.district === "All"
    ? "Online" : area.district;
  return { location, city: citiesFor(location).includes(area.city) ? area.city : null };
}

type SearchableAd = { title: string; description: string; location?: string; city?: string };

export function matchesSearch(ad: SearchableAd, district: string | null, city: string, query: string) {
  if (district && (district !== ad.location || (city && city !== ad.city))) return false;
  const q = query.trim().toLowerCase();
  if (!q || ad.title.toLowerCase().includes(q) || ad.description.toLowerCase().includes(q)) return true;
  const normalize = (value: string) => value.toLowerCase().replace(/[-\s]/g, "").replace("malambe", "malabe");
  const place = normalize(q);
  return !!place && !!ad.city && normalize(ad.city).includes(place);
}
