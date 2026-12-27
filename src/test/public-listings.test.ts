import { describe, expect, it } from "vitest";
import { parsePrice, formatPrice, listingMetadata } from "../lib/listing";
import { generateSitemap } from "../../scripts/generate-sitemap.mjs";
import { renderHtml } from "../../scripts/render-html.mjs";

const ad = { status: "approved", slug: "sample", title: "Sample", location: "Online",
  category: "Spa", description: "Example", price_lkr: 1250.75 };
const url = "https://www.ads-sl.com/ad/sample";

describe("classified prices and search results", () => {
  it("validates rupees and formats them for visitors", () => {
    for (const value of ["", "0", "1e3", "Free", "-5", "1.005", "1000000000"])
      expect(parsePrice(value)).toBeNull();
    expect(parsePrice("1250.75")).toBe(1250.75);
    expect(formatPrice(1250.75)).toBe("LKR 1,250.75");
    expect(formatPrice(1500)).toBe("LKR 1,500");
    expect(formatPrice(null)).toBe("");
  });

  it("emits numeric offers only when advertisers provided the price", () => {
    const { page } = listingMetadata(ad, url);
    expect(page).toMatchObject({ "@type": "ItemPage", mainEntity: { price: 1250.75, priceCurrency: "LKR" } });
    expect(listingMetadata({ ...ad, price_lkr: null }, url).page).not.toHaveProperty("mainEntity");
  });

  it("includes only public ads and valid directory routes", () => {
    const xml = generateSitemap([ad, ad, { ...ad, slug: "other", location: "Kandy" },
      ...["pending", "scheduled", "rejected"].map(status => ({ ...ad, slug: "private", status }))], []);
    expect(xml.split(url)).toHaveLength(2);
    expect(xml).toContain("/kandy/spa-ads");
    expect(xml).not.toMatch(/private|online/);
  });

  it("preserves the canonical and escapes user content in both HTML and JSON", () => {
    const title = '</script><script>bad()</script> $&';
    const { page } = listingMetadata({ ...ad, title }, url);
    const html = renderHtml('<html><head><title>Site</title></head><body><div id="root"></div></body></html>',
      { path: "/ad/sample", h1: title, title, schema: page, intro: title, description: title });
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
    expect(doc.querySelector("link")?.href).toBe(url);
    expect(doc.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(url);
    expect(doc.querySelector("h1")?.textContent).toBe(title);
    expect(doc.scripts).toHaveLength(1);
    expect(JSON.parse(doc.scripts[0].textContent!).name).toBe(title);
  });
});
