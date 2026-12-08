import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import handler, { buildSitemapXml } from "../../api/sitemap";

const existingAd = {
  slug: "existing-spa-ad",
  category: "Spa",
  location: "Colombo",
  description: "An existing approved spa advertisement with enough detail to be indexable.",
  image_url: "https://example.com/existing.jpg",
  updated_at: "2026-12-01T10:00:00.000Z",
  approved_at: "2026-12-01T10:00:00.000Z",
};

const newlyApprovedAd = {
  slug: "newly-approved-spa-ad",
  category: "Spa",
  location: "Kandy",
  description: "A newly approved spa advertisement with enough detail to be indexable.",
  image_url: "https://example.com/new.jpg",
  updated_at: "2026-12-08T09:00:00.000Z",
  approved_at: "2026-12-08T09:00:00.000Z",
};

function mockSitemapData(getAds: () => unknown[]) {
  return vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    const rows = url.startsWith("https://example.supabase.co/rest/v1/ads?")
      ? getAds()
      : [];
    return {
      ok: true,
      json: async () => rows,
    } as Response;
  });
}

describe("dynamic sitemap", () => {
  beforeEach(() => {
    vi.stubEnv("SUPABASE_URL", "https://example.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "test-anon-key");
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("includes an ad approved after the previous sitemap request without rebuilding", async () => {
    let ads = [existingAd];
    const fetchMock = mockSitemapData(() => ads);
    vi.stubGlobal("fetch", fetchMock);

    const beforeApproval = await buildSitemapXml("ads-1");
    expect(beforeApproval.xml).toContain("https://www.ads-sl.com/ad/existing-spa-ad");
    expect(beforeApproval.xml).not.toContain("newly-approved-spa-ad");

    ads = [newlyApprovedAd, existingAd];
    const afterApproval = await buildSitemapXml("ads-1");

    expect(afterApproval.status).toBe(200);
    expect(afterApproval.xml).toContain("https://www.ads-sl.com/ad/newly-approved-spa-ad");
    expect(afterApproval.xml).toContain("<lastmod>2026-12-08</lastmod>");
    expect(fetchMock.mock.calls.some(([input]) =>
      String(input).includes("status=eq.approved"),
    )).toBe(true);
  });

  it("disables browser and CDN caching so approval changes are not delayed", async () => {
    vi.stubGlobal("fetch", mockSitemapData(() => [newlyApprovedAd]));
    const headers = new Map<string, string>();
    const res = {
      statusCode: 0,
      setHeader: vi.fn((name: string, value: string) => headers.set(name, value)),
      end: vi.fn(),
    };

    await handler({ query: { type: "ads-1" } }, res);

    expect(res.statusCode).toBe(200);
    expect(headers.get("Cache-Control")).toBe("no-store, max-age=0");
    expect(headers.get("CDN-Cache-Control")).toBe("no-store");
    expect(headers.get("Vercel-CDN-Cache-Control")).toBe("no-store");
    expect(res.end).toHaveBeenCalledWith(expect.stringContaining("newly-approved-spa-ad"));
  });
});
