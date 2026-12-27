import { categorySlugMap as categories, districtToSlug } from "./catalog.js";
export { SITE_URL, districtToSlug } from "./catalog.js";
export const categorySlugMap: Record<string, string> = categories;

export const categoryFromSlug: Record<string, string> = Object.fromEntries(
  Object.entries(categorySlugMap).map(([k, v]) => [v, k])
);

export const allCategorySlugs = Object.values(categorySlugMap);

export const districtFromSlug = (slug: string, districts: string[]) =>
  districts.find((d) => districtToSlug(d) === slug) || null;

export const getAdUrl = (slug: string) => `/ad/${slug}`;
export const getDistrictUrl = (district: string) => `/district/${districtToSlug(district)}`;
export const getCategoryUrl = (category: string) => `/${categorySlugMap[category] || category}`;
export const getDistrictCategoryUrl = (district: string, category: string) =>
  `/${districtToSlug(district)}/${categorySlugMap[category] || category}`;
