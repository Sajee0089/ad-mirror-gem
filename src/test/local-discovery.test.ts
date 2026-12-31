import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cityFromSlug, cityLinks, homeDirectory } from "../lib/localPages";
import { generateSitemap } from "../../scripts/generate-sitemap.mjs";
import { initialCards } from "../lib/homeFeed";
import handler from "../../api/seo.js";

vi.mock("node:fs", () => {
  const readFileSync = () => '<html><head><title>Original</title><meta name="robots" content="index, follow, max-image-preview:large"></head><body><div id="root"></div></body></html>';
  return { readFileSync, default: { readFileSync } };
});

const ad = (id: number, city = "Nugegoda") => ({
  id: String(id), status: "approved", slug: "listing-" + id, title: "Listing " + id,
  description: "Example", category: "Rooms", city, location: "Colombo", price_lkr: 1250.5,
  contact_phone: "not in preview", user_id: "not in preview",
});
const ads = [ad(1), ad(2), ad(3), ad(4, "Kottawa")];
const cityPath = "/district/colombo/nugegoda";
const request = vi.fn();
const result = (rows: unknown) => ({ ok: true, json: async () => rows });
async function visit(route: string) {
  const headers: Record<string, string> = {};
  let code = 0;
  let body = "";
  const res = {
    status(value: number) { code = value; return this; },
    setHeader(key: string, value: string) { headers[key] = value; },
    end(value: string) { body = value; },
  };
  await handler({ method: "GET", query: { route, status: "pending", select: "*" } }, res);
  return { code, headers, body, doc: new DOMParser().parseFromString(body, "text/html") };
}

beforeEach(() => {
  // jsdom lacks the server runtime's AbortSignal.timeout.
  vi.stubGlobal("AbortSignal", { timeout: () => new AbortController().signal });
  vi.stubEnv("VITE_SUPABASE_URL", "https://example.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "public");
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  request.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("city pages", () => {
  it("promotes only distinct, substantial subsets from approved local listings", () => {
    expect(cityLinks(ads)).toEqual([[cityPath, "Nugegoda ads"]]);
    expect(cityLinks(ads.slice(0, 3))).toEqual([]);
    expect(cityLinks([ads[0], ads[0], ads[1], ads[3], { ...ads[2], status: "pending" }])).toEqual([]);
    expect(cityLinks(ads.map(a => ({ ...a, city: "Unknown" })))).toEqual([]);
    expect(cityFromSlug("Gampaha", "ja-ela")).toBe("Ja-Ela");
    expect(cityFromSlug("Colombo", "colombo")).toBeUndefined();
    expect(homeDirectory(ads).flatMap(group => group.links).map(link => link[0]))
      .toEqual(["/district/colombo", cityPath, "/rooms-ads"]);
    const xml = generateSitemap(ads, []);
    expect(xml).toContain(cityPath);
    expect(xml).not.toContain("kottawa");
    expect(generateSitemap(ads.slice(0, 3), [])).not.toContain(cityPath);
  });

  it("links from the district and renders only matches with matching canonical, schema and breadcrumbs", async () => {
    request.mockResolvedValue(result(ads));
    const district = await visit("district/colombo");
    expect(district.doc.querySelector('a[href="' + cityPath + '"]')).not.toBeNull();
    const { doc, headers, code } = await visit(cityPath.slice(1));
    expect(code).toBe(200);
    expect(headers["X-Robots-Tag"]).toBeUndefined();
    expect(doc.title).toBe("SL Ads in Nugegoda | Colombo | Ads SL");
    expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe("https://www.ads-sl.com" + cityPath);
    expect(doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(3);
    expect(doc.querySelector('a[href="/ad/listing-4"]')).toBeNull();
    const schema = JSON.parse(doc.scripts[0].textContent!);
    expect(schema.mainEntity.numberOfItems).toBe(3);
    expect(schema.breadcrumb.itemListElement[1].item).toBe("https://www.ads-sl.com/district/colombo");
    expect(request.mock.calls[1][0].searchParams.get("location")).toBe("eq.Colombo");
  });

  it("noindexes sparse results and rejects invalid routes before querying", async () => {
    for (const route of ["district/colombo/ja-ela", "district/colombo/nugegoda/a", "ad/sample/more", "district/colombo/bad.city"]) {
      expect((await visit(route)).code).toBe(404);
    }
    expect(request).not.toHaveBeenCalled();
    request.mockResolvedValue(result(ads));
    const sparse = await visit("district/colombo/kottawa");
    expect(sparse.headers["X-Robots-Tag"]).toContain("noindex");
    expect(sparse.doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
  });
});

describe("initial homepage", () => {
  it("uses bounded, anonymous reads and makes safe, matching links and previews", async () => {
    const input = [{ ...ad(1), title: '</script><script>alert(1)</script> $&' },
      { ...ad(2), status: "pending" }, { ...ad(3), slug: "../invalid" }, ad(4)];
    request.mockResolvedValueOnce(result(input)).mockResolvedValueOnce(result(ads));
    const { doc, body, headers, code } = await visit("home");
    expect(code).toBe(200);
    expect(headers["Vercel-CDN-Cache-Control"]).toBe("max-age=30");
    expect(request.mock.calls[0][0].searchParams.get("limit")).toBe("15");
    for (const [url, options] of request.mock.calls) {
      expect(url.searchParams.get("status")).toBe("eq.approved");
      expect(url.searchParams.get("order")).toBe("approved_at.desc.nullslast,id.asc");
      expect(url.searchParams.get("select")).not.toMatch(/contact_phone|user_id|\*/);
      expect(options.headers).toEqual({ apikey: "public" });
    }
    expect(body).not.toMatch(/not in preview|listing-2|invalid/);
    expect(doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(2);
    expect(doc.querySelector('a[href="/ad/listing-1"]')?.textContent).toBe(input[0].title);
    expect(doc.querySelectorAll("script")).toHaveLength(2);
    expect(initialCards(doc)?.map(ad => ad.slug)).toEqual(["listing-1", "listing-4"]);
    expect(initialCards(doc)?.[0].title).toBe(input[0].title);
    expect(doc.querySelector("main")?.textContent).toContain("LKR 1,250.50");
    expect(doc.querySelector('a[href="' + cityPath + '"]')).not.toBeNull();
  });

  it("keeps a usable, uncached homepage when the server read fails", async () => {
    request.mockRejectedValue(new Error("offline"));
    const { doc, headers, code } = await visit("home");
    expect(code).toBe(200);
    expect(headers["Cache-Control"]).toBe("no-store");
    expect(doc.querySelectorAll("h1")).toHaveLength(1);
    expect(doc.querySelector('a[href="/district/colombo"]')).not.toBeNull();
    expect(initialCards(doc)).toBeNull();
  });

  it("retains cards if the directory read fails and ignores broken preview data", async () => {
    request.mockResolvedValueOnce(result(ads)).mockRejectedValueOnce(new Error("offline"));
    const { doc } = await visit("home");
    expect(initialCards(doc)).toHaveLength(4);
    doc.querySelector("#initial-ads")!.textContent = "[null]";
    expect(initialCards(doc)).toBeNull();
    doc.querySelector("#initial-ads")!.textContent = "[";
    expect(initialCards(doc)).toBeNull();
  });
});

describe("public responses and crawl status", () => {
  const post = {
    title: "Sample guide", slug: "guide", content: "Article body", author: "Ads SL Team",
    created_at: "2026-12-25T21:48:47.288016+00:00", updated_at: "2026-12-27T10:12:00Z",
  };
  it("keeps the timestamp, article metadata and visible Sri Lanka date in sync", async () => {
    request.mockResolvedValueOnce(result([post])).mockRejectedValueOnce(new Error("related links unavailable"));
    const { code, doc, headers } = await visit("blog/guide");
    expect(code).toBe(200);
    const schema = JSON.parse(doc.scripts[0].textContent!);
    expect(schema["@type"]).toBe("BlogPosting");
    expect(schema.datePublished).toBe("2026-12-25T21:48:47.288Z");
    const dates = doc.querySelectorAll("article time");
    expect(dates[0].getAttribute("datetime")).toBe(schema.datePublished);
    expect(dates[0].textContent).toBe("December 26, 2026");
    expect(dates[1].getAttribute("datetime")).toBe(schema.dateModified);
    expect(doc.querySelector('meta[property="article:published_time"]')?.getAttribute("content")).toBe(schema.datePublished);
    expect(doc.querySelector('article h1')?.textContent).toBe(post.title);
    expect(headers["Vercel-CDN-Cache-Control"]).toBe("max-age=60");
  });

  it("keeps the blog directory a collection and never guesses a date", async () => {
    request.mockResolvedValue(result([post, { ...post, slug: "old", created_at: "bad date" }]));
    const { doc, headers } = await visit("blogs");
    expect(doc.querySelectorAll("time")).toHaveLength(1);
    expect(doc.querySelector('article,meta[property="article:published_time"]')).toBeNull();
    expect(JSON.parse(doc.scripts[0].textContent!)["@type"]).toBe("CollectionPage");
    expect(headers["Vercel-CDN-Cache-Control"]).toBe("max-age=60");
  });

  it("serves missing ads as real, navigable, uncached 404s and keeps empty categories available", async () => {
    request.mockResolvedValue(result([]));
    const missing = await visit("ad/expired");
    expect(missing.code).toBe(404);
    expect(missing.doc.title).toContain("Page not found");
    expect(missing.doc.querySelector("a[href='/']")).toBeTruthy();
    expect(missing.doc.querySelector('link[rel="canonical"]')).toBeNull();
    const empty = await visit("kandy/rooms-ads");
    expect(empty.code).toBe(200);
    for (const page of [empty, missing]) {
      expect(page.headers["Cache-Control"]).toBe("no-store");
      expect(page.headers["Vercel-CDN-Cache-Control"]).toBeUndefined();
      expect(page.headers["X-Robots-Tag"]).toContain("noindex");
      expect(page.doc.querySelector('meta[name="robots"]')?.getAttribute("content")).toContain("noindex");
    }
  });

  it("caches populated public directories briefly and never stores individual ads or failures", async () => {
    request.mockResolvedValue(result(ads));
    const listings = await visit("district/colombo");
    expect(listings.headers["Vercel-CDN-Cache-Control"]).toBe("max-age=30");
    expect(listings.headers["Cache-Control"]).toContain("max-age=0");
    const single = await visit("ad/listing-1");
    expect(single.code).toBe(200);
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    request.mockRejectedValue(new Error("timeout"));
    const unavailable = await visit("district/colombo");
    log.mockRestore();
    expect(unavailable.code).toBe(503);
    expect(unavailable.headers["Retry-After"]).toBe("60");
    for (const page of [single, unavailable]) {
      expect(page.headers["Cache-Control"]).toBe("no-store");
      expect(page.headers["Vercel-CDN-Cache-Control"]).toBeUndefined();
    }
  });
});

describe("public discovery across page types", () => {
  const listings = Array.from({length: 64}, (_, i) => ad(i + 1, i % 2 ? "Kottawa" : "Nugegoda"));
  const domain = "https://www.ads-sl.com";

  it("exposes 30 links without doubling the initial cards and paginates in order", async () => {
    request.mockImplementation(async (url: URL) => result(listings.slice(0, Number(url.searchParams.get("limit")))));
    const first = await visit("home");
    expect(initialCards(first.doc)).toHaveLength(15);
    expect(first.doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(30);
    expect(first.doc.querySelector('a[href="/page/2"]')).toBeTruthy();
    const second = await visit("page/2");
    expect(second.code).toBe(200);
    expect(second.doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(domain + "/page/2");
    expect(second.doc.querySelector('a[href^="/ad/"]')?.textContent).toBe("Listing 31");
    expect(second.doc.querySelector('a[href="/page/3"]')).toBeTruthy();
    expect(JSON.parse(second.doc.scripts[0].textContent!).mainEntity.numberOfItems).toBe(30);
    expect((await visit("page/3")).doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(4);
    for (const path of ["page/4", "page/-1", "page/02", "page/0", "page/2/a", "page/fake"])
      expect((await visit(path)).code).toBe(404);
  });

  it("publishes reciprocal language links only on corresponding pages", async () => {
    request.mockResolvedValue(result([...ads, { ...ad(5), status: "pending" }]));
    for (const route of ["home", "si", "ta"]) {
      const { code, doc, body } = await visit(route);
      expect(code).toBe(200);
      const path = route === "home" ? "/" : "/" + route;
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(domain + path);
      expect(doc.querySelectorAll('link[rel="alternate"]')).toHaveLength(3);
      expect(doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(4);
      expect(body).not.toMatch(/not in preview|listing-5/);
      if (route === "home") continue;
      expect(doc.body.textContent).toContain(route === "si" ? "කොළඹ" : "கொழும்பு");
      expect(JSON.parse(doc.scripts[0].textContent!).inLanguage).toBe(route);
      expect(generateSitemap(ads, [])).toContain(domain + path + "</loc>");
    }
    expect((await visit("district/colombo")).doc.querySelector('link[rel="alternate"]')).toBeNull();
  });

  it("makes linked ads, reporting, location, and publication dates available before JS", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://example-related.supabase.co");
    const date = "2026-12-10T04:51:28.000Z";
    request.mockResolvedValueOnce(result([{ ...ads[0], approved_at: date }])).mockResolvedValueOnce(result(ads));
    const {doc, body} = await visit("ad/listing-1");
    expect(doc.querySelector('time')?.dateTime).toBe(date);
    expect(JSON.parse(doc.scripts[0].textContent!).datePublished).toBe(date);
    expect(doc.querySelector('a[href="' + cityPath + '"]')).toBeTruthy();
    expect(doc.querySelectorAll('a[href^="/ad/"]')).toHaveLength(3);
    expect(doc.querySelector('a[href="/ad/listing-1"]')).toBeNull();
    expect(doc.querySelector('[data-nosnippet] details a[href^="mailto:"]')).toBeTruthy();
    expect(doc.querySelectorAll('#ad-safety[data-nosnippet] [lang="si"]')).toHaveLength(2);
    expect(doc.querySelector('#ad-safety + nav a[href="/rooms-ads"]')?.textContent).toBe("More Rooms");
    expect(doc.querySelector('#ad-safety + nav a[href="/"]')?.textContent).toBe("All Ads");
    expect(doc.querySelectorAll("footer")).toHaveLength(1);
    expect(doc.querySelector("main + footer [data-nosnippet]")?.textContent).toContain("About Ads SL");
    expect(doc.querySelector('footer a[href="mailto:support@ads-sl.com"]')).toBeTruthy();
    expect(doc.querySelector('footer a[href="https://wa.me/94789663179"]')).toBeTruthy();
    for (const link of doc.querySelectorAll('footer a[href^="#"]')) {
      expect(doc.querySelector(link.getAttribute("href")!)).toBeTruthy();
    }
    expect(doc.querySelector("h1")?.closest("[data-nosnippet]")).toBeNull();
    expect(JSON.parse(doc.getElementById("ad-discovery")!.textContent!).matches).toHaveLength(3);
    expect(body).not.toContain("not in preview");
  });

  it("keeps the primary ad and safety notice available if the related service fails", async () => {
    vi.stubEnv("VITE_SUPABASE_URL", "https://no-related.supabase.co");
    request.mockResolvedValueOnce(result(ads)).mockRejectedValueOnce(new Error("offline"));
    const { code, doc } = await visit("ad/listing-1");
    expect(code).toBe(200);
    expect(doc.querySelector("h1")?.textContent).toBe("Listing 1");
    expect(doc.querySelector("#ad-safety summary")?.textContent).toBe("Report this ad");
    expect(doc.querySelector('.ad-browse-options a[href="/district/colombo"]')).toBeTruthy();
    expect(doc.querySelector('.ad-browse-options a[href="' + cityPath + '"]')).toBeNull();
    expect(doc.querySelector("#ad-discovery")).toBeNull();
  });
});
