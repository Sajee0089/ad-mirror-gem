import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { beforeEach, describe, expect, it, vi } from "vitest";
import Blogs from "@/pages/Blogs";

const mocks = vi.hoisted(() => ({
  insert: vi.fn(),
  upload: vi.fn(),
  success: vi.fn(),
  error: vi.fn(),
}));

vi.mock("@/components/Navbar", () => ({ default: () => null }));
vi.mock("sonner", () => ({ toast: { success: mocks.success, error: mocks.error } }));
vi.mock("@/lib/publicSupabase", () => ({
  publicSupabase: { from: () => ({ select: () => ({ order: async () => ({ data: [] }) }) }) },
}));
vi.mock("@/integrations/supabase/client", () => ({
  supabase: {
    auth: { getUser: async () => ({ data: { user: { id: "admin-id" } } }) },
    rpc: async () => ({ data: true }),
    from: () => ({ insert: mocks.insert }),
    storage: { from: () => ({ upload: mocks.upload, getPublicUrl: () => ({ data: { publicUrl: "https://example.com/cover.png" } }) }) },
  },
}));

describe("blog publishing", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.insert.mockResolvedValue({ error: null });
    mocks.upload.mockResolvedValue({ error: null });
  });

  it.each([false, true])("publishes with only existing table fields (cover image: %s)", async (withImage) => {
    const { container } = render(<HelmetProvider><MemoryRouter><Blogs /></MemoryRouter></HelmetProvider>);
    fireEvent.click(await screen.findByRole("button", { name: "Write a Post" }));
    fireEvent.change(screen.getByPlaceholderText("Blog post title..."), { target: { value: " A useful blog title " } });
    fireEvent.change(screen.getByPlaceholderText("Write your blog post..."), { target: { value: " Blog content " } });
    fireEvent.change(screen.getByLabelText("Meta Description"), { target: { value: " A concise search description " } });
    if (withImage) {
      const input = document.querySelector('input[type="file"]') as HTMLInputElement;
      fireEvent.change(input, { target: { files: [new File(["image"], "cover.png", { type: "image/png" })] } });
    }
    fireEvent.click(screen.getByRole("button", { name: "Publish Post" }));
    await waitFor(() => expect(mocks.success).toHaveBeenCalledWith("Blog post published!"));
    const payload = mocks.insert.mock.calls[0][0];
    expect(Object.keys(payload).sort()).toEqual(["title", "slug", "excerpt", "content", "author", "image_url"].sort());
    expect(payload.title).toBe("A useful blog title");
    expect(payload.content).toBe("Blog content");
    expect(payload.excerpt).toBe("A concise search description");
    expect(payload).not.toHaveProperty("user_id");
    expect(payload.slug).toMatch(/^a-useful-blog-title-[a-f0-9-]{36}$/);
    expect(payload.image_url).toBe(withImage ? "https://example.com/cover.png" : null);
    if (withImage) expect(mocks.upload.mock.calls[0][0]).toMatch(/^admin-id\/blog-\d+\.png$/);
    expect(mocks.error).not.toHaveBeenCalled();
  });
});