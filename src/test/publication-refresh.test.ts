import { afterEach, expect, it, vi } from "vitest";
import { watchPublications } from "@/lib/watchPublications";

const probe = vi.hoisted(() => vi.fn());
vi.mock("@/lib/publicSupabase", () => ({
  publicSupabase: {
    from: (table: string) => {
      const filters: Record<string, unknown> = {};
      const query = {
        eq: (key: string, value: unknown) => { filters[key] = value; return query; },
        select: () => query, order: () => query, limit: () => query, not: () => query,
        then: (resolve: (result: unknown) => void) => resolve(probe(table, filters)),
      };
      return query;
    },
  },
}));

afterEach(() => { vi.useRealTimers(); vi.clearAllMocks(); });

it("checks the latest approved ID after the minute, refreshes on change and stops on cleanup", async () => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2030-01-01T00:00:55Z"));
  const reload = vi.fn(async () => {});
  probe.mockReturnValueOnce({data:[{id:"first"}]})
    .mockReturnValueOnce({data:[{id:"second"}]}).mockReturnValue({error:{message:"timeout"}});
  const stop = watchPublications(() => "first", reload, "Rooms", "Colombo");
  await vi.advanceTimersByTimeAsync(7400);
  expect(probe).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(100);
  expect(probe).toHaveBeenCalledWith("ads", {status:"approved",category:"Rooms",location:"Colombo"});
  expect(reload).not.toHaveBeenCalled();
  await vi.advanceTimersByTimeAsync(60000);
  expect(reload).toHaveBeenCalledTimes(1);
  await vi.advanceTimersByTimeAsync(60000);
  expect(reload).toHaveBeenCalledTimes(1);
  stop();
  await vi.advanceTimersByTimeAsync(60000);
  expect(probe).toHaveBeenCalledTimes(3);
});
