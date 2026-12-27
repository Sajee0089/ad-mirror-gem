import { homeSearch } from "@/lib/homeSearch";
import { loadBatch } from "@/lib/homeFeed";
import { homePageSize } from "@/lib/publicListings";
import { matchesSearch } from "@/lib/cities";
import Navbar from "@/components/Navbar";
import HeroBanner from "@/components/HeroBanner";
import Sidebar from "@/components/Sidebar";
import AdCard from "@/components/AdCard";
import type { AdType } from "@/components/AdCard";
import AdDetailModal from "@/components/AdDetailModal";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { districts } from "@/data/districts";
import { getDistrictUrl, getCategoryUrl, categorySlugMap, getAdUrl, SITE_URL } from "@/lib/seo";
import PageSeo from "@/components/PageSeo";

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
  price_lkr: number | null;
  favorite_count: number;
  contact_phone: string | null;
  location: string | null;
  city: string | null;
  verified_member: boolean;
  slug: string | null;
};

const Index = () => {
  const [cachedAds] = useState(() => {
    if (typeof window === "undefined") return null;
    try {
      const raw = sessionStorage.getItem("indexAdsCacheCityV1");
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed as DbAd[];
    } catch {}
    return null;
  });

  const [attempt, setAttempt] = useState(0);
  const [loadFailed, setLoadFailed] = useState(false);
  const [userId, setUserId] = useState<string | null>(null);
  const [dbAds, setDbAds] = useState<DbAd[]>(cachedAds || []);
  const [loading, setLoading] = useState(!cachedAds);
  const [selectedAd, setSelectedAd] = useState<AdType | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string | null>(null);
  const [selectedCity, setSelectedCity] = useState("");
  const [selectedDistrict, setSelectedDistrict] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [isAdmin, setIsAdmin] = useState(false);
  const [currentPage, setCurrentPage] = useState(() => {
    if (typeof window === "undefined") return 1;
    try {
      const saved = Number(sessionStorage.getItem("indexCurrentPage"));
      return Number.isSafeInteger(saved) && saved > 0 ? saved : 1;
    } catch { return 1; }
  });

  const choosingDistrict = useRef(false);
  const selectDistrict = (district: string | null) => {
    choosingDistrict.current = !!district;
    setSelectedDistrict(district);
    setSelectedCity("");
    setCurrentPage(1);
  };

  const isInitialPageRender = useRef(true);
  const ADS_PER_PAGE = homePageSize;

  useEffect(() => {
    const controller = new AbortController();
    const { signal } = controller;
    const refresh = async () => {
      setLoadFailed(false);
      try {
        const first: DbAd[] = await loadBatch("first", signal);
        if (signal.aborted) return;
        if (!cachedAds && attempt === 0 && first.length) {
          setDbAds(first);
          setLoading(false);
        }
        const more: DbAd[] = first.length === homePageSize ? await loadBatch("more", signal) : [];
        if (signal.aborted) return;
        const ads = Array.from(new Map([...first, ...more].map(ad => [ad.id, ad])).values());
        setDbAds(ads);
        setCurrentPage(page => page > Math.ceil(ads.length / homePageSize) ? 1 : page);
        try {
          sessionStorage.setItem("indexAdsCacheCityV1", JSON.stringify(ads.slice(0, 300)));
        } catch { /* Storage may be unavailable or full. */ }
      } catch {
        if (!signal.aborted) setLoadFailed(true);
      } finally {
        if (!signal.aborted) setLoading(false);
      }
    };
    void refresh();
    return () => controller.abort();
  }, [attempt, cachedAds]);

  // Public cards must not wait for a session refresh or an admin lookup.
  useEffect(() => {
    const { data: { subscription } } = supabase.auth.onAuthStateChange((_, session) => {
      setUserId(session?.user.id ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  useEffect(() => {
    let active = true;
    setIsAdmin(false);
    if (userId) {
      supabase.from("user_roles").select("role").eq("user_id", userId).eq("role", "admin")
        .then(({ data }) => { if (active) setIsAdmin(!!data?.length); });
    }
    return () => { active = false; };
  }, [userId]);

  const handleDeleteAd = async (ad: AdType) => {
    if (!ad.dbId) return;
    if (!confirm("Are you sure you want to delete this ad?")) return;
    const { error } = await supabase.from("ads").delete().eq("id", ad.dbId);
    if (error) toast.error("Failed to delete ad");
    else { toast.success("Ad deleted"); setDbAds(ads => ads.filter(item => item.id !== ad.dbId)); setAttempt(n => n + 1); }
  };

  const dbAdCards: AdType[] = dbAds.map((ad, idx) => ({
    id: 1000 + idx,
    dbId: ad.id,
    price_lkr: ad.price_lkr,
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
    city: ad.city || undefined,
    verified_member: ad.verified_member || false,
    slug: ad.slug || undefined
  }));

  const filteredAds = dbAdCards.filter((ad) => {
    if (selectedCategory && ad.category !== selectedCategory) return false;
    return matchesSearch(ad, selectedDistrict, selectedCity, searchQuery);
  });

  const totalPages = Math.ceil(filteredAds.length / ADS_PER_PAGE);
  // While the remaining pages load, never slice beyond the available cards.
  const visiblePage = currentPage > totalPages ? 1 : currentPage;
  const paginatedAds = filteredAds.slice((visiblePage - 1) * ADS_PER_PAGE, visiblePage * ADS_PER_PAGE);
  const adGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    try { sessionStorage.setItem("indexCurrentPage", String(currentPage)); } catch { /* Optional */ }
    if (isInitialPageRender.current) { isInitialPageRender.current = false; return; }
    if (!choosingDistrict.current && adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [currentPage]);

  const isInitialFilterRender = useRef(true);
  useEffect(() => {
    if (isInitialFilterRender.current) { isInitialFilterRender.current = false; return; }
    if (choosingDistrict.current) {
      choosingDistrict.current = false;
      return;
    }
    setCurrentPage(1);
    if (adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [selectedCategory, selectedDistrict, selectedCity, searchQuery]);

  useEffect(() => {
    const handleSave = () => {
      try { sessionStorage.setItem("indexScrollY", String(window.scrollY)); } catch { /* Optional */ }
    };
    window.addEventListener("pagehide", handleSave);
    window.addEventListener("beforeunload", handleSave);
    return () => {
      handleSave();
      window.removeEventListener("pagehide", handleSave);
      window.removeEventListener("beforeunload", handleSave);
    };
  }, []);

  const didRestoreScroll = useRef(false);
  useLayoutEffect(() => {
    if (didRestoreScroll.current) return;
    if (loading || dbAds.length === 0) return;
    let saved: string | null;
    try { saved = sessionStorage.getItem("indexScrollY"); } catch { return; }
    if (saved) {
      const y = parseInt(saved, 10);
      if (!isNaN(y) && y > 0) window.scrollTo({ top: y, behavior: "auto" });
    }
    didRestoreScroll.current = true;
  }, [loading, dbAds.length]);

  const handleAdClick = (ad: AdType) => { if (ad.slug) return; setSelectedAd(ad); setModalOpen(true); };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) { for (let i = 1; i <= totalPages; i++) pages.push(i); } 
    else {
      pages.push(1);
      if (currentPage > 3) pages.push("...");
      for (let i = Math.max(2, currentPage - 1); i <= Math.min(totalPages - 1, currentPage + 1); i++) pages.push(i);
      if (currentPage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  return (
    <div className="min-h-screen bg-background">
      <PageSeo
        title={homeSearch.title}
        description={homeSearch.description}
        canonical={homeSearch.schema.url}
        schema={homeSearch.schema}
        ogImage={homeSearch.image}
        ogWidth="1024"
        ogHeight="938"
      />
      <Navbar />
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-3 sm:py-4">
        <div className="flex flex-col md:flex-row gap-3 sm:gap-4">
          <div className="hidden md:block"><Sidebar selectedCategory={selectedCategory} onCategorySelect={setSelectedCategory} selectedDistrict={selectedDistrict} onDistrictSelect={selectDistrict} selectedCity={selectedCity} onCitySelect={setSelectedCity} searchQuery={searchQuery} onSearchChange={setSearchQuery} /></div>
          <main className="flex-1 min-w-0">
            <HeroBanner />
            <div className="md:hidden mb-3"><Sidebar selectedCategory={selectedCategory} onCategorySelect={setSelectedCategory} selectedDistrict={selectedDistrict} onDistrictSelect={selectDistrict} selectedCity={selectedCity} onCitySelect={setSelectedCity} searchQuery={searchQuery} onSearchChange={setSearchQuery} /></div>
            {(selectedCategory || selectedDistrict) && (
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                {selectedCategory && <span className="text-sm">Category: <span className="text-primary">{selectedCategory}</span></span>}
                {selectedDistrict && <span className="text-sm">District: <span className="text-primary">{selectedDistrict}{selectedCity && " / " + selectedCity}</span></span>}
                <button onClick={() => { setSelectedCategory(null); selectDistrict(null); }} className="text-xs text-muted-foreground underline">Clear Filters</button>
              </div>
            )}
            <div ref={adGridRef} className="bg-card/50 rounded-lg shadow-sm" style={{ border: '1px solid #e2e8f0' }}>
              {loadFailed && (
                <div role="status" className="flex flex-wrap items-center justify-center gap-3 p-4 text-sm">
                  {dbAds.length ? "Some listings could not be refreshed." : "We couldn’t load the ads. Please try again."}
                  <Button size="sm" variant="outline" onClick={() => {
                    setLoading(!dbAds.length);
                    setAttempt(n => n + 1);
                  }}>Retry</Button>
                </div>
              )}
              {loading ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="rounded-lg bg-muted animate-pulse h-48" />)}</div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 p-3">
                  {paginatedAds.map((ad) => <AdCard key={`${ad.category}-${ad.dbId}`} ad={ad} onClick={() => handleAdClick(ad)} isAdmin={isAdmin} onDelete={handleDeleteAd} />)}
                </div>
              )}
              {filteredAds.length === 0 && !loading && !loadFailed && <div className="text-center py-12">No ads found.</div>}
              {totalPages > 1 && (
                <div className="flex justify-center gap-1.5 mt-6 pb-4">
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.max(1, p - 1))} disabled={currentPage === 1}>Prev</Button>
                  {getPageNumbers().map((p, i) => typeof p === "string" ? <span key={i} className="px-2">...</span> : <Button key={p} variant={currentPage === p ? "default" : "outline"} size="sm" onClick={() => setCurrentPage(p as number)}>{p}</Button>)}
                  <Button variant="outline" size="sm" onClick={() => setCurrentPage(p => Math.min(totalPages, p + 1))} disabled={currentPage === totalPages}>Next</Button>
                </div>
              )}
            </div>
            <section className="mt-6 mb-4 border-t pt-4" aria-labelledby="directory-help">
              <h2 id="directory-help" className="text-lg font-semibold">{homeSearch.relatedHeading}</h2>
              <p className="mt-2 text-sm text-muted-foreground">{homeSearch.intro}</p>
              <ul className="mt-3 space-y-2 text-sm">
                {homeSearch.related.map(([path, label]) => (
                  <li key={path}><Link className="text-primary hover:underline" to={path}>{label}</Link></li>
                ))}
              </ul>
            </section>
          </main>
        </div>
      </div>
      {selectedAd && <AdDetailModal open={modalOpen} onClose={() => setModalOpen(false)} ad={selectedAd} />}
    </div>
  );
};

export default Index;
