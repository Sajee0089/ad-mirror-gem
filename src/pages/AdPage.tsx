import PageSeo from "@/components/PageSeo";
import { adMeta, publishedDate, truncate, validSlug } from "@/lib/searchPages";
import AdPreview from "@/components/AdPreview";
import { initialRelated, releasePreview, type AdLink } from "@/lib/adPreview";
import { districts } from "@/data/districts";
import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import { supabase } from "@/integrations/supabase/client";
import { publicSupabase } from "@/lib/publicSupabase";
import Navbar from "@/components/Navbar";
import { Button } from "@/components/ui/button";
import { Eye, Heart, Phone, MessageCircle, MapPin, Tag, ChevronRight } from "lucide-react";
import { getAdUrl, getCanonicalHostForCategory, getDistrictUrl, getCategoryUrl, categorySlugMap, districtToSlug } from "@/lib/seo";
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

type DbAd = {
  id: string;
  title: string;
  description: string;
  image_url: string | null;
  additional_image_urls: string[] | null;
  badge: string | null;
  cashback: boolean;
  category: string;
  created_at: string;
  approved_at: string | null;
  view_count: number;
  favorite_count: number;
  contact_phone: string | null;
  location: string | null;
  verified_member: boolean;
  slug: string | null;
};

const AdPage = () => {
  const { slug } = useParams<{ slug: string }>();
  return <ListingDetail key={slug} slug={slug} />;
};

const ListingDetail = ({ slug }: { slug: string }) => {
  const [related, setRelated] = useState<AdLink[] | null>(() => initialRelated(slug));
  const [ad, setAd] = useState<DbAd | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [favCount, setFavCount] = useState(0);
  const [viewCount, setViewCount] = useState(0);

  useEffect(() => {
    if (!loading) releasePreview();
    return releasePreview;
  }, [loading]);

  useEffect(() => {
    // Direct entries already include links. Client-side navigation has no server markup.
    if (!ad || related !== null) return;
    let cancelled = false;
    const loadLinks = async () => {
      const { data, error } = await publicSupabase.from("ads").select("slug,title")
        .eq("status", "approved").eq("category", ad.category).neq("slug", slug)
        .order("approved_at", { ascending: false, nullsFirst: false }).order("id").limit(4);
      if (!cancelled && !error && data) {
        setRelated(data.flatMap(row => row.slug !== slug && validSlug(row.slug)
          ? [{ href: getAdUrl(row.slug), title: truncate(row.title, 95) }] : []));
      }
    };
    void loadLinks().catch(() => { /* Optional links must not block the current ad. */ });
    return () => { cancelled = true; };
  }, [ad, related, slug]);

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    setAd(null);
    setSelectedImageIndex(0);
    setIsFavorited(false);
    const fetchAd = async () => {
      setLoading(true);
      const { data, error } = await publicSupabase
        .from("ads")
        .select("id, title, description, image_url, additional_image_urls, badge, cashback, category, created_at, approved_at, view_count, favorite_count, contact_phone, location, verified_member, slug")
        .eq("slug", slug)
        .eq("status", "approved")
        .maybeSingle();

      if (cancelled) return;
      if (error) {
        setLoadFailed(true);
        setLoading(false);
        return;
      }
      if (data) {
        setAd(data as DbAd);
        setFavCount(data.favorite_count || 0);
        setViewCount(data.view_count || 0);
        supabase.rpc("increment_view_count", { _ad_id: data.id });
        setViewCount((v) => v + 1);

        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user) {
          const { data: fav } = await supabase
            .from("ad_favorites")
            .select("id")
            .eq("ad_id", data.id)
            .eq("user_id", session.user.id)
            .maybeSingle();
          if (!cancelled) setIsFavorited(!!fav);
        }
      }
      if (!cancelled) setLoading(false);
    };
    if (slug) fetchAd();
    return () => { cancelled = true; };
  }, [slug]);

  const toggleFavorite = async () => {
    if (!ad) return;
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) {
      const { toast } = await import("sonner");
      toast.error("Please login to save ads");
      return;
    }
    if (isFavorited) {
      await supabase.from("ad_favorites").delete().eq("ad_id", ad.id).eq("user_id", session.user.id);
      setIsFavorited(false);
      setFavCount((c) => Math.max(0, c - 1));
    } else {
      const { error } = await supabase.from("ad_favorites").insert({ ad_id: ad.id, user_id: session.user.id });
      if (!error || error.code === "23505") {
        setIsFavorited(true);
        if (!error) setFavCount((c) => c + 1);
      }
    }
  };

  if (loading) return <AdPreview />;

  if (loadFailed) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <p className="py-12 text-center" role="alert">
          Could not load this listing.{" "}
          <button className="underline" onClick={() => window.location.reload()}>Try again</button>
        </p>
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
  const meta = adMeta(ad, getCanonicalHostForCategory(ad.category));
  const published = publishedDate(ad.approved_at);
  const inDistrict = ad.location && districts.includes(ad.location);

  return (
    <div className="min-h-screen bg-background">
      <PageSeo {...meta} />

      <Navbar />

      <div className="max-w-4xl mx-auto px-4 py-6">
        {/* Breadcrumbs */}
        <nav className="flex items-center gap-1 text-sm text-muted-foreground mb-4 flex-wrap" aria-label="Breadcrumb">
          <Link to="/" className="hover:text-primary">Home</Link>
          <ChevronRight className="w-3 h-3" />
          {inDistrict && (
            <>
              <Link to={getDistrictUrl(ad.location)} className="hover:text-primary">{ad.location}</Link>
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
            decoding="async"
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
                <img loading="lazy" decoding="async" src={img} alt={`${ad.title} photo ${i + 1}`} className="w-full h-full object-cover" />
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

        <h1 className="text-2xl sm:text-3xl font-bold text-foreground mb-2">{ad.title}</h1>

        {/* Meta info */}
        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-4 flex-wrap">
          {inDistrict && (
            <Link to={getDistrictUrl(ad.location)} className="flex items-center gap-1 hover:text-primary">
              <MapPin className="w-4 h-4" /> {ad.location}
            </Link>
          )}
          {ad.location && !inDistrict && <span className="flex items-center gap-1"><MapPin className="w-4 h-4" />{ad.location}</span>}
          <Link to={getCategoryUrl(ad.category)} className="flex items-center gap-1 hover:text-primary">
            <Tag className="w-4 h-4" /> {ad.category}
          </Link>
          <button onClick={toggleFavorite} className="flex items-center gap-1 hover:text-primary">
            <Heart className={`w-4 h-4 ${isFavorited ? "fill-primary text-primary" : ""}`} /> {formatCount(favCount)}
          </button>
          <span className="flex items-center gap-1"><Eye className="w-4 h-4" /> {formatCount(viewCount)}</span>
          {published ? (
            <time className="text-xs" dateTime={published.iso}>
              {published.label} · {getTimeAgo(ad.approved_at!)}
            </time>
          ) : <span className="text-xs">{getTimeAgo(ad.created_at)}</span>}
        </div>

        {/* Description */}
        <div className="border-t border-border pt-4 mb-6">
          <h2 className="font-semibold text-lg text-foreground mb-2">Description</h2>
          <p className="text-muted-foreground leading-relaxed whitespace-pre-line">{ad.description}</p>
        </div>

        {/* Contact */}
        {phone ? (
          <div className="border-t border-border pt-4 mb-6">
            <h2 className="font-semibold text-lg text-foreground mb-3">Contact</h2>
            <div className="flex flex-col sm:flex-row gap-2">
              <Button className="flex-1 gap-2" onClick={() => window.open(`https://wa.me/94${phone.replace(/^0/, "")}`, "_blank")}>
                <MessageCircle className="w-4 h-4" /> WhatsApp
              </Button>
              <Button variant="outline" className="flex-1 gap-2" onClick={() => window.open(`tel:${phone}`, "_self")}>
                <Phone className="w-4 h-4" /> {phone}
              </Button>
            </div>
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
            {inDistrict && (
              <Link to={getDistrictUrl(ad.location)} className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
                All ads in {ad.location}
              </Link>
            )}
            <Link to={getCategoryUrl(ad.category)} className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
              All {ad.category} ads
            </Link>
            {inDistrict && (
              <Link
                to={`/${districtToSlug(ad.location)}/${categorySlugMap[ad.category] || ad.category}`}
                className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80"
              >
                {ad.category} in {ad.location}
              </Link>
            )}
            <Link to="/blog" className="text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
              Read Blog
            </Link>
            {related?.map(item => (
              <Link key={item.href} to={item.href}
                className="max-w-full break-words text-sm px-3 py-1.5 rounded-full bg-secondary text-secondary-foreground hover:bg-secondary/80">
                {item.title}
              </Link>
            ))}
          </div>
        </div>

        {/* FAQ Section - Improves text-to-HTML ratio */}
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
                All ads on Ads SL are reviewed by our moderation team. Look for the "Verified Member" badge for additional trust and authentication.
              </p>
            </details>

            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                How safe is buying/selling on Ads SL?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                For maximum safety: meet in public places, verify the seller's identity, and use secure payment methods. Report any suspicious activity to our support team.
              </p>
            </details>

            <details className="border rounded p-4 cursor-pointer group">
              <summary className="font-medium text-foreground group-open:text-primary">
                Can I report this ad?
              </summary>
              <p className="text-sm text-muted-foreground mt-2 leading-relaxed">
                Yes. Contact our support team via email or WhatsApp if you encounter fraudulent or inappropriate listings.
              </p>
            </details>
          </div>
        </section>

        {/* SEO Footer */}
        <footer className="mt-8 border-t border-border pt-6 pb-4 text-muted-foreground text-xs space-y-2">
          <p>
            Check the location and details directly with the advertiser. <Link to="/safety-tips" className="underline">Read our safety tips</Link>.
          </p>
          <div className="flex flex-wrap gap-2 mt-4">
            <Link to="/about" className="hover:text-primary">About Us</Link>
            <span>·</span>
            <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
            <span>·</span>
            <Link to="/terms" className="hover:text-primary">Terms of Service</Link>
            <span>·</span>
            <Link to="/contact" className="hover:text-primary">Contact Support</Link>
          </div>
        </footer>
      </div>
    </div>
  );
};

export default AdPage;
