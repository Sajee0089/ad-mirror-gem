import { useParams } from "react-router-dom";
import Directory from "@/components/Directory";
import { districts } from "@/data/districts";
import { categoryFromSlug, districtFromSlug } from "@/lib/seo";
import NotFound from "./NotFound";

export default function CategoryPage() {
  const { category: slug, district: area } = useParams();
  const district = area ? districtFromSlug(area, districts) : undefined;
  if (!slug || !Object.hasOwn(categoryFromSlug, slug) || (area && !district)) return <NotFound />;
  return <Directory key={[area, slug].join("/")} category={categoryFromSlug[slug]} district={district || undefined} />;
}
