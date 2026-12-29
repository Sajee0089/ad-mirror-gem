import type { DbAd } from "@/lib/adCards";
import { usePublicResults, LoadError } from "@/components/PublicResults";
import RelatedLinks from "@/components/RelatedLinks";
import { formatPrice, listingMetadata } from "@/lib/listing";
import { districts } from "@/data/districts";
import { useParams, Link } from "react-router-dom";
import { useEffect, useLayoutEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import Navbar from "@/components/Navbar";
import AdContactButtons from "@/components/AdContactButtons";
import { Eye, Heart, MapPin, Tag, ChevronRight } from "lucide-react";
import { SITE_URL, getDistrictUrl, getCategoryUrl, categorySlugMap, districtToSlug } from "@/lib/seo";
import AdLikeButton from "@/components/AdLikeButton";
import { formatCount } from "@/lib/utils";

const badgeStyles: Record<string, string> = {
  super: "bg-badge-super text-primary-foreground",
  vip: "bg-badge-vip text-foreground",
  nra: "bg-badge-nra text-primary-foreground",
};

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

const AdPage = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading: loading, isError, refetch } = usePublicResults<DbAd>("ad", { slug: slug || "" }, !!slug);
  const ad = data?.[0];
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [viewCount, setViewCount] = useState(0);

  // Start each visit at the top before painting, even for a cached ad.
  // Loading, likes and image selection must never interrupt reading.
  useLayoutEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" });
  }, [slug]);

  useEffect(() => {
    setSelectedImageIndex(0);
    setIsFavorited(false);
    if (!ad) return;
    let cancelled = false;
    setViewCount(ad.view_count || 0);
    // PostgREST queries are lazy. Execute this once and don't block rendering on it.
    supabase.rpc("increment_view_count", { _ad_id: ad.id }).then(({ error }) => {
      if (!error && !cancelled) setViewCount(v => v + 1);
    });
    const checkSaved = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user || cancelled) return;
      const { data: fav } = await supabase.from("ad_favorites").select("id")
        .eq("ad_id", ad.id).eq("user_id", session.user.id).maybeSingle();
      if (!cancelled) setIsFavorited(!!fav);
    };
    void checkSaved();
    return () => { cancelled = true; };
  }, [ad?.id]);

  const toggleFavorite = async () => {
    if (!ad) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      const { toast } = await import("sonner");
      toast.error("Please login to save ads");
      return;
    }

    if (isFavorited) {
      const { error } = await supabase.from("ad_favorites").delete().eq("ad_id", ad.id).eq("user_id", session.user.id);
      if (error) { (await import("sonner")).toast.error("Couldn’t remove the saved ad."); return; }
      setIsFavorited(false);
    } else {
      const { error } = await supabase.from("ad_favorites").insert({ ad_id: ad.id, user_id: session.user.id });
      if (!error || (error as any).code === "23505") {
        setIsFavorited(true);
      } else (await import("sonner")).toast.error("Couldn’t save the ad.");
    }
  };

  if (isError) return <><Navbar /><LoadError retry={refetch} /></>;
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-12 text-center text-muted-foreground">Loading...</div>
      </div>
    );
  }

  if (!ad) {
    return (
      <div className="min-h-screen bg-background">
        <Helmet>
          <title>Ad Not Found | Ads SL</title>
          <meta name="robots" content="noindex, follow" />
        </Helmet>
        <Navbar />
        <div className="max-w-4xl mx-auto px-4 py-12 text-center">
          <h1 className="text-2xl font-bold text-foreground mb-4">Ad Not Found</h1>
          <Link to="/" className="text-primary hover:underline">← Back to Home</Link>
        </div>
      </div>
    );
  }

  const allImages = [ad.image_url, ...(ad.additional_image_urls || [])].filter(Boolean) as string[];
  const phone = ad.contact_phone || null;
  const canonicalUrl = `${SITE_URL}/ad/${ad.slug}`;

  const { title: metaTitle, description: metaDesc, page: jsonLd } = listingMetadata(ad, canonicalUrl);
  const district = ad.location && districts.includes(ad.location) ? ad.location : null;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDesc} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDesc} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={allImages[0] || SITE_URL + "/logo.png"} />
        <meta property="og:type" content="website" />
        <meta property="og:site_name" content="Ads SL" />
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Breadcrumbs */}
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4 flex-wrap" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3 h-3" />
          {district && (
            <>
              <Link to={getDistrictUrl(district)} className="hover:text-primary">{ad.location}</Link>
              <ChevronRight className="w-3 h-3" />
            </>
          )}
          <Link to={getCategoryUrl(ad.category)} className="hover:text-primary">{ad.category}</Link>
          <ChevronRight className="w-3 h-3" />
          <span className="text-foreground truncate max-w-[200px]">{ad.title}</span>
        </nav>

        {/* Main Image */}
        <div className="w-full rounded-lg overflow-hidden bg-muted aspect-video mb-4">
          <img
            fetchPriority="high"
            src={allImages[selectedImageIndex] || "/placeholder.svg"}
            alt={`${ad.title} - ${ad.category} ad in ${ad.location || "Sri Lanka"}`}
            className="w-full h-full object-cover"
          />
        </div>

        {/* Thumbnails */}
        {allImages.length > 1 && (
          <div className="flex gap-2 mb-6 overflow-x-auto">
            {allImages.map((img, i) => (
              <button
                key={i}
                onClick={() => setSelectedImageIndex(i)}
                className={`w-16 h-16 sm:w-20 sm:h-20 rounded-md overflow-hidden border-2 shrink-0 ${i === selectedImageIndex ? "border-primary" : "border-border"}`}
              >
                <img src={img} alt={`${ad.title} photo ${i + 1}`} className="w-full h-full object-cover" />
              </button>
            ))}
          </div>
        )}

        {/* Badges */}
        <div className="flex items-center gap-2 flex-wrap mb-3">
          {ad.verified_member && (
            <span className="text-xs font-semibold px-3 py-1 rounded bg-primary text-primary-foreground">✅ Verified Member</span>
          )}
          {ad.badge && ad.badge !== "nra" && (
            <span className={`text-xs font-semibold px-3 py-1 rounded ${badgeStyles[ad.badge]}`}>
              {ad.badge === "super" ? "Super Ad" : "VIP Ad"}
            </span>
          )}
          {ad.cashback && (
            <span className="text-xs font-semibold px-3 py-1 rounded bg-badge-cashback text-primary-foreground">Cash Back</span>
          )}
        </div>

        <h1 className="text-2xl sm:text-3xl font-bold break-words text-foreground mb-2">{ad.title}</h1>

        {/* Meta info */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4 flex-wrap">
          {district ? (
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" />
              {ad.city && ad.city !== district && ad.city + ", "}
              <Link to={getDistrictUrl(district)} className="hover:text-primary">{district}</Link>
            </span>
          ) : ad.location && (
            <span className="flex items-center gap-1">
              <MapPin className="w-4 h-4" /> {ad.location}
            </span>
          )}
          <Link to={getCategoryUrl(ad.category)} className="flex items-center gap-1 hover:text-primary">
            <Tag className="w-4 h-4" /> {ad.category}
          </Link>
          <button
            onClick={toggleFavorite}
            aria-label={isFavorited ? "Remove from saved ads" : "Save ad"}
            aria-pressed={isFavorited}
            title={isFavorited ? "Remove from saved ads" : "Save ad"}
            className="flex items-center gap-1 hover:text-primary"
          >
            <Heart className={`w-4 h-4 ${isFavorited ? "fill-primary text-primary" : ""}`} />
          </button>
          <span className="flex items-center gap-1"><Eye className="w-4 h-4" /> {formatCount(viewCount)}</span>
          <AdLikeButton adId={ad.id} count={ad.favorite_count || 0} />
          <span className="text-xs">{getTimeAgo(ad.approved_at || ad.created_at)}</span>
        </div>

        {/* Description */}
        <div className="border-t border-border pt-4 mb-6">
          {ad.price_lkr != null && (
            <p className="mb-3 text-lg font-bold text-foreground">
              <span className="mr-2 text-sm font-medium text-muted-foreground">Price</span>
              {formatPrice(ad.price_lkr)}
            </p>
          )}
          <h2 className="font-semibold text-lg text-foreground mb-2">Description</h2>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line break-words">{ad.description}</p>
        </div>

        {/* Contact */}
        {phone ? (
          <div className="border-t border-border pt-4 mb-6">
            <h2 className="font-semibold text-lg text-foreground mb-3">Contact</h2>
            <AdContactButtons phone={phone} />
          </div>
        ) : (
          <div className="border-t border-border pt-4 mb-6">
            <p className="text-sm text-muted-foreground italic">No contact details provided.</p>
          </div>
        )}

        {/* Internal links */}
        <div className="border-t border-border pt-4 mb-8">
          <h2 className="font-semibold text-lg text-foreground mb-3">Browse More</h2>
          <div className="flex flex-wrap gap-2">
            {district && (
              <Link to={getDistrictUrl(district)} className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
                All ads in {ad.location}
              </Link>
            )}
            <Link to={getCategoryUrl(ad.category)} className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
              All {ad.category} ads
            </Link>
            {district && (
              <Link
                to={`/${districtToSlug(district)}/${categorySlugMap[ad.category] || ad.category}`}
                className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80"
              >
                {ad.category} in {ad.location}
              </Link>
            )}
            <Link to="/blogs" className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
              Read Blog
            </Link>
          </div>
        </div>

        {ad.location === "Online" && ad.slug && <RelatedLinks kind="ad" slug={ad.slug} />}
        <section className="border-t border-border pt-6 mb-8">
          <h2 className="font-semibold text-lg text-foreground mb-4">Frequently Asked Questions</h2>
          <div className="space-y-3">
            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                How do I contact this seller?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Use the WhatsApp or phone button above to reach the seller directly. Always verify details before making any payments or arrangements.
              </p>
            </details>

            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                Is this ad verified on Ads SL?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                A Verified Member badge refers to the advertiser. Always confirm the details of the individual listing.
              </p>
            </details>

            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                How safe is buying/selling on Ads SL?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Meet in a public place. Never share banking codes or send a deposit under pressure. Report suspicious activity to Ads SL support.
              </p>
            </details>

            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                Can I report this ad?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Yes. Copy this page’s address and <Link to="/contact" className="underline">send it to Ads SL support</Link> with a description of the issue.
              </p>
            </details>
          </div>
        </section>

        {/* SEO Footer */}
        <footer className="mt-8 border-t border-border pt-6 pb-4 text-muted-foreground text-xs space-y-2">
          <div className="flex flex-wrap gap-2 mt-4">
            <Link to="/about" className="hover:text-primary">About Us</Link>
            <span>•</span>
            <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
            <span>•</span>
            <Link to="/terms" className="hover:text-primary">Terms of Service</Link>
            <span>•</span>
            <Link to="/contact" className="hover:text-primary">Contact Support</Link>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AdPage;
