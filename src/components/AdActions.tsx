import { useState } from "react";
import { Heart, Share2, Tag } from "lucide-react";
import { toast } from "sonner";
import type { DbAd } from "@/lib/adCards";
import { internationalDigits } from "@/lib/contactPhone";
import AdLikeButton from "./AdLikeButton";
import AdContactButtons from "./AdContactButtons";

type Props = {
  ad: Pick<DbAd, "id" | "title" | "favorite_count" | "price_lkr" | "contact_phone">;
  url: string;
  saved: boolean;
  onSave: () => Promise<void>;
};

const rupees = new Intl.NumberFormat("en-US", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

export default function AdActions({ ad, url, saved, onSave }: Props) {
  const [saving, setSaving] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const price = ad.price_lkr;
  const hasPrice = price != null && Number.isFinite(price) && price > 0;

  async function save() {
    if (saving) return;
    setSaving(true);
    try {
      await onSave();
    } catch {
      toast.error("Couldn’t update your saved ads. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function share() {
    if (navigator.share) {
      try {
        await navigator.share({ title: ad.title, url });
        return;
      } catch (error) {
        if ((error as Error)?.name === "AbortError") return;
      }
    }
    try {
      await navigator.clipboard.writeText(url);
      setShowLink(false);
      toast.success("Ad link copied");
    } catch {
      setShowLink(true);
    }
  }

  return (
    <section aria-label="Ad actions and contact" className="mb-6 rounded-2xl border border-border bg-card text-card-foreground shadow-sm">
      <div className="grid grid-cols-[1.25fr_1fr_1fr] sm:grid-cols-3 items-center p-1 text-[13px] sm:text-sm font-semibold [&_button]:rounded-xl [&_button]:touch-manipulation [&_button:focus-visible]:outline [&_button:focus-visible]:outline-2 [&_button:focus-visible]:outline-primary">
        <AdLikeButton adId={ad.id} count={ad.favorite_count || 0} labeled />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved ads" : "Save ad"}
          className="flex min-h-11 items-center justify-center gap-1.5 hover:bg-secondary aria-pressed:text-primary aria-pressed:bg-primary/5 disabled:opacity-60"
        >
          <Heart aria-hidden="true" className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
          {saved ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          onClick={share}
          className="flex min-h-11 items-center justify-center gap-1.5 hover:bg-secondary"
        >
          <Share2 aria-hidden="true" className="h-4 w-4" /> Share
        </button>
      </div>
      {showLink && (
        <label className="block px-4 pb-3 text-sm font-medium">
          Copy this ad link
          <input
            autoFocus readOnly value={url}
            onFocus={event => event.currentTarget.select()}
            onClick={event => event.currentTarget.select()}
            className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-base font-normal"
          />
        </label>
      )}
      <div className="mx-3 flex flex-col gap-3 border-t border-border py-3 sm:mx-5 sm:py-4 md:flex-row md:items-center md:justify-between md:gap-5">
        <div className="flex items-center gap-3">
          <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary/[0.08] text-primary">
            <Tag aria-hidden="true" className="h-5 w-5" />
          </span>
          {hasPrice ? (
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-widest text-muted-foreground">Listed price</p>
              <p className={`font-bold tracking-tight text-primary dark:text-rose-400 sm:text-[26px] ${price >= 10000000 ? "text-[clamp(1rem,6vw,1.5rem)]" : "text-2xl"}`}>
                Rs. {rupees.format(price)}
              </p>
            </div>
          ) : (
            <p className="font-semibold">
              {ad.contact_phone && internationalDigits(ad.contact_phone) ? "Ask for price" : "Price not listed"}
            </p>
          )}
        </div>
        {ad.contact_phone?.trim() ? (
          <AdContactButtons phone={ad.contact_phone} detailed />
        ) : (
          <p className="text-sm text-muted-foreground">No contact details provided.</p>
        )}
      </div>
    </section>
  );
}
