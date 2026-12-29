import { describe, expect, it } from "vitest";
import { articleBlocks, articleSchema, directoryMeta, excerpt, relatedLinks, searchTitle } from "../lib/searchContent";
import { renderHtml } from "../../scripts/render-html.mjs";
import { renderToStaticMarkup } from "react-dom/server";
import { privacyPage, termsPage } from "../lib/policies";
import { generateSitemap } from "../../scripts/generate-sitemap.mjs";
import config from "../../vercel.json";

describe("legacy public paths", () => {
  it("redirects the two old addresses without rewriting individual articles", () => {
    expect(config.redirects).toEqual(expect.arrayContaining([
      { source: "/blog", destination: "/blogs", permanent: true },
      { source: "/posting-rules", destination: "/terms#posting-rules", permanent: true },
    ]));
    expect(config.redirects.some(rule => rule.source.startsWith("/blog/"))).toBe(false);
    const sitemap = generateSitemap([], [{ slug: "sample" }]);
    for (const path of ["/blogs", "/blog/sample", "/privacy", "/terms"]) {
      expect(sitemap).toContain("https://www.ads-sl.com" + path + "</loc>");
    }
    expect(sitemap).not.toMatch(/\/(blog|posting-rules)<\/loc>/);
    expect(renderToStaticMarkup(termsPage.body)).toContain('id="posting-rules"');
    expect(renderToStaticMarkup(privacyPage.body)).toContain("Information We Collect");
  });
  it("omits unknown dates and changes that predate publication", () => {
    const post = { slug: "test", title: "Test", content: "Text", updated_at: "2026-02-01T10:00:00Z" };
    expect(articleSchema({ ...post, created_at: "invalid" })).not.toHaveProperty("datePublished");
    expect(articleSchema({ ...post, created_at: "2026-03-01T10:00:00Z" })).not.toHaveProperty("dateModified");
  });
});

describe("public page content", () => {
  it("keeps the brand once and budgets for the district", () => {
    expect(searchTitle("A local guide | Ads SL")).toBe("A local guide | Ads SL");
    const title = searchTitle("දැන්වීමක් 🪷 ".repeat(18), "Nuwara Eliya");
    expect(title.length).toBeLessThanOrEqual(66);
    expect(title).toMatch(/… \| Nuwara Eliya \| Ads SL$/);
    expect(excerpt("One two three four", 12)).toBe("One two…");
    expect(directoryMeta(null, "Matale").title).toBe("SL Ads in Matale District | Ads SL");
    expect(directoryMeta("Rooms", "Matale").title).toBe("Rooms ads in Matale | Ads SL");
  });
  it("provides navigable neighbors without self-links or invalid routes", () => {
    const items = ["first", "second", "../bad", "third"].map(slug => ({ slug, title: slug }));
    expect(relatedLinks(items, "second", "blog")).toEqual([["/blog/first","first"],["/blog/third","third"]]);
    expect(relatedLinks(items, "first", "ad")).toEqual([["/ad/second","second"]]);
    expect(relatedLinks([items[0]], "first", "ad")).toEqual([]);
  });
  it("formats plain text safely and uses real internal anchors", () => {
    const html = renderHtml('<title>Site</title></head><div id="root"></div>', {
      path: "/blog/test", h1: "Guide", title: "Guide", description: "Tips",
      article: articleBlocks("1. Browse by district\nSee (https://www.ads-sl.com/district/colombo).\n<script>alert(1)</script> https://www.ads-sl.com.example.org/"),
      links: [["/ad/demo", "A <title>", "<img src=x>"]],
      related: [["/blog/guide", "Guide"]], relatedHeading: "More guides"
    });
    const doc = new DOMParser().parseFromString(html, "text/html");
    expect(doc.querySelector("h2")?.textContent).toBe("1. Browse by district");
    expect(doc.querySelector('a[href="https://www.ads-sl.com/district/colombo"]')).toBeTruthy();
    expect(doc.querySelector('a[href="/blog/guide"]')).toBeTruthy();
    expect(doc.querySelector('script, img, a[href*="example.org"]')).toBeNull();
  });
});
