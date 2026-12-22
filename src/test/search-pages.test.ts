import { describe, expect, it, vi, afterEach } from "vitest";
import { renderRoute } from "../../api/render";
import { buildSitemapXml, sitemapParts, serializeSitemap } from "../../api/sitemap";
import { API_CATEGORIES, API_DISTRICTS, MAIN_SITE_URL, districtToSlug } from "../../api/_seoShared";
import { readFileSync } from "node:fs";

const shell = readFileSync("index.html", "utf8");
const ad = {
  slug: "room-in-colombo", title: "Room near the station", category: "Rooms",
  location: "Colombo", status: "approved", contact_phone: "test-100",
  description: "A furnished room near the station with a separate entrance.",
  image_url: "https://example.com/room.jpg",
};
const article = { slug: "posting-guide", title: "How to post", excerpt: "Posting tips", content: "Select a district." };
const sample = { ads: [ad], blogs: [article] };
const read = (html: string) => new DOMParser().parseFromString(html, "text/html");
afterEach(() => { vi.unstubAllGlobals(); vi.unstubAllEnvs(); });

describe("public search pages", () => {
  it("uses one homepage title and only advertises public categories and locations", async () => {
    const ads = [
      { ...ad, category: "Spa", slug: "spa-1" },
      { ...ad, category: "Girls Personal", location: "Kandy", slug: "personal-1" },
      { ...ad, status: "scheduled", location: "Jaffna" },
    ];
    const home = read((await renderRoute("/", shell, { ads, blogs: [] })).html);
    expect(home.title).toBe("SL Ads | Free Classified Ads in Sri Lanka");
    const description = home.querySelector('meta[name="description"]')?.getAttribute("content");
    expect(description).toContain("personal ads and spa services");
    expect(description).toContain("Colombo and Kandy");
    expect(description).not.toMatch(/Jaffna|rooms for rent/i);
    expect(home.querySelector('a[href="/district/kandy"]')?.textContent).toBe("Ads in Kandy");
    expect(home.querySelector('a[href="/district/jaffna"]')).toBeNull();
    expect(home.querySelector('a[href="/colombo/spa-ads"]')).toBeNull();
    const empty = read((await renderRoute("/", shell, { ads: [], blogs: [] })).html);
    expect(empty.querySelector('meta[name="description"]')?.getAttribute("content"))
      .not.toMatch(/Kandy|spa services|personal ads/i);
  });

  it("only links local collections from home when distinct approved listings qualify", async () => {
    const ads = Array.from({ length: 3 }, (_, i) => ({ ...ad, slug: "room-" + i, title: "Room " + i }));
    const path = 'a[href="/colombo/rooms-ads"]';
    const homepage = async (rows: typeof ads) => read((await renderRoute("/", shell, { ads: rows, blogs: [] })).html);
    expect((await homepage(ads)).querySelector(path)?.textContent).toBe("Rooms for rent in Colombo");
    expect((await homepage([ads[0], ads[1], { ...ads[1], slug: "duplicate" }])).querySelector(path)).toBeNull();
    expect((await homepage([ads[0], ads[1], { ...ads[2], status: "pending" }])).querySelector(path)).toBeNull();
  });

  it("prioritizes only the first image on the requested page", async () => {
    const ads = Array.from({ length: 16 }, (_, i) => ({ ...ad, title: "Room " + i, slug: "room-" + i,
      image_url: "https://example.com/" + i + ".jpg?x=1&y=2" }));
    for (const path of ["/", "/district/colombo", "/rooms-ads", "/?page=2"]) {
      const doc = read((await renderRoute(path, shell, { ads, blogs: [] })).html);
      const preloads = doc.querySelectorAll('link[rel="preload"][as="image"]');
      expect(preloads).toHaveLength(1);
      expect(preloads[0].getAttribute("href")).toBe(ads[path.includes("?page") ? 15 : 0].image_url);
    }
    for (const image_url of ["//external.test/x", 'https://test.invalid/" onload="x', "data:text/html,test"]) {
      const doc = read((await renderRoute("/", shell, { ads: [{ ...ad, image_url }], blogs: [] })).html);
      expect(doc.querySelector('link[as="image"]')).toBeNull();
      expect(doc.querySelectorAll("[onload]")).toHaveLength(read(shell).querySelectorAll("[onload]").length);
    }
  });

  it("expands approved ads with an early image, local date and concise metadata", async () => {
    const item = { ...ad, approved_at: "2026-12-21T20:00:00Z",
      title: "Room in Colombo", description: "Contact 077 123 4567 for check-in hours." };
    const result = await renderRoute("/ad/" + ad.slug, shell, { ads: [item], blogs: [] });
    const doc = read(result.html);
    expect(doc.title).toBe("Room in Colombo | Ads SL");
    expect(doc.querySelector('meta[name=description]')?.getAttribute("content")).not.toContain("077");
    const image = doc.querySelector("main img");
    expect(image?.getAttribute("src")).toBe(item.image_url);
    expect(image?.getAttribute("fetchpriority")).toBe("high");
    expect(doc.querySelector("time")?.textContent).toBe("22 Dec 2026");
    expect(result.html).toContain('"datePublished":"2026-12-21T20:00:00.000Z"');
    expect(result.html).not.toContain('"Product"');
  });

  it("does not insert invalid image URLs, HTML attributes or unapproved listings", async () => {
    const row = { ...ad, image_url: 'javascript:alert(0)', title: 'test" onerror="test' };
    const path = "/ad/" + row.slug;
    const result = await renderRoute(path, shell, { ads: [row], blogs: [] });
    expect(read(result.html).querySelector("main img, [onerror]")).toBeNull();
    const unsafe = { ...row, image_url: 'https://example.com/main" onerror="test' };
    const doc = read((await renderRoute(path, shell, { ads: [unsafe], blogs: [] })).html);
    expect(doc.querySelector("[onerror]")).toBeNull();
    expect(doc.querySelector("time")).toBeNull();
    const hidden = await renderRoute(path, shell, { ads: [{ ...row, status: "pending" }], blogs: [] });
    expect(hidden.status).toBe(404);
    expect(read(hidden.html).querySelector("[data-ad-slug]")).toBeNull();
  });

  it("connects older ads without self-links, duplicates or changing feed order", async () => {
    const ads = Array.from({ length: 9 }, (_, n) => ({ ...ad, title: "Room " + n, slug: "room-" + n }));
    const counts = new Map<string, number>();
    const snapshot = { ads, blogs: [] };
    for (const item of ads) {
      const doc = read((await renderRoute("/ad/" + item.slug, shell, snapshot)).html);
      const links = Array.from(doc.querySelectorAll("[data-related] a"), x => x.getAttribute("href")!);
      expect(new Set(links).size).toBe(4);
      expect(links).not.toContain("/ad/" + item.slug);
      for (const url of links) counts.set(url, (counts.get(url) || 0) + 1);
    }
    expect(counts.size).toBe(ads.length);
    expect([...counts.values()].every(v => v === 4)).toBe(true);
    const home = read((await renderRoute("/", shell, snapshot)).html);
    expect(Array.from(home.querySelectorAll('a[href^="/ad/"]'), a => a.getAttribute("href")))
      .toEqual(ads.map(a => "/ad/" + a.slug));
  });

  it("resolves ad and blog details before district/category pairs", async () => {
    for (const [path, title] of [["/ad/room-in-colombo", ad.title], ["/blog/posting-guide", article.title]]) {
      const result = await renderRoute(path, shell, sample);
      const doc = read(result.html);
      expect(result.status).toBe(200);
      expect(doc.querySelector("h1")?.textContent).toBe(title);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(MAIN_SITE_URL + path);
      expect(result.html).not.toContain('"Product"');
      expect(result.html).not.toContain("Contact seller");
    }
  });

  it("has one canonical and matching social metadata on each public path", async () => {
    const ads = API_DISTRICTS.map((location, i) => ({ ...ad, location, slug: "room-" + i }));
    const paths = ["/", "/about", "/blog", "/contact", "/privacy", "/terms", "/safety-tips", "/posting-rules",
      ...API_CATEGORIES.map((c) => "/" + c.slug), ...API_DISTRICTS.map((d) => "/district/" + districtToSlug(d))];
    const titles = new Set<string>();
    for (const path of paths) {
      const result = await renderRoute(path, shell, { ...sample, ads });
      const doc = read(result.html);
      expect(result.status, path).toBe(200);
      expect(doc.querySelectorAll("h1")).toHaveLength(1);
      expect(doc.querySelectorAll("title")).toHaveLength(1);
      expect(doc.querySelectorAll("[hreflang]")).toHaveLength(0);
      expect(doc.querySelectorAll('link[rel="canonical"]')).toHaveLength(1);
      expect(doc.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(MAIN_SITE_URL + path);
      for (const key of ["description", "robots", "twitter:title", "twitter:description", "twitter:image"]) {
        expect(doc.querySelectorAll('meta[name="' + key + '"]')).toHaveLength(1);
      }
      for (const key of ["title", "url", "type", "description", "image", "site_name"]) {
        expect(doc.querySelectorAll('meta[property="og:' + key + '"]')).toHaveLength(1);
      }
      expect(doc.querySelector('meta[property="og:title"]')?.getAttribute("content")).toBe(doc.title);
      expect(doc.querySelector('meta[property="og:url"]')?.getAttribute("content")).toBe(MAIN_SITE_URL + path);
      titles.add(doc.title);
    }
    expect(titles.size).toBe(paths.length);
  });

  it("links to real listings and locations, excluding empty combinations", async () => {
    const doc = read((await renderRoute("/", shell, sample)).html);
    expect(doc.querySelector('a[href="/ad/room-in-colombo"]')).toBeTruthy();
    expect(doc.querySelector('a[href="/district/colombo"]')).toBeTruthy();
    expect(doc.querySelector('a[href="/district/kandy"]')).toBeFalsy();
    expect(doc.querySelector('a[href="/privacy"]')).toBeTruthy();
    expect(doc.querySelector('a[href="/terms"]')).toBeTruthy();
    for (const path of ["/district/kandy", "/spa-ads", "/colombo/rooms-ads"]) {
      expect((await renderRoute(path, shell, sample)).noIndex).toBe(true);
    }
  });

  it("serves a useful 404 for empty location filters and restores them after approval", async () => {
    const local = { ...ad, location: "Polonnaruwa", slug: "local-room" };
    const waiting = { ...sample, ads: [ad, { ...local, status: "pending" }] };
    for (const path of ["/district/polonnaruwa", "/polonnaruwa/rooms-ads", "/mannar/boys-personal-ads",
      "/kilinochchi/toys-accessories-ads", "/mannar/girls-personal-ads", "/mullaitivu/toys-accessories-ads"]) {
      const result = await renderRoute(path, shell, waiting);
      expect(result, path).toMatchObject({ status: 404, noIndex: true });
      expect(result.html).toContain("No current listings");
      expect(result.html).not.toContain("/ad/local-room");
      expect(read(result.html).querySelector('a[href="/"]')).toBeTruthy();
    }
    const approved = { ...sample, ads: [local, ad] };
    expect(await renderRoute("/district/polonnaruwa", shell, approved)).toMatchObject({ status: 200, noIndex: false });
    expect(await renderRoute("/polonnaruwa/rooms-ads", shell, approved)).toMatchObject({ status: 200, noIndex: true });
    expect(await renderRoute("/", shell, { ads: [], blogs: [] })).toMatchObject({ status: 200, noIndex: false });
    expect(await renderRoute("/spa-ads", shell, sample)).toMatchObject({ status: 200, noIndex: true });
  });

  it("does not turn missing routes, unknown places or broken pagination into a 200", async () => {
    for (const path of ["/ad/missing", "/missing/spa-ads", "/blog/missing", "/district/online",
      "/ad/%E0%A4%A", "/blog/a%2Fb", "/rooms-ads?page=0", "/?page=2", "/?page=1&page=2"]) {
      expect(await renderRoute(path, shell, sample)).toMatchObject({status: 404, noIndex: true});
    }
  });

  it("distinguishes a removed ad from an outage", async () => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "test");
    vi.stubGlobal("fetch", vi.fn(async (url: string) => ({
      ok: true, json: async () => url.includes("select=status&") ? [{ status: "expired" }] : [],
    })));
    expect((await renderRoute("/ad/expired", shell)).status).toBe(410);
    vi.stubGlobal("fetch", vi.fn(async () => ({ok: false, status: 503})));
    await expect(renderRoute("/ad/room-in-colombo", shell)).rejects.toThrow("unavailable");
    await expect(renderRoute("/district/colombo", shell)).rejects.toThrow("unavailable");
    expect((await buildSitemapXml("index")).status).toBe(503);
    expect((await renderRoute("/contact", shell)).status).toBe(200);
  });

  it("keeps page 2 self-canonical with a clean link back to page 1", async () => {
    const ads = Array.from({length: 17}, (_, n) => ({ ...ad, slug: "item-" + n, title: "Room " + n }));
    for (const path of ["/", "/rooms-ads", "/district/colombo", "/colombo/rooms-ads"]) {
      const result = await renderRoute(path + "?page=2", shell, { ads, blogs: [] });
      const doc = read(result.html);
      expect(result.noIndex).toBe(false);
      expect(doc.querySelector('[rel="prev"]')?.getAttribute("href")).toBe(path);
      expect(doc.querySelector('[rel="canonical"]')?.getAttribute("href")).toBe(MAIN_SITE_URL + path + "?page=2");
      expect(doc.querySelector('a[href="/ad/item-15"]')).toBeTruthy();
      expect(doc.querySelector('a[href="/ad/item-0"]')).toBeFalsy();
    }
  });

  it("escapes plain text consistently and never renders non-public ads", async () => {
    const title = 'A $& title <tag> "with quotes"';
    const ads = [{ ...ad, title }, { ...ad, title: "Pending test", slug: "pending", status: "pending" }];
    const doc = read((await renderRoute("/ad/room-in-colombo", shell, { ads, blogs: [] })).html);
    expect(doc.querySelector("h1")?.textContent).toBe(title);
    expect(doc.querySelector("tag")).toBeNull();
    expect(doc.body.textContent).not.toContain("Pending test");
    for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
      expect(() => JSON.parse(s.textContent || "")).not.toThrow();
    }
  });

  it("includes only canonical ad links, useful combinations and populated sitemap sections", async () => {
    const ads = [ad, { ...ad, slug: "duplicate" }, { ...ad, title: "Small", slug: "short", description: "short" }];
    const parts = sitemapParts(ads, [article]);
    const map = serializeSitemap("index", parts).xml;
    expect(map).not.toContain("/adult.xml");
    expect(map).toContain("/blog.xml");
    const xml = serializeSitemap("ads-1", parts).xml;
    expect(xml).toContain("/ad/room-in-colombo");
    expect(xml).not.toContain("/ad/duplicate");
    expect(xml).not.toContain("/ad/short");
    expect(serializeSitemap("categories", parts).xml).not.toContain("colombo/rooms-ads");
    for (const urls of parts.values()) {
      for (const tag of urls) {
        const url = tag.match(/<loc>([^<]+)<\/loc>/)?.[1];
        expect(url).toBeTruthy();
        const result = await renderRoute(new URL(url!).pathname, shell, { ads, blogs: [article] });
        expect(result, url).toMatchObject({status: 200, noIndex: false});
      }
    }
  });
});
