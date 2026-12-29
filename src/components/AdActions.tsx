import { useState } from "react";
import { Heart, Share2 } from "lucide-react";
import { toast } from "sonner";
import type { DbAd } from "@/lib/adCards";
import { internationalDigits } from "@/lib/contactPhone";
import AdLikeButton, { AdLikeCount } from "./AdLikeButton";
import AdContactButtons from "./AdContactButtons";

type Props = {
  ad: Pick<DbAd, "id" | "title" | "favorite_count" | "price_lkr" | "contact_phone">;
  url: string;
  saved: boolean;
  onSave: () => Promise<void>;
};

const actionClass = "inline-flex min-h-11 items-center justify-center gap-1.5 rounded-lg bg-nav text-sm font-semibold text-nav-foreground transition-colors hover:bg-nav/90 touch-manipulation focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring";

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
    <section aria-label="Ad actions and contact" className="mb-4">
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <AdLikeButton adId={ad.id} count={ad.favorite_count || 0} actionClassName={`${actionClass} aria-pressed:bg-blue-700`} />
        <button
          type="button"
          onClick={save}
          disabled={saving}
          aria-pressed={saved}
          aria-label={saved ? "Remove from saved ads" : "Save ad"}
          className={`${actionClass} aria-pressed:bg-primary disabled:opacity-60`}
        >
          <Heart aria-hidden="true" className="h-4 w-4" fill={saved ? "currentColor" : "none"} />
          {saved ? "Saved" : "Save"}
        </button>
        <button
          type="button"
          onClick={share}
          className={actionClass}
        >
          <Share2 aria-hidden="true" className="h-4 w-4" /> Share
        </button>
      </div>
      {showLink && (
        <label className="block pt-3 text-sm font-medium">
          Copy this ad link
          <input
            autoFocus readOnly value={url}
            onFocus={event => event.currentTarget.select()}
            onClick={event => event.currentTarget.select()}
            className="mt-1 w-full rounded-lg border bg-background px-3 py-2 text-base font-normal"
          />
        </label>
      )}
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3">
        {hasPrice ? (
          <p className="text-xl sm:text-2xl font-bold tracking-tight text-primary dark:text-rose-400">
            Rs. {rupees.format(price)}
          </p>
        ) : (
          <p className="font-semibold">
            {ad.contact_phone && internationalDigits(ad.contact_phone) ? "Ask for price" : "Price not listed"}
          </p>
        )}
        <AdLikeCount adId={ad.id} count={ad.favorite_count || 0} />
      </div>
      <div className="border-y border-border py-3">
        {ad.contact_phone?.trim() ? (
          <AdContactButtons phone={ad.contact_phone} detailed />
        ) : (
          <p className="text-sm text-muted-foreground">No contact details provided.</p>
        )}
      </div>
    </section>
  );
}
