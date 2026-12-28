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
