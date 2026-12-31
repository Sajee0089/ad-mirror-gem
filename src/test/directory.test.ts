import { describe, expect, it, vi } from "vitest";
import { articleSchema, collectionSchema, directoryInfo, newBlogSlug } from "@/lib/searchContent";
import { listingMetadata } from "@/lib/listing";
import { validRequest, publicListings } from "@/lib/publicListings";
import { homeSearch, aboutPage, contactPage } from "@/lib/homeSearch";

const ad = { title: "Sample room", description: "Details", location: "Colombo", city: "Nugegoda", category: "Rooms", slug: "sample" };
const root = "https://www.ads-sl.com";

describe("Public discovery", () => {
  it("shows district links only for real inventory and keeps city names in text", () => {
    const info = directoryInfo("Rooms", undefined, [ad, ad]);
    expect(info.related).toEqual([["/colombo/rooms-ads", "Rooms in Colombo"]]);
    const area = directoryInfo(undefined, "Colombo", [ad]);
    expect(area.related).toEqual(info.related);
    expect(area.intro).toContain("Nugegoda");
    expect(area.path).toBe("/district/colombo");
    expect(directoryInfo("Rooms", undefined, [{ ...ad, location: "Online" }]).related).toEqual([]);
  });

  it("does not invent an item list on empty pages", () => {
    const info = directoryInfo("Rooms", "Colombo", []);
    expect(collectionSchema(info.path, info, [], "ad")).toBeNull();
    const schema = collectionSchema(info.path, info, [ad], "ad", info.trail);
    expect(schema.mainEntity.itemListElement[0].url).toBe(root + "/ad/sample");
    expect(schema.breadcrumb.itemListElement.map(row => row.item)).toEqual([root + "/", root + "/district/colombo", root + "/colombo/rooms-ads"]);
  });

  it("uses the actual page hierarchy without a fictional online district", () => {
    const trail = (location: string) => listingMetadata({ ...ad, location }, root + "/ad/sample").page.breadcrumb.itemListElement;
    expect(trail("Colombo").map(row => row.position)).toEqual([1, 2, 3, 4]);
    expect(trail("Online").map(row => row.item)).toEqual([root + "/", root + "/rooms-ads", root + "/ad/sample"]);
  });

  it("keeps the publisher consistent and excludes imported slug bylines", () => {
    const post = { slug: "example", title: "Example", author: "how-to-add-a-listing", content: "Body" };
    const schema = articleSchema(post);
    expect(schema).not.toHaveProperty("author");
    expect(articleSchema({ ...post, author: "Ads SL Team" }).author["@type"]).toBe("Organization");
    expect(schema.url).toBe(root + "/blog/example");
    expect(schema.publisher["@id"]).toBe(homeSearch.schema.publisher["@id"]);
    expect(aboutPage.schema.mainEntity).toEqual(contactPage.schema.about);
    expect(newBlogSlug("A new guide!", "abc")).toBe("a-new-guide-abc");
    expect(newBlogSlug("සිංහල", "abc")).toBe("guide-abc");
  });

  it("refuses unknown areas, multiple values and unsupported public reads", () => {
    expect(validRequest("directory", { district: "Colombo", category: "Rooms" })).toBe(true);
    for (const filters of [{}, { category: "constructor" }, { district: "Nonsense" }, { category: ["Rooms"] }])
      expect(validRequest("directory", filters)).toBe(false);
    expect(validRequest("admin")).toBe(false);
    expect(validRequest("ad", { slug: "demo,or=status.eq.pending" })).toBe(false);
    expect(validRequest("blog", { slug: ["two", "slugs"] })).toBe(false);
  });

  it("uses a fixed public projection and approved status even with extra parameters", async () => {
    const mock = vi.fn().mockResolvedValue({ ok: true, json: async () => [] });
    vi.stubGlobal("fetch", mock);
    try {
      const signal = new AbortController().signal;
      const db = "https://test.supabase.co";
      await publicListings(db, "anon", "directory", signal, { category: "Rooms", district: "Colombo", status: "eq.pending", select: "*" });
      await publicListings(db, "anon", "ad", signal, { slug: "test-42" });
      await publicListings(db, "anon", "blog", signal, { slug: "test-post" });
      const [directory, detail, post] = mock.mock.calls.map(([url]) => url);
      expect(directory.searchParams.get("location")).toBe("eq.Colombo");
      expect(directory.searchParams.get("category")).toBe("eq.Rooms");
      expect(detail.searchParams.get("slug")).toBe("eq.test-42");
      expect(detail.searchParams.get("limit")).toBe("1");
      for (const url of [directory, detail]) expect(url.searchParams.get("status")).toBe("eq.approved");
      expect(post.pathname).toBe("/rest/v1/blog_posts");
      for (const [url, options] of mock.mock.calls) {
        expect(url.searchParams.get("select")).not.toMatch(/\*|user_id|scheduled_at/);
        expect(options.credentials).toBe("omit");
        expect(options.headers).toEqual({ apikey: "anon" });
      }
    } finally {
      vi.unstubAllGlobals();
    }
  });
});

it("summarizes only town listings and links to district categories with more choices", () => {
  const area = { location: "Colombo", city: "Nugegoda", category: "Spa" };
  const info = directoryInfo(undefined, "Colombo", [
    { ...area, slug: "one", approved_at: "2026-12-25T20:30:00Z" },
    { ...area, slug: "two", approved_at: "2026-12-23T14:00:00Z" },
    { ...area, slug: "three", category: "Rooms" },
    { ...area, slug: "four", city: "Dehiwala", approved_at: "2026-12-28T14:00:00Z" },
  ], "Nugegoda");
  expect(info.intro).toContain("3 listings in Nugegoda");
  expect(info.intro).toContain("December 26, 2026");
  expect(info.intro).toContain("Spa ads (2)");
  expect(info.intro).toContain("Rooms (1)");
  expect(info.related.map(([url]) => url)).toContain("/colombo/spa-ads");
  expect(info.related.map(([url]) => url)).not.toContain("/colombo/rooms-ads");
  expect(info.noIndex).toBe(false);
});

it("uses the current category destination without changing the published listing URLs", () => {
  const spa = directoryInfo("Spa", undefined, [{ slug: "item", location: "Colombo", category: "Spa" }]);
  expect(spa.path).toBe("/spa-ads");
  expect(spa.title).toContain("Spa Ads in Sri Lanka by District");
  expect(spa.related).toEqual([["/colombo/spa-ads", "Spa ads in Colombo"]]);
  const district = directoryInfo(undefined, "Colombo", [{ slug: "entry", category: "Boys Personal" }]);
  expect(district.related).toEqual([["/colombo/boys-personal-ads", "Boys personal ads in Colombo"]]);
});
