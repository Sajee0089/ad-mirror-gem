import { describe, expect, it } from "vitest";
import { homeSearch } from "../lib/homeSearch";
import { renderHtml } from "../../scripts/render-html.mjs";

describe("homepage search information", () => {
  const template = '<html><head><title>Test</title></head><body><div id="root"></div></body></html>';
  const doc = new DOMParser().parseFromString(renderHtml(template, homeSearch), "text/html");

  it("identifies a single website with the homepage canonical", () => {
    const data = doc.querySelectorAll('script[type="application/ld+json"]');
    expect(data).toHaveLength(1);
    const website = JSON.parse(data[0].textContent!);
    expect(website).toMatchObject({ "@type": "WebSite", name: "Ads SL", url: "https://www.ads-sl.com/" });
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(website.url);
    expect(doc.title).toBe(homeSearch.title);
    expect(doc.querySelector('meta[name="description"]')?.getAttribute("content")).toBe(website.description);
    expect(doc.querySelector('meta[property="og:image"]')?.getAttribute("content")).toBe(homeSearch.image);
  });

  it("makes the same district guidance and resource links available without JavaScript", () => {
    expect(doc.body.textContent).toContain(homeSearch.intro);
    for (const [path, label] of homeSearch.related) {
      expect(doc.querySelector(`a[href="${path}"]`)?.textContent).toBe(label);
    }
  });
});
