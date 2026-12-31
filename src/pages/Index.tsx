import { asCard, type DbAd } from "@/lib/adCards";
import { SITE_URL } from "@/lib/catalog";
import { homeSearch } from "@/lib/homeSearch";
import { initialCards, loadBatch } from "@/lib/homeFeed";
import { homeDirectory } from "@/lib/localPages";
import { homePageSize } from "@/lib/publicListings";
import { matchesSearch } from "@/lib/cities";
import Languages from "@/components/Languages";
import Navbar from "@/components/Navbar";
import HeroBanner from "@/components/HeroBanner";
import Sidebar from "@/components/Sidebar";
import AdCard from "@/components/AdCard";
import type { AdType } from "@/components/AdCard";
import AdDetailModal from "@/components/AdDetailModal";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link, useNavigate, useNavigationType, useParams } from "react-router-dom";
import { browseSize, pageInfo, pagePath, validPage } from "@/lib/browse";
import NotFound from "./NotFound";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import PageSeo from "@/components/PageSeo";

const Index = () => {
  const { number } = useParams();
  const navigate = useNavigate();
  const navType = useNavigationType();
  const requested = number ? Number(number) : 1;
  const [ready, setReady] = useState(false);
  const [cachedAds] = useState(() => {
    if (typeof window === "undefined") return null;
    const preview = initialCards(document);
    try {
      // Keep later pages intact when returning from a listing.
      if (preview && navType !== "POP") return preview;
      const raw = sessionStorage.getItem("indexAdsCacheCityV1");
      if (!raw) return preview;
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0 && (!preview || Number(sessionStorage.getItem("indexScrollY")) > 0)) return parsed as DbAd[];
    } catch { /* Storage may be unavailable or full. */ }
    return preview;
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
  const [filteredPage, setFilteredPage] = useState(1);
  const filtering = !!(selectedCategory || selectedCity || selectedDistrict || searchQuery.trim());
  const currentPage = filtering ? filteredPage : requested;
  const ADS_PER_PAGE = filtering ? homePageSize : browseSize;

  const choosingDistrict = useRef(false);
  const selectDistrict = (district: string | null) => {
    choosingDistrict.current = !!district;
    setSelectedDistrict(district);
    setSelectedCity("");
    setFilteredPage(1);
  };

  const isInitialPageRender = useRef(true);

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
        setReady(true);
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

  const dbAdCards = dbAds.map(asCard);
  const directory = homeDirectory(dbAds);

  const filteredAds = dbAdCards.filter((ad) => {
    if (selectedCategory && ad.category !== selectedCategory) return false;
    return matchesSearch(ad, selectedDistrict, selectedCity, searchQuery);
  });

  const totalPages = Math.ceil(filteredAds.length / ADS_PER_PAGE);
  const visiblePage = filtering && currentPage > totalPages ? 1 : currentPage;
  const waitingForPage = !filtering && requested > 1 && requested > totalPages && !ready && !loadFailed;
  const paginatedAds = filteredAds.slice((visiblePage - 1) * ADS_PER_PAGE, visiblePage * ADS_PER_PAGE);
  const adGridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (isInitialPageRender.current) { isInitialPageRender.current = false; return; }
    if (!choosingDistrict.current && adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [currentPage]);

  useEffect(() => {
    if (filtering && number) navigate("/", { replace: true });
  }, [filtering, number, navigate]);

  const isInitialFilterRender = useRef(true);
  useEffect(() => {
    if (isInitialFilterRender.current) { isInitialFilterRender.current = false; return; }
    if (choosingDistrict.current) {
      choosingDistrict.current = false;
      return;
    }
    setFilteredPage(1);
    if (adGridRef.current) {
      const offset = adGridRef.current.getBoundingClientRect().top + window.scrollY - 80;
      window.scrollTo({ top: offset, behavior: "smooth" });
    }
  }, [selectedCategory, selectedDistrict, selectedCity, searchQuery]);

  // Save before the next route resets the scroll position or removes the list.
  useLayoutEffect(() => {
    const handleSave = () => {
      try {
        sessionStorage.setItem("indexScrollY", String(window.scrollY));
        sessionStorage.setItem("indexScrollPage", pagePath(requested));
      } catch { /* Optional */ }
    };
    window.addEventListener("pagehide", handleSave);
    window.addEventListener("beforeunload", handleSave);
    return () => {
      handleSave();
      window.removeEventListener("pagehide", handleSave);
      window.removeEventListener("beforeunload", handleSave);
    };
  }, [requested]);

  const didRestoreScroll = useRef(false);
  useLayoutEffect(() => {
    if (didRestoreScroll.current) return;
    if (loading || waitingForPage || dbAds.length === 0) return;
    if (navType !== "POP") { didRestoreScroll.current = true; return; }
    let saved: string | null = null;
    try {
      if (sessionStorage.getItem("indexScrollPage") === pagePath(requested)) saved = sessionStorage.getItem("indexScrollY");
    } catch { return; }
    if (saved) {
      const y = parseInt(saved, 10);
      if (!isNaN(y) && y > 0) window.scrollTo({ top: y, behavior: "auto" });
    }
    didRestoreScroll.current = true;
  }, [loading, dbAds.length, waitingForPage, navType, requested]);

  const handleAdClick = (ad: AdType) => { if (ad.slug) return; setSelectedAd(ad); setModalOpen(true); };

  const getPageNumbers = () => {
    const pages: (number | string)[] = [];
    if (totalPages <= 5) { for (let i = 1; i <= totalPages; i++) pages.push(i); } 
    else {
      pages.push(1);
      if (visiblePage > 3) pages.push("...");
      for (let i = Math.max(2, visiblePage - 1); i <= Math.min(totalPages - 1, visiblePage + 1); i++) pages.push(i);
      if (visiblePage < totalPages - 2) pages.push("...");
      pages.push(totalPages);
    }
    return pages;
  };

  if (number && (!validPage(number) || (!filtering && ready && requested > totalPages))) return <NotFound />;
  const meta = !filtering && number ? pageInfo(requested, paginatedAds) : homeSearch;
  const pageControl = (target: number, label: string, key: string) => {
    const current = target === visiblePage;
    const disabled = target < 1 || target > totalPages;
    const variant = current ? "default" : "outline";
    if (!filtering && !disabled && !current) return (
      <Button asChild key={key} size="sm" variant="outline">
        <Link to={pagePath(target)} aria-label={String(target) === label ? "Page " + target : label}>{label}</Link>
      </Button>
    );
    return <Button key={key} size="sm" variant={variant} disabled={disabled}
      aria-current={current ? "page" : undefined} onClick={() => filtering && setFilteredPage(target)}>{label}</Button>;
  };

  return (
    <div className="min-h-screen bg-background">
      <PageSeo
        title={meta.title}
        description={meta.description}
        canonical={SITE_URL + meta.path}
        schema={meta.schema}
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
            <div className="mb-2 flex flex-wrap items-center justify-between gap-x-3">
              <h1 className="text-lg font-semibold sm:text-xl">{meta.h1}</h1>
              <Languages />
            </div>
            {(selectedCategory || selectedDistrict) && (
              <div className="flex items-center gap-2 mb-4 flex-wrap">
                {selectedCategory && <span className="text-sm">Category: <span className="text-primary">{selectedCategory}</span></span>}
                {selectedDistrict && <span className="text-sm">District: <span className="text-primary">{selectedDistrict}{selectedCity && " / " + selectedCity}</span></span>}
                <button onClick={() => { setSelectedCategory(null); selectDistrict(null); setSearchQuery(""); }} className="text-xs text-muted-foreground underline">Clear Filters</button>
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
              {loading || waitingForPage ? (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-3">{Array.from({ length: 6 }).map((_, i) => <div key={i} className="rounded-lg bg-muted animate-pulse h-48" />)}</div>
              ) : (
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-3 p-3">
                  {paginatedAds.map((ad, i) => <AdCard priority={i === 0} key={`${ad.category}-${ad.dbId}`} ad={ad} onClick={() => handleAdClick(ad)} isAdmin={isAdmin} onDelete={handleDeleteAd} />)}
                </div>
              )}
              {filteredAds.length === 0 && !loading && !loadFailed && <div className="text-center py-12">No ads found.</div>}
              {totalPages > 1 && !waitingForPage && (
                <nav className="flex flex-wrap justify-center gap-1.5 mt-6 pb-4" aria-label="Listing pages">
                  {pageControl(visiblePage - 1, "Prev", "prev")}
                  {getPageNumbers().map((p, i) => typeof p === "string" ? <span key={"gap-" + i} className="px-2">…</span> : pageControl(p, String(p), "number-" + p))}
                  {pageControl(visiblePage + 1, "Next", "next")}
                </nav>
              )}
            </div>
            {dbAds.length > 0 && (
              <nav className="mt-6 border-t pt-4" aria-label="Browse current listings">
                {directory.map(({ heading, links }) => (
                  <div key={heading} className="mb-4">
                    <h2 className="text-lg font-semibold mb-2">{heading}</h2>
                    <ul className="flex flex-wrap gap-2 text-sm">
                      {links.map(([path, name]) => (
                        <li key={path}>
                          <Link className="block rounded-md bg-secondary px-3 py-2 hover:underline" to={path}>{name}</Link>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </nav>
            )}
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
