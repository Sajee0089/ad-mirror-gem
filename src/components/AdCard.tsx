import { locationLabel } from "@/lib/listing";
import AdLikeButton from "@/components/AdLikeButton";
import { Eye, MapPin, Trash2 } from "lucide-react";
import { formatCount } from "@/lib/utils";
import { Link } from "react-router-dom";
import { getAdUrl } from "@/lib/seo";

export type AdType = {
  id: number | string;
  title: string;
  description: string;
  image: string;
  badge: "super" | "vip" | "nra" | null;
  cashback: boolean;
  price_lkr?: number | null;
  likes: string;
  views: string;
  timeAgo: string;
  category?: string;
  contact_phone?: string;
  dbId?: string;
  additionalImages?: string[];
  location?: string;
  city?: string;
  verified_member?: boolean;
  slug?: string;
};

const badgeStyles: Record<string, string> = {
  super: "bg-badge-super text-primary-foreground",
  vip: "bg-badge-vip text-foreground",
  nra: "bg-badge-nra text-primary-foreground",
};

const AdCard = ({ ad, onClick, isAdmin, onDelete }: { ad: AdType; onClick?: () => void; isAdmin?: boolean; onDelete?: (ad: AdType) => void }) => {
  const href = ad.slug ? getAdUrl(ad.slug) : "#";

  return (
    <div
      className={`block bg-card rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer group relative ${ad.verified_member ? 'border-2 border-primary' : 'border border-border'}`}
    >
      <Link
        to={href}
        onClick={onClick}
        className="absolute inset-0 z-[1] rounded-lg focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-600"
      >
        <span className="sr-only">{ad.title}</span>
      </Link>
      {isAdmin && ad.dbId && (
        <button
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onDelete?.(ad);
          }}
          className="absolute top-1.5 right-1.5 z-10 bg-destructive text-destructive-foreground rounded-full p-1.5 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 transition-opacity hover:bg-destructive/80"
          title="Delete ad"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </button>
      )}
      <div className="flex">
        <div className="w-32 h-36 sm:w-36 sm:h-40 md:w-44 md:h-44 shrink-0 overflow-hidden bg-muted relative">
          {ad.verified_member && (
            <div className="absolute top-0 left-0 right-0 pointer-events-none bg-primary text-primary-foreground text-[8px] sm:text-[9px] font-bold text-center py-0.5 tracking-wide">
              ✅ Verified Member
            </div>
          )}
          <img
            src={ad.image}
            alt={ad.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            loading="lazy"
          />
        </div>
        <div className="flex-1 p-2 sm:p-3 relative min-w-0">
          <div className="flex items-center gap-1 sm:gap-2 mb-1 flex-wrap">
            {ad.cashback && (
              <span className="text-[9px] sm:text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded bg-badge-cashback text-primary-foreground">
                Cash Back
              </span>
            )}
            {ad.badge && ad.badge !== "nra" && (
              <span className={`text-[9px] sm:text-[10px] font-semibold px-1.5 sm:px-2 py-0.5 rounded absolute top-1.5 sm:top-2 right-1.5 sm:right-2 ${badgeStyles[ad.badge]}`}>
                {ad.badge === "super" ? "Super" : "VIP"}
              </span>
            )}
          </div>
          <h2 className="font-semibold text-sm sm:text-base leading-snug line-clamp-2 mb-1 sm:mb-1.5 pr-12 sm:pr-16">
            {ad.title}
          </h2>
          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-3 mb-2 sm:mb-3">
            {ad.description}
          </p>
          <div className="flex flex-wrap items-center justify-between gap-y-1 text-[10px] sm:text-[11px] text-muted-foreground mt-auto">
            <div className="flex flex-wrap items-center gap-2 sm:gap-3">
              {ad.location && (
                <span className="flex items-center gap-0.5">
                  <MapPin className="w-3 h-3" />
                  {locationLabel(ad)}
                </span>
              )}
              {ad.dbId && <AdLikeButton adId={ad.dbId} count={Number(ad.likes) || 0} compact />}
              <span className="flex items-center gap-1">
                <Eye className="w-3 h-3" />
                {formatCount(ad.views)}
              </span>
            </div>
            <span>{ad.timeAgo}</span>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AdCard;
