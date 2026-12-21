import { CATEGORIES, MAIN_SITE_URL, type CategoryConfig } from "./catalog";
export { CATEGORIES, MAIN_SITE_URL, type CategoryConfig };

export function getAdultBaseUrl(): string | null {
  const raw =
    (typeof import.meta !== "undefined" && (import.meta as any).env?.VITE_ADULT_BASE_URL) ||
    (typeof process !== "undefined" && process.env?.VITE_ADULT_BASE_URL) ||
    "";
  const trimmed = String(raw).trim().replace(/\/+$/, "");
  return trimmed ? trimmed : null;
}

export function getCategoryByName(name?: string | null): CategoryConfig | undefined {
  if (!name) return undefined;
  return CATEGORIES.find((c) => c.name === name);
}

export function getCategoryBySlug(slug?: string | null): CategoryConfig | undefined {
  if (!slug) return undefined;
  return CATEGORIES.find((c) => c.slug === slug);
}

export function isAdultCategory(categoryName?: string | null): boolean {
  return Boolean(getCategoryByName(categoryName)?.adult);
}

export function getBaseUrlForCategory(categoryName?: string | null): string {
  if (isAdultCategory(categoryName)) {
    return getAdultBaseUrl() || MAIN_SITE_URL;
  }
  return MAIN_SITE_URL;
}

export function buildCanonicalUrl(path: string, isAdult = false): string {
  const base = isAdult ? getAdultBaseUrl() || MAIN_SITE_URL : MAIN_SITE_URL;
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return `${base}${normalized}`;
}
