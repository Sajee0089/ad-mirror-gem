import { watchPublications } from "@/lib/watchPublications";
import { collectionSchemas, listingMeta, MIN_LOCAL_LISTINGS, PAGE_SIZE, pageFrom } from "@/lib/searchPages";
import { getAdultBaseUrl, MAIN_SITE_URL } from "@/config/categories";
import NotFound from "./NotFound";
import Navbar from "@/components/Navbar";
import HeroBanner from "@/components/HeroBanner";
import Sidebar from "@/components/Sidebar";
import AdCard from "@/components/AdCard";
import type { AdType } from "@/components/AdCard";
import AdDetailModal from "@/components/AdDetailModal";
import ClearCacheButton from "@/components/ClearCacheButton";
import { useEffect, useLayoutEffect, useMemo, useDeferredValue, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import SeoPagination from "@/components/SeoPagination";
import { supabase } from "@/integrations/supabase/client";
import { publicSupabase } from "@/lib/publicSupabase";
import { toast } from "sonner";
import { districts } from "@/data/districts";
import { getDistrictUrl, getCategoryUrl, getDistrictCategoryUrl, categorySlugMap } from "@/lib/seo";
import PageSeo from "@/components/PageSeo";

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

const Index = () => {
  const [cachedAds] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem("indexAdsCache");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray(parsed.ads) &&
        parsed.ads.length > 0 &&
        typeof parsed.savedAt === "number" &&
        Date.now() - parsed.savedAt < 5 * 60 * 1000
      ) {
        return parsed.ads as DbAd[];
      }
      sessionStorage.removeItem("indexAdsCache");
    } catch {}
    return null;
  });
  const [dbAds, setDbAds] = useState<DbAd[]>(cachedAds || []);
  const [loading, setLoading] = useState(!cachedAds);
  const [selectedAd, setSelectedAd] = useState<AdType | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [searchParams, setSearchParams] = useSearchParams();
  const currentPage = pageFrom(searchParams) ?? 1;
  const [catalogReady, setCatalogReady] = useState(false);
  const [catalogError, setCatalogError] = useState(false);
  const deferredQuery = useDeferredValue(searchQuery).trim().toLowerCase();
  const setCurrentPage = (page: number) => {
    const next = new URLSearchParams(searchParams);
    if (page > 1) next.set("page", String(page));
    else next.delete("page");
    setSearchParams(next);
  };
  const isInitialPageRender = useRef(true);

  useEffect(() => {
    let cancelled = false;
    let newest: string | null | undefined;
    const fetchAds = async () => {
      const all: DbAd[] = [];
      // Show the first page quickly. Never reset a deep link before the full count is known.
      let size = PAGE_SIZE;
      do {
        const { data, error } = await publicSupabase.from("ads")
          .select("id, title, description, image_url, additional_image_urls, badge, cashback, category, created_at, approved_at, view_count, favorite_count, contact_phone, location, verified_member, slug")
          .eq("status", "approved")
          .order("approved_at", { ascending: false, nullsFirst: false }).order("id")
          .range(all.length, all.length + size - 1);
        if (cancelled) return;
        if (error || !data) {
          if (newest !== undefined) return;
          setCatalogError(true);
          setLoading(false);
          return;
        }
        all.push(...data);
        if (data.length < size) break;
        if (size === PAGE_SIZE && !cachedAds && newest === undefined) {
          setDbAds([...all]);
          setLoading(false);
        }
        size = 500;
      } while (true);
      const rows = Array.from(new Map(all.map((a) => [a.id, a])).values());
      newest = rows[0]?.id ?? null;
      setDbAds(rows);
      setLoading(false);
      setCatalogReady(true);
      try {
        sessionStorage.setItem("indexAdsCache", JSON.stringify({ ads: rows.slice(0, 300), savedAt: Date.now() }));
      } catch { /* Storage may be disabled. */ }
    };
    fetchAds();
    const unwatch = watchPublications(() => newest, fetchAds);

    const checkAdmin = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user) {
        const { data } = await supabase
          .from("user_roles")
          .select("role")
          .eq("user_id", session.user.id)
          .eq("role", "admin");
        setIsAdmin(!!(data && data.length > 0));
      }
    };
    checkAdmin();
    const { data: { subscription } } = supabase.auth.onAuthStateChange(() => {
      checkAdmin();
    });
    return () => { cancelled = true; unwatch(); subscription.unsubscribe(); };
  }, [cachedAds]);

  const fetchAds = async () => {
    const { data } = await publicSupabase
      .from("ads")
      .select("id, title, description, image_url, additional_image_urls, badge, cashback, category, created_at, approved_at, view_count, favorite_count, contact_phone, location, verified_member, slug")
      .eq("status", "approved")
      .order("approved_at", { ascending: false, nullsFirst: false });
    if (data) setDbAds(data as any);
  };

  const handleDeleteAd = async (ad: AdType) => {
    if (!ad.dbId) return;
    if (!confirm("Are you sure you want to delete this ad?")) return;
    const { error } = await supabase.from("ads").delete().eq("id", ad.dbId);
    if (error) {
      toast.error("Failed to delete ad");
    } else {
      toast.success("Ad deleted");
      fetchAds();
    }
  };

  const dbAdCards: AdType[] = useMemo(() => dbAds.map((ad, idx) => ({
    id: 1000 + idx,
    dbId: ad.id,
    title: ad.title,
    description: ad.description,
    image: ad.image_url || "https://images.unsplash.com/photo-1506744038136-46273834b3fb?w=300&h=200&fit=crop",
    badge: (ad.badge || "nra") as "super" | "vip" | "nra",
    cashback: ad.cashback || false,
    likes: String(ad.favorite_count || 0),
    views: String(ad.view_count || 0),
    timeAgo: getTimeAgo(ad.approved_at || ad.created_at),
    category: ad.category,
    contact_phone: ad.contact_phone || undefined,
    additionalImages: ad.additional_image_urls || [],
    location: ad.location || undefined,
    verified_member: ad.verified_member || false,
    slug: ad.slug || undefined,
  })), [dbAds]);

  const allAds = dbAdCards;
  const filteredAds = useMemo(() => allAds.filter((ad) => {
    if (selectedCategory && ad.category !== selectedCategory) return false;
    if (selectedDistrict && (ad as any).location !== selectedDistrict) return false;
    if (deferredQuery) {
      const q = deferredQuery;
      if (!ad.title.toLowerCase().includes(q) && !ad.description.toLowerCase().includes(q)) return false;
    }
    return true;
  }), [allAds, selectedCategory, selectedDistrict, deferredQuery]);

  const filtering = Boolean(selectedCategory || selectedDistrict || deferredQuery);
  const totalPages = Math.ceil(filteredAds.length / PAGE_SIZE);
  const paginatedAds = filteredAds.slice((currentPage - 1) * PAGE_SIZE, currentPage * PAGE_SIZE);

  useEffect(() => {
    if (catalogReady && filtering && totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [catalogReady, filtering, totalPages, currentPage]);

  // Scroll to ad grid area when page changes
  const adGridRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    try { sessionStorage.setItem("indexCurrentPage", String(currentPage)); } catch { /* Storage may be disabled. */ }
    if (isInitialPageRender.current) {
      isInitialPageRender.current = false;
      return;
    }
    if (adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [currentPage]);

  // Reset page and scroll to ad grid when filters change
  const isInitialFilterRender = useRef(true);
  useEffect(() => {
    if (isInitialFilterRender.current) {
      isInitialFilterRender.current = false;
      return;
    }
    if (currentPage !== 1) setCurrentPage(1);
    if (adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [selectedCategory, selectedDistrict, searchQuery]);

  // Save scroll position before leaving and restore on return
  useEffect(() => {
    const handleSave = () => {
      try { sessionStorage.setItem("indexScrollY", String(window.scrollY)); } catch { /* Storage may be disabled. */ }
    };
    window.addEventListener("pagehide", handleSave);
    window.addEventListener("beforeunload", handleSave);
    return () => {
      handleSave();
      window.removeEventListener("pagehide", handleSave);
      window.removeEventListener("beforeunload", handleSave);
    };
  }, []);

  // Restore scroll position once ads are rendered
  const didRestoreScroll = useRef(false);
  useLayoutEffect(() => {
    if (didRestoreScroll.current) return;
    if (loading || dbAds.length === 0) return;
    let saved: string | null;
    try { saved = sessionStorage.getItem("indexScrollY"); } catch { return; }
    if (saved) {
      const y = parseInt(saved, 10);
      if (!isNaN(y) && y > 0) {
        window.scrollTo({ top: y, behavior: "auto" });
      }
    }
    didRestoreScroll.current = true;
  }, [loading, dbAds.length]);


  const handleAdClick = (ad: AdType) => {
    // If ad has a slug, the AdCard <Link> already navigates — don't push twice.
    if (ad.slug) return;
    setSelectedAd(ad);
    setModalOpen(true);
  };

  const { activeDistricts, activeCategories, localGroups } = useMemo(() => {
    const counts = new Map<string, number>();
    for (const ad of dbAds) {
      for (const key of [ad.category, ad.location, ad.location + "/" + ad.category]) {
        if (key) counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    const activeDistricts = districts.filter((d) => counts.has(d));
    const activeCategories = Object.keys(categorySlugMap).filter((c) => counts.has(c));
    const localGroups = activeDistricts.flatMap((d) => activeCategories.flatMap((c) =>
      (counts.get(d + "/" + c) || 0) >= MIN_LOCAL_LISTINGS ? [{ district: d, category: c }] : []));
    return { activeDistricts, activeCategories, localGroups };
  }, [dbAds]);

  if (!pageFrom(searchParams) || (catalogReady && !filtering && currentPage > Math.max(1, totalPages))) {
    return <NotFound />;
  }
  const meta = listingMeta(null, null, currentPage);
  const schemas = collectionSchemas(meta, paginatedAds, currentPage, null, null, getAdultBaseUrl() || MAIN_SITE_URL);

  return (
    <div className="min-h-screen bg-background">
      <PageSeo {...meta} schemas={schemas} />

      <Navbar />
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-3 sm:py-4">
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4">
          <div className="hidden md:block">
            <Sidebar
              selectedCategory={selectedCategory}
              onCategorySelect={setSelectedCategory}
              selectedDistrict={selectedDistrict}
              onDistrictSelect={setSelectedDistrict}
              searchQuery={searchQuery}
              onSearchChange={setSearchQuery}
            />
          </div>
          <main className="flex-1 min-w-0">
            <HeroBanner />
            <div className="md:hidden mb-3">
              <Sidebar
                selectedCategory={selectedCategory}
                onCategorySelect={setSelectedCategory}
                selectedDistrict={selectedDistrict}
                onDistrictSelect={setSelectedDistrict}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
              />
            </div>

            {(selectedCategory || selectedDistrict) && (
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                {selectedCategory && (
                  <span className="text-sm font-medium text-foreground">
                    Category: <span className="text-primary">{selectedCategory}</span>
                  </span>
                )}
                {selectedDistrict && (
                  <span className="text-sm font-medium text-foreground">
                    District: <span className="text-primary">{selectedDistrict}</span>
                  </span>
                )}
                <button
                  onClick={() => { setSelectedCategory(null); setSelectedDistrict(null); }}
                  className="text-xs text-muted-foreground hover:text-foreground underline"
                >
                  Clear Filters
                </button>
              </div>
            )}

            <div ref={adGridRef} className="bg-card/50 rounded-lg shadow-[0_4px_24px_-6px_hsl(354_80%_55%/0.12),0_2px_8px_-2px_hsl(0_0%_0%/0.08)]" style={{ borderImage: 'linear-gradient(135deg, hsl(354, 80%, 55%) 0%, hsl(280, 85%, 55%) 100%)', borderImageSlice: 1 }}>
              {totalPages > 1 && (
                <p className="text-center text-xs text-muted-foreground pt-2">Page {currentPage} of {totalPages}</p>
              )}
              {loading || (!catalogReady && !catalogError && currentPage > 1) ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-3 sm:p-4">
                  {Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className="rounded-lg bg-muted animate-pulse h-48" />
                  ))}
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4 p-3 sm:p-4">
                {paginatedAds.map((ad) => (
                  <AdCard
                    key={`${ad.category}-${ad.id}`}
                    ad={ad}
                    onClick={() => handleAdClick(ad)}
                    isAdmin={isAdmin}
                    onDelete={handleDeleteAd}
                  />
                ))}
                </div>
              )}
            </div>

            {catalogError && <p className="p-4 text-center" role="alert">Could not refresh listings. <button className="underline" onClick={() => window.location.reload()}>Try again</button></p>}
            {catalogReady && filteredAds.length === 0 && (
              <div className="text-center py-12 text-muted-foreground">
                No ads match your search. Try a different district or category.
              </div>
            )}

            <SeoPagination currentPage={currentPage} totalPages={totalPages} />

            <footer className="mt-10 border-t border-border pt-6 pb-4 text-muted-foreground text-sm leading-relaxed space-y-5">
              <div>
                <h2 className="font-semibold text-foreground mb-2">Browse Sri Lanka ads by category</h2>
                <div className="flex flex-wrap gap-2">
                  {activeCategories.map((c) => (
                    <Link key={c} to={getCategoryUrl(c)} className="px-3 py-2 rounded bg-muted hover:text-primary">
                      {c === "Rooms" ? "Rooms for rent" : c === "Marriage Proposals" ? c : c + " ads"}
                    </Link>
                  ))}
                </div>
              </div>
              {activeDistricts.length > 0 && (
                <div>
                  <h2 className="font-semibold text-foreground mb-2">Districts with current listings</h2>
                  <div className="flex flex-wrap gap-2">
                    {activeDistricts.map((d) => (
                      <Link key={d} to={getDistrictUrl(d)} className="px-3 py-2 rounded bg-muted hover:text-primary">{d}</Link>
                    ))}
                    {localGroups.map(({ district, category }) => (
                      <Link key={district + category} to={getDistrictCategoryUrl(district, category)}
                        className="px-3 py-2 rounded bg-muted hover:text-primary">{category} in {district}</Link>
                    ))}
                  </div>
                </div>
              )}
              <div>
                <h2 className="font-semibold text-foreground mb-1">How to post a free ad</h2>
                <p>Choose a category and district, add a clear title and your own photos, then submit your ad for review.
                  {" "}<Link to="/posting-rules" className="underline">Read the posting rules</Link> or{" "}
                  <Link to="/post-ad" className="underline">post an ad</Link>.</p>
              </div>
              <nav aria-label="Help and information" className="flex flex-wrap gap-x-4 gap-y-2">
                <Link to="/safety-tips">Safety tips</Link>
                <Link to="/blog">Blog</Link>
                <Link to="/about">About Ads SL</Link>
                <Link to="/contact">Contact us</Link>
                <Link to="/privacy">Privacy policy</Link>
                <Link to="/terms">Terms</Link>
              </nav>

              <div className="pt-4 border-t border-border flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] text-muted-foreground">
                  Site not loading right? Clear your browser cache. Shortcut: Ctrl+Shift+F
                </span>
                <ClearCacheButton />
              </div>
            </footer>
          </main>
        </div>
      </div>

      <AdDetailModal
        ad={selectedAd}
        open={modalOpen}
        onClose={() => setModalOpen(false)}
      />
    </div>
  );
};

function getTimeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  return `${days}d ago`;
}

export default Index;
