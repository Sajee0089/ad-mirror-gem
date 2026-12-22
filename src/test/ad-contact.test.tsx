import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, describe, expect, it, vi } from "vitest";
import AdContact from "@/components/AdContact";
import PostAd from "@/pages/PostAd";
import MyAds from "@/pages/MyAds";
import { contactForSubmit, internationalPhone } from "@/lib/adContact";

const mocks = vi.hoisted(() => ({
  upload: vi.fn(async () => ({ error: null })),
  insert: vi.fn(async (_row: Record<string, unknown>) => ({ error: null })),
  update: vi.fn(),
  error: vi.fn(),
}));
vi.mock("sonner", () => ({ toast: { error: mocks.error, success: vi.fn() } }));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: {
      getSession: async () => ({ data: { session: { user: { id: "seller" } } } }),
      onAuthStateChange: () => ({ data: { subscription: { unsubscribe: vi.fn() } } }),
    },
    storage: { from: () => ({ upload: mocks.upload, getPublicUrl: () => ({ data: { publicUrl: "/test.jpg" } }) }) },
    from: () => ({
      insert: mocks.insert,
      select: () => ({ eq: () => ({ order: async () => ({ data: [{
        id: "ad1", status: "rejected", title: "Listing", description: "Details", category: "Rooms",
        contact_phone: "011 000 0001", contact_whatsapp: "+94770000002",
      }] }) }) }),
      update: (patch: Record<string, unknown>) => {
        const request = {
          eq: () => request, select: () => request,
          maybeSingle: () => mocks.update(patch),
        };
        return request;
      },
    }),
  },
}));

afterEach(() => { cleanup(); vi.clearAllMocks(); vi.restoreAllMocks(); });

describe("ad phone numbers", () => {
  it.each([
    "077 000 0002", "77-000-0002", "94770000002", "+94 (77) 000 0002",
    "0094770000002", "+94 (0) 77 000 0002",
  ])("uses one Sri Lankan country code for %s", (value) => {
    expect(internationalPhone(value)).toBe("+94770000002");
  });

  it("allows explicit international numbers and rejects ambiguous or incomplete input", () => {
    expect(internationalPhone("+44 7700 900123")).toBe("+447700900123");
    expect(internationalPhone("00 1 202 555 0100")).toBe("+12025550100");
    for (const bad of ["", "123", "++94770000002", "+947700000", "0770000002/0770000003",
      "+9494770000002", "0770000002;ext=2", "0770000002?text=hello", "+1234567890123456"]) {
      expect(internationalPhone(bad)).toBeNull();
    }
    expect(contactForSubmit({ phone: "", whatsapp: "0770000002" })).toHaveProperty("error");
  });

  it("uses the call number for old ads, and never substitutes it for an invalid override", () => {
    const { rerender } = render(<AdContact ad={{ contact_phone: "+94 77 000 0002" }} modal />);
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/94770000002");
    rerender(<AdContact ad={{ contact_phone: "0770000002", contact_whatsapp: "bad" }} />);
    expect(screen.queryByText("WhatsApp")).toBeNull();
    expect(screen.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+94770000002");
    rerender(<AdContact ad={{ contact_phone: "123456" }} />);
    expect(screen.queryByRole("link")).toBeNull();
    rerender(<AdContact ad={{ contact_phone: "", contact_whatsapp: "+447700900123" }} />);
    expect(screen.getByRole("link")).toHaveAttribute("href", "https://wa.me/447700900123");
  });

  it("validates before uploading and submits distinct numbers for review", async ({ onTestFinished }) => {
    // jsdom doesn't implement the select's scroll or the image preview API.
    Object.defineProperty(HTMLElement.prototype, "scrollIntoView", { configurable: true, value: vi.fn() });
    Object.defineProperty(URL, "createObjectURL", { configurable: true, value: () => "blob:test" });
    onTestFinished(() => {
      Reflect.deleteProperty(HTMLElement.prototype, "scrollIntoView");
      Reflect.deleteProperty(URL, "createObjectURL");
    });
    const { container, unmount } = render(<MemoryRouter><PostAd /></MemoryRouter>);
    const change = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
    change(/Title/, "Sample listing");
    change(/Description/, "Details");
    change(/Phone Number for Calls/, "011 000 0001");
    change(/WhatsApp Number/, "123");
    const select = screen.getAllByRole("combobox")[0];
    fireEvent.keyDown(select, { key: "Enter" });
    fireEvent.click(await screen.findByRole("option", { name: "Live Cam" }));
    const submit = screen.getByRole("button", { name: /Submit Ad for Approval/ });
    fireEvent.click(submit);
    expect(mocks.error).toHaveBeenCalledWith(expect.stringContaining("WhatsApp"));
    expect(mocks.upload).not.toHaveBeenCalled();
    expect(mocks.insert).not.toHaveBeenCalled();
    change(/WhatsApp Number/, "+94 (77) 000-0002");
    fireEvent.change(container.querySelector('input[type="file"]')!, {
      target: { files: [new File(["test"], "test.jpg", { type: "image/jpeg" })] },
    });
    fireEvent.click(submit);
    await waitFor(() => expect(mocks.insert).toHaveBeenCalledTimes(1));
    const ad = mocks.insert.mock.calls[0][0];
    expect(ad).toMatchObject({
      user_id: "seller", status: "pending", contact_phone: "011 000 0001", contact_whatsapp: "+94770000002",
    });
    unmount();
    render(<AdContact ad={ad} />);
    expect(screen.getByRole("link", { name: /Call/ })).toHaveAttribute("href", "tel:+94110000001");
    expect(screen.getByRole("link", { name: "WhatsApp" })).toHaveAttribute("href", "https://wa.me/94770000002");
  });

  it("loads both fields for resubmission and clears an override when requested", async () => {
    mocks.update.mockResolvedValue({ data: { id: "ad1" }, error: null });
    render(<MemoryRouter><MyAds /></MemoryRouter>);
    fireEvent.click(await screen.findByRole("button", { name: "Edit" }));
    expect(screen.getByLabelText(/Phone Number for Calls/)).toHaveValue("011 000 0001");
    const field = screen.getByLabelText(/WhatsApp Number/);
    expect(field).toHaveValue("+94770000002");
    fireEvent.change(field, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: "Save & Resubmit" }));
    await waitFor(() => expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({
      status: "pending", contact_phone: "011 000 0001", contact_whatsapp: null,
    })));
  });
});
