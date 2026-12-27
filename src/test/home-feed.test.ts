import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { loadBatch } from "@/lib/homeFeed";

const request = vi.fn();
const response = (rows: unknown) => ({ ok: true, json: async () => rows });
const pending = (_url: unknown, { signal }: RequestInit) => new Promise((_, reject) => {
  signal?.addEventListener("abort", () => reject(new Error("aborted")), { once: true });
});

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubEnv("VITE_SUPABASE_URL", "https://test.supabase.co");
  vi.stubEnv("VITE_SUPABASE_PUBLISHABLE_KEY", "public");
  vi.stubGlobal("fetch", request);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  request.mockReset();
});

describe("Homepage public listings", () => {
  it("uses only the public key and requests approved cards in stable order", async () => {
    request.mockResolvedValue(response([]));
    await expect(loadBatch("first", new AbortController().signal)).resolves.toEqual([]);
    expect(request).toHaveBeenCalledTimes(1);
    const [url, options] = request.mock.calls[0];
    expect(url.searchParams.get("status")).toBe("eq.approved");
    expect(url.searchParams.get("order")).toBe("approved_at.desc.nullslast,id.asc");
    expect(url.searchParams.get("limit")).toBe("15");
    expect(options.credentials).toBe("omit");
    expect(options.headers).toEqual({ apikey: "public" });
  });

  it("recovers immediately from direct failure without passing cookies to the backup", async () => {
    request.mockRejectedValueOnce(new Error("offline")).mockResolvedValueOnce(response([{ id: 2 }]));
    await expect(loadBatch("more", new AbortController().signal)).resolves.toEqual([{ id: 2 }]);
    expect(request.mock.calls[1][0]).toBe("/listing-feed?part=more");
    expect(request.mock.calls[1][1].credentials).toBe("omit");
  });

  it("starts a backup if the first request stalls and cancels the slower request", async () => {
    request.mockImplementationOnce(pending).mockResolvedValueOnce(response([{ id: 1 }]));
    const result = loadBatch("first", new AbortController().signal);
    await vi.advanceTimersByTimeAsync(4000);
    await expect(result).resolves.toEqual([{ id: 1 }]);
    expect(request.mock.calls[0][1].signal.aborted).toBe(true);
  });

  it("stops waiting if neither path responds", async () => {
    request.mockImplementation(pending);
    const result = expect(loadBatch("first", new AbortController().signal)).rejects.toThrow();
    await vi.advanceTimersByTimeAsync(15000);
    await result;
    expect(vi.getTimerCount()).toBe(0);
  });

  it("reports invalid responses as a failure instead of an empty list", async () => {
    request.mockResolvedValue(response({ error: "temporary" }));
    await expect(loadBatch("first", new AbortController().signal)).rejects.toThrow();
  });
});
