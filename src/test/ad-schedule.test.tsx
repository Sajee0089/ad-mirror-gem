import { act, cleanup, fireEvent, render, renderHook, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { scheduleDisplay, scheduleInput, scheduleInstant } from "@/lib/adSchedule";
import { useScheduleRefresh } from "@/hooks/useScheduleRefresh";
import AdminAds from "@/pages/AdminAds";

const mocks = vi.hoisted(() => ({
  ads: [] as Record<string, unknown>[],
  write: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/components/MultiImageUpload", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getSession: async () => ({ data: { session: { user: { id: "admin" } } } }) },
    from: (table: string) => ({
      select: () => {
        if (table === "user_roles") return { eq: () => ({ eq: async () => ({data: [{role:"admin"}]}) }) };
        if (table === "blocked_users") return Promise.resolve({ data: [] });
        return { data: mocks.ads, order: async () => ({data: [...mocks.ads]}) };
      },
      update: (patch: Record<string, unknown>) => {
        const filters: Record<string, unknown> = {};
        const req = {
          eq: (key: string, value: unknown) => { filters[key] = value; return req; },
          select: () => req,
          maybeSingle: () => mocks.write(patch, filters),
        };
        return req;
      },
    }),
  },
}));

const pending = {
  id: "ad1", title: "Submitted listing", description: "Test", category: "Rooms",
  status: "pending", badge: "vip", cashback: false, user_id: "seller", scheduled_at: null,
  created_at: "2026-01-01T00:00:00Z", updated_at: "2026-01-01T00:00:00Z",
};
const input = () => screen.getByLabelText(/Schedule publish time/) as HTMLInputElement;
const chooseTime = (value: string) => fireEvent.change(input(), {target: {value}});
const click = async (name: string | RegExp) => {
  const button = await screen.findByRole("button", {name});
  await act(async () => { fireEvent.click(button); });
};
const show = () => render(<MemoryRouter><AdminAds /></MemoryRouter>);

beforeEach(() => {
  vi.clearAllMocks();
  mocks.ads = [pending];
  mocks.write.mockImplementation(async patch => {
    const updated = {...mocks.ads[0], ...patch, updated_at:"2026-01-02T00:00:00Z"};
    mocks.ads = [updated];
    return { data: updated, error: null };
  });
});

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("Sri Lanka scheduling", () => {
  it("lets an admin correct an incomplete number without changing the publication status", async () => {
    mocks.ads = [{ ...pending, status: "approved", contact_phone: "123", contact_whatsapp: null }];
    show();
    await click(/Approved \(1\)/);
    await click("Fix incomplete phone number");
    await click("Save numbers");
    expect(mocks.write).not.toHaveBeenCalled();
    fireEvent.change(screen.getByLabelText(/Phone Number for Calls/), {target: {value: "0110000001"}});
    fireEvent.change(screen.getByLabelText(/WhatsApp Number/), {target: {value: "0770000002"}});
    await click("Save numbers");
    expect(mocks.write).toHaveBeenCalledWith(
      {contact_phone: "0110000001", contact_whatsapp: "+94770000002"},
      {id: pending.id, status: "approved", contact_phone: "123", updated_at: pending.updated_at},
    );
    expect(screen.queryByRole("button", {name: "Fix incomplete phone number"})).toBeNull();
  });

  it("uses the same wall time across device zones, including midnight", () => {
    expect(scheduleInstant("2032-01-01T00:05")).toBe("2031-12-31T18:35:00.000Z");
    expect(scheduleInput("2031-12-31T18:35:00Z")).toBe("2032-01-01T00:05");
    expect(scheduleInput("2032-03-01T00:00:00+05:30")).toBe("2032-03-01T00:00");
    expect(scheduleInstant("2031-02-29T12:30")).toBeNull();
    expect(scheduleInstant("")).toBeNull();
  });

  it("saves, shows and reschedules the same item with its badge and guarantee", async () => {
    mocks.ads = [{ ...pending, contact_phone: "0110000001", contact_whatsapp: "+94770000002" }];
    show();
    await click("Approve");
    expect(screen.getByText(/Call 0110000001/).textContent).toContain("+94770000002");
    fireEvent.click(screen.getByLabelText("Money Back Guaranteed"));
    chooseTime("2099-02-10T17:00");
    await click("Schedule");
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(1));
    expect(mocks.write).toHaveBeenCalledWith(expect.objectContaining({
      status:"scheduled", scheduled_at:"2099-02-10T11:30:00.000Z", approved_at:null,
      badge:"vip", cashback:true,
    }), {id: "ad1",status:"pending",updated_at:pending.updated_at});
    await click(/Scheduled \(1\)/);
    expect(screen.getByText(/Publishes at/).textContent).toContain(scheduleDisplay("2099-02-10T11:30:00Z"));
    await click("Approve / Reschedule");
    expect(input().value).toBe("2099-02-10T17:00");
    expect((screen.getByLabelText("Money Back Guaranteed") as HTMLInputElement).checked).toBe(true);
    chooseTime("2099-02-11T07:12");
    await click("Schedule");
    await waitFor(() => expect(mocks.success).toHaveBeenCalledTimes(2));
    expect(mocks.write.mock.calls[1][0].scheduled_at).toBe("2099-02-11T01:42:00.000Z");
    expect(mocks.write.mock.calls[1][1].status).toBe("scheduled");
    await click("Approve / Reschedule");
    chooseTime("");
    await click("Approve Now");
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Ad approved"));
    expect(mocks.write.mock.calls[2][0]).toMatchObject({status:"approved",scheduled_at:null});
    expect(mocks.ads[0]).toMatchObject({contact_phone: "0110000001", contact_whatsapp: "+94770000002"});
    expect(screen.getByRole("button",{name:/Scheduled \(0\)/})).toBeTruthy();
  });

  it("does not claim success after a stale admin decision or a clock error", async () => {
    show();
    await click("Approve");
    chooseTime("2001-01-01T05:30");
    await click("Schedule");
    expect(mocks.write).not.toHaveBeenCalled();
    expect(mocks.error).toHaveBeenCalledWith("Schedule time must be in the future");
    chooseTime("2099-02-11T07:12");
    mocks.write.mockResolvedValueOnce({data:null,error:{message:"Schedule time must be in the future"}});
    await click("Schedule");
    expect(input().value).toBe("2099-02-11T07:12");
    mocks.write.mockResolvedValueOnce({data:null,error:null});
    await click("Schedule");
    await waitFor(() => expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("changed")));
    expect(mocks.success).not.toHaveBeenCalled();
  });

  it("refreshes the admin list around the due minute and cancels obsolete timers", async () => {
    vi.useFakeTimers();
    const refresh = vi.fn(async () => {});
    const rows = (offset: number) => [{status:"scheduled",scheduled_at:new Date(Date.now()+offset).toISOString()}];
    const { rerender } = renderHook(({ads}) => useScheduleRefresh(ads,refresh),{initialProps:{ads:rows(5000)}});
    rerender({ads:rows(12000)});
    await act(() => vi.advanceTimersByTimeAsync(8000));
    expect(refresh).not.toHaveBeenCalled();
    await act(() => vi.advanceTimersByTimeAsync(5600));
    expect(refresh).toHaveBeenCalledTimes(1);
    rerender({ads:[]});
    await act(() => vi.advanceTimersByTimeAsync(60000));
    expect(refresh).toHaveBeenCalledTimes(1);
  });
});
