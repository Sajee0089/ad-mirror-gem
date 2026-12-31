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

const AdCard = ({ ad, onClick, isAdmin, onDelete, priority = false }: { ad: AdType; priority?: boolean; onClick?: () => void; isAdmin?: boolean; onDelete?: (ad: AdType) => void }) => {
  const href = ad.slug ? getAdUrl(ad.slug) : "#";
  const city = ad.city && ad.city !== ad.location ? ad.city : null;

  return (
    <div
      className={`grid bg-card rounded-lg shadow-sm overflow-hidden hover:shadow-md transition-shadow cursor-pointer group relative ${ad.verified_member ? 'border-2 border-primary' : 'border border-border'}`}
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
      <div className="ad-card-body">
        <div className="float-left w-[clamp(6rem,100%_-_14.5rem,8rem)] h-36 sm:w-36 sm:h-40 md:w-44 md:h-44 overflow-hidden bg-muted relative">
          {ad.verified_member && (
            <div className="absolute top-0 left-0 right-0 pointer-events-none bg-primary text-primary-foreground text-[8px] sm:text-[9px] font-bold text-center py-0.5 tracking-wide">
              ✅ Verified Member
            </div>
          )}
          <img
            src={ad.image}
            alt={ad.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
            width={176} height={176} decoding="async"
            loading={priority ? "eager" : "lazy"}
          />
        </div>
        <div className="ad-card-copy flow-root px-2 pt-2 sm:px-3 sm:pt-3 relative">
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
          <p className="text-xs sm:text-sm text-muted-foreground line-clamp-3">
            {ad.description}
          </p>
        </div>
        <div className="ad-card-meta">
          {ad.location && (
            <span className="flex items-center gap-0.5 leading-[1.2]" title={locationLabel(ad)}>
              <MapPin aria-hidden="true" className="w-3 h-3 shrink-0" />
              <span className="grid">
                <span className="font-medium only:min-w-[2em] only:truncate">{city || ad.location}</span>
                {city && <span className="truncate">{ad.location}</span>}
              </span>
            </span>
          )}
          <span className="ml-auto flex shrink-0 items-center gap-[inherit]">
            {ad.dbId && <AdLikeButton adId={ad.dbId} count={Number(ad.likes) || 0} compact />}
            <span className="flex items-center gap-1">
              <Eye className="w-3 h-3" />
              {formatCount(ad.views)}
            </span>
            <span>{ad.timeAgo}</span>
          </span>
        </div>
      </div>
    </div>
  );
};

export default AdCard;
