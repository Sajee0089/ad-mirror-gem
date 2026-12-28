import { useState } from "react";
import { Link } from "react-router-dom";
import { ChevronLeft, ChevronRight, MapPin, Tag } from "lucide-react";
import { asCard, type DbAd } from "@/lib/adCards";
import { collectionSchema, directoryInfo } from "@/lib/searchContent";
import { SITE_URL } from "@/lib/seo";
import { homePageSize } from "@/lib/publicListings";
import { LoadError, usePublicResults } from "./PublicResults";
import PageSeo from "./PageSeo";
import CitySelect from "./CitySelect";
import Navbar from "./Navbar";
import AdCard from "./AdCard";
import { Button } from "./ui/button";

export default function Directory({ category, district, cityName }: { category?: string; district?: string; cityName?: string }) {
  const filters: Record<string, string> = {};
  if (category) filters.category = category;
  if (district) filters.district = district;
  const { data: allAds = [], isLoading: loading, isError, refetch } = usePublicResults<DbAd>("directory", filters);
  const [filterCity, setCity] = useState("");
  const city = cityName || filterCity;
  const [page, setCurrentPage] = useState(1);
  const ads = city ? allAds.filter(ad => ad.city === city) : allAds;
  const totalPages = Math.ceil(ads.length / homePageSize);
  const currentPage = page > totalPages ? 1 : page;
  const offset = (currentPage - 1) * homePageSize;
  const adCards = ads.slice(offset, offset + homePageSize).map(asCard);
  const info = directoryInfo(category, district, allAds, cityName);
  const schema = collectionSchema(info.path, info, ads.slice(offset, offset + homePageSize), "ad", info.trail);
  const Icon = district ? MapPin : Tag;
  const changePage = (next: number) => {
    setCurrentPage(next);
    window.scrollTo(0, 0);
  };

  return (
    <div className="min-h-screen bg-background">
      <PageSeo title={info.title} description={info.description} canonical={SITE_URL + info.path}
        noIndex={!isError && !loading && (!allAds.length || info.noIndex)} schema={schema} />
      <Navbar />
      <main className="max-w-5xl mx-auto px-4 py-6">
        <nav className="flex items-center flex-wrap gap-1 text-sm text-muted-foreground mb-4" aria-label="Breadcrumb">
          <Link to="/" className="hover:underline">Home</Link>
          {info.trail.map(([path, label]) => (
            <span key={path} className="flex items-center gap-1">
              <ChevronRight className="w-3 h-3" /><Link to={path} className="hover:underline">{label}</Link>
            </span>
          ))}
          <ChevronRight className="w-3 h-3" />
          <span aria-current="page">{category || cityName || district}</span>
        </nav>
        <div className="flex items-center gap-2 mb-2">
          <Icon className="w-6 h-6 shrink-0 text-primary" />
          <h1 className="text-2xl sm:text-3xl font-bold">{info.h1}</h1>
        </div>
        {!loading && !isError && allAds.length > 0 && (
          <p className="text-sm text-muted-foreground mb-4" role="status">
            {filterCity ? ads.length + (ads.length === 1 ? " listing" : " listings") + " in " + city : info.intro}
          </p>
        )}
        {[...(info.groups || []), { heading: info.relatedHeading, links: info.related }].map(({ heading, links }) => links.length > 0 && (
          <nav key={heading} className="mb-5" aria-label={heading}>
            <h2 className="text-sm font-medium mb-2">{heading}</h2>
            <div className="flex flex-wrap gap-2">
              {links.map(([path, label]) => (
                <Link key={path} to={path} className="text-sm px-3 py-2 rounded-full bg-secondary hover:underline">{label}</Link>
              ))}
            </div>
          </nav>
        ))}

        {district && !cityName && (
          <div className="mb-4 max-w-sm">
            <CitySelect district={district} value={city} onChange={next => { setCity(next); setCurrentPage(1); }} />
          </div>
        )}
        {isError ? <LoadError retry={refetch} /> : loading ? (
          <p className="text-center text-muted-foreground py-12">Loading...</p>
        ) : ads.length === 0 ? (
          <p className="text-center text-muted-foreground py-12">No matching ads in {city || district || "Sri Lanka"}.</p>
        ) : (
          <>
            {totalPages > 1 && (
              <p className="text-sm text-muted-foreground mb-3">Page {currentPage} of {totalPages}</p>
            )}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
              {adCards.map((ad) => (
                <AdCard key={ad.dbId} ad={ad} />
              ))}
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-center gap-2 mt-6">
                <Button variant="outline" size="sm" onClick={() => changePage(currentPage - 1)} disabled={currentPage === 1}>
                  <ChevronLeft className="w-4 h-4" /> Prev
                </Button>
                <span className="text-sm text-muted-foreground">Page {currentPage} of {totalPages}</span>
                <Button variant="outline" size="sm" onClick={() => changePage(currentPage + 1)} disabled={currentPage === totalPages}>
                  Next <ChevronRight className="w-4 h-4" />
                </Button>
              </div>
            )}
          </>
        )}

        <section className="border-t pt-5 mt-8 text-sm">
          <h2 className="text-lg font-semibold mb-2">How to compare listings</h2>
          {district && !cityName && <p className="mb-2">Choose All cities to include ads that only specify {district} district.</p>}
          {cityName && <p className="mb-2">Only ads listed in {cityName} appear here. Choose all ads in {district} to include nearby areas.</p>}
          <p>Check the date, location and price. Confirm the full cost with the advertiser before making a payment.</p>
          <p className="mt-3 flex flex-wrap gap-4">
            <Link className="underline" to="/">Browse all ads</Link>
            <Link className="underline" to="/blogs">Read the guides</Link>
            <Link className="underline" to="/contact">Report a listing</Link>
          </p>
        </section>
      </main>
    </div>
  );
}
