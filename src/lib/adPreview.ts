// Read the existing public markup before React mounts. Never parse ad text as HTML.
let preview = typeof document === "undefined" ? null
  : document.querySelector<HTMLElement>("#root > main[data-ad-slug]");

export type AdLink = { href: string; title: string };

export function initialRelated(slug?: string): AdLink[] | null {
  if (!preview || preview.dataset.adSlug !== slug) return null;
  return Array.from(preview.querySelectorAll<HTMLAnchorElement>("[data-related] a")).map(a => ({
    href: a.getAttribute("href") || "", title: a.textContent || "",
  })).filter(a => a.href.startsWith("/ad/"));
}

export function releasePreview() {
  preview = null;
}

export function previewForPath(pathname: string) {
  if (!preview) return null;
  return pathname.replace(/\/$/, "") === "/ad/" + encodeURIComponent(preview.dataset.adSlug || "")
    ? preview : null;
}
