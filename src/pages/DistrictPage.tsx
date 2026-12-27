import { useParams } from "react-router-dom";
import Directory from "@/components/Directory";
import { districts } from "@/data/districts";
import { districtFromSlug } from "@/lib/seo";
import NotFound from "./NotFound";

export default function DistrictPage() {
  const { district: slug } = useParams();
  const district = districtFromSlug(slug || "", districts);
  return district ? <Directory key={district} district={district} /> : <NotFound />;
}
