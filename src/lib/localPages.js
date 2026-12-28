import cities from "../data/cities.json" with { type: "json" };
import { categorySlugMap, districts, districtToSlug } from "./catalog.js";

// Resolve both parts against the same names as the posting form. Avoid
// publishing a second competing page for e.g. Kandy city and Kandy district.
export function cityFromSlug(district, slug) {
  if (!districts.includes(district)) return undefined;
  return cities[district]?.find(name => name !== district && districtToSlug(name) === slug);
}

export function cityPath(district, city) {
  return "/district/" + districtToSlug(district) + "/" + districtToSlug(city);
}

// Only promote a city if it has a useful selection of its own. All other
// places remain available through the existing interactive district filter.
export function cityLinks(items, district = undefined) {
  const areas = new Map();
  const seen = new Set();
  for (const { slug, location, city, status } of items) {
    if ((status !== undefined && status !== "approved") || !districts.includes(location)
      || (district && district !== location) || !/^[a-z0-9_-]+$/i.test(slug || "") || seen.has(slug)) continue;
    seen.add(slug);
    if (!areas.has(location)) areas.set(location, { total: 0, counts: new Map() });
    const area = areas.get(location);
    area.total++;
    if (city && city !== location && cities[location]?.includes(city)) {
      area.counts.set(city, (area.counts.get(city) || 0) + 1);
    }
  }
  const links = [];
  for (const [name, area] of areas) {
    for (const [city, count] of area.counts) {
      if (count >= 3 && count < area.total) {
        links.push([cityPath(name, city), city + " ads"]);
      }
    }
  }
  return links.sort((a, b) => a[1].localeCompare(b[1], "en"));
}

export function homeDirectory(items) {
  const areas = new Set(items?.map(ad => ad.location));
  const categories = new Set(items?.map(ad => ad.category));
  return [
    { heading: "Browse Sri Lanka ads by district", links: districts
      .filter(name => !items || areas.has(name))
      .map(name => ["/district/" + districtToSlug(name), name]) },
    { heading: "Browse by city", links: cityLinks(items || []) },
    { heading: items ? "Categories with listings" : "Categories", links: Object.entries(categorySlugMap)
      .filter(([name]) => !items || categories.has(name))
      .map(([name, slug]) => ["/" + slug, name]) },
  ].filter(section => section.links.length);
}
