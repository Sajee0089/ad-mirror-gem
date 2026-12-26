import { useListings } from "@/hooks/useListings";
import { collectionSchemas, listingBrowse, listingMeta, PAGE_SIZE, pageFrom } from "@/lib/searchPages";
import { districtFromSlug, categorySlugMap, getDistrictCategoryUrl, getCanonicalHostForCategory } from "@/lib/seo";
import { getAdultBaseUrl, MAIN_SITE_URL } from "@/config/categories";
import PageSeo from "@/components/PageSeo";
import NotFound from "./NotFound";
import { useParams, Link, useSearchParams } from "react-router-dom";
import Navbar from "@/components/Navbar";
import AdCard from "@/components/AdCard";
import type { AdType } from "@/components/AdCard";
import SeoPagination from "@/components/SeoPagination";
import { ChevronRight, MapPin } from "lucide-react";
import { districts } from "@/data/districts";

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const DistrictPage = () => {
  const { district: districtSlug } = useParams<{ district: string }>();
  const district = districtFromSlug(districtSlug || "", districts);
  const category = null;
  const { ads, loading, error } = useListings(category, district);
  const [params] = useSearchParams();
  const currentPage = pageFrom(params);
  const totalPages = Math.ceil(ads.length / PAGE_SIZE);
  if (!district || !currentPage || (!loading && !error && currentPage > Math.max(1, totalPages))) {
    return <NotFound />;
  }
  const paginatedAds = ads.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);
  const meta = listingMeta(category, district, currentPage, getCanonicalHostForCategory(category), listingBrowse(ads));
  const schemas = collectionSchemas(meta, paginatedAds, currentPage, district, category, getAdultBaseUrl() || MAIN_SITE_URL);
  const noIndex = !loading && !error && ads.length === 0;

  const adCards: AdType[] = paginatedAds.map((ad, i) => ({
    id: i,
    dbId: ad.id,
    title: ad.title,
    description: ad.description,
    image: ad.image_url || "/placeholder.svg",
    badge: (ad.badge || "nra") as "super" | "vip" | "nra",
    cashback: ad.cashback,
    likes: String(ad.favorite_count || 0),
    views: String(ad.view_count || 0),
    timeAgo: getTimeAgo(ad.approved_at || ad.created_at),
    category: ad.category,
    contact_phone: ad.contact_phone || undefined,
    contact_whatsapp: ad.contact_whatsapp || undefined,
    additionalImages: ad.additional_image_urls || [],
    location: ad.location || undefined,
    verified_member: ad.verified_member,
    slug: ad.slug || undefined,
  }));

  const categories = Object.keys(categorySlugMap).filter((cat) => ads.some((ad) => ad.category === cat));

  return (
    <div className="min-h-screen bg-background">
      <PageSeo {...meta} noIndex={noIndex} schemas={schemas} />
      <Navbar />

      <div className="max-w-5xl mx-auto px-4 py-6">
        {/* Breadcrumbs */}
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-foreground">{district}</span>
        </nav>

        <div className="flex items-center gap-2 mb-2">
          <MapPin className="w-6 h-6 text-primary" />
          <h1 className="text-2xl sm:text-3xl font-bold text-foreground">{meta.h1}</h1>
        </div>
        <p className="text-muted-foreground mb-4">
          {meta.description}
        </p>
        <p className="text-sm text-muted-foreground mb-6">
          {!loading && !error && ads.length > 0 && `${ads.length} current listing${ads.length === 1 ? "" : "s"} in ${district}.`}
        </p>

        {/* Category links */}
        <div className="flex flex-wrap gap-2 mb-6">
          {categories.map((cat) => (
            <Link key={cat} to={getDistrictCategoryUrl(district, cat)} className="text-xs px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80 transition-colors">
              {cat} in {district}
            </Link>
          ))}
        </div>

        {error ? (
          <p role="alert" className="py-6">Listings are temporarily unavailable. <button className="underline" onClick={() => window.location.reload()}>Try again</button></p>
        ) : loading ? (
          <p className="text-center text-muted-foreground py-12">Loading...</p>
        ) : ads.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">No ads found in {district}.</p>
        ) : (
          <>
            {totalPages > 1 && (
              <p className="text-sm text-muted-foreground mb-3">Page {currentPage} of {totalPages}</p>
            )}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {adCards.map((ad, i) => (
                <AdCard key={ad.dbId} ad={ad} priority={i === 0} />
              ))}
            </div>

            <SeoPagination currentPage={currentPage} totalPages={totalPages} />
          </>
        )}

        <section className="border-t border-border pt-6 mt-8 space-y-2">
          <h2 className="font-semibold text-lg">How to post a free ad in {district}</h2>
          <p className="text-sm text-muted-foreground">
            Choose {district} when posting. Include the town or neighbourhood in the description
            so readers can tell how far away the listing is. Add your own photos and submit for review.
          </p>
          <nav className="flex flex-wrap gap-4 text-sm text-primary" aria-label="More options">
            <Link to="/post-ad">Post a free ad</Link>
            <Link to="/">Browse all districts</Link>
            <Link to="/safety-tips">Safety tips</Link>
          </nav>
        </section>

        <footer className="mt-8 border-t border-border pt-6 pb-4 text-muted-foreground text-xs space-y-2">
          <div className="flex flex-wrap gap-2 mt-2">
            <Link to="/about" className="hover:text-primary">About Us</Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-primary">Terms</Link>
            <span>·</span>
            <Link to="/blog" className="hover:text-primary">Blog</Link>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default DistrictPage;
