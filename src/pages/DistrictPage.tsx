import { useParams } from "react-router-dom";
import Directory from "@/components/Directory";
import { districts } from "@/data/districts";
import { districtFromSlug } from "@/lib/seo";
import { cityFromSlug } from "@/lib/localPages";
import NotFound from "./NotFound";

export default function DistrictPage() {
  const { district: slug, city: citySlug } = useParams();
  const district = districtFromSlug(slug || "", districts);
  if (!district) return <NotFound />;
  const city = citySlug && cityFromSlug(district, citySlug);
  if (citySlug && !city) return <NotFound />;
  return <Directory key={[district, city].join("/")} district={district} cityName={city} />;
}
