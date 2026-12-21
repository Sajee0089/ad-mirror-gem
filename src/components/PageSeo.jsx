// src/components/PageSeo.jsx
import { Helmet } from 'react-helmet-async';
import { DEFAULT_IMAGE, INDEX_ROBOTS } from '@/lib/searchPages';

export default function PageSeo({
  title,
  description,
  canonical,
  ogImage = DEFAULT_IMAGE,
  ogType = 'website',
  noIndex = false,
  isAdult = false,
  schema = null,
  schemas = null,
}) {
  // Normalize canonical URL
  const safeCanonical = canonical
    .replace('http://', 'https://')
    .replace('https://ads-sl.com/', 'https://www.ads-sl.com/')
    .replace('https://ads-sl.com', 'https://www.ads-sl.com');

  const schemaList = Array.isArray(schemas)
    ? schemas.filter(Boolean)
    : schema
      ? [schema]
      : [];

  return (
    <Helmet>
      {/* Basic SEO */}
      <title>{title}</title>
      <meta name="description" content={description} />
      <link rel="canonical" href={safeCanonical} />
      <meta
        name="robots"
        content={
          noIndex
            ? 'noindex, follow'
            : INDEX_ROBOTS
        }
      />
      {isAdult && <meta name="rating" content="adult" />}

      {/* Open Graph */}
      <meta property="og:title" content={title} />
      <meta property="og:description" content={description} />
      <meta property="og:url" content={safeCanonical} />
      <meta property="og:type" content={ogType} />
      <meta property="og:image" content={ogImage} />
      <meta property="og:site_name" content="Ads SL" />
      <meta property="og:locale" content="en_LK" />

      {/* Twitter */}
      <meta name="twitter:card" content="summary_large_image" />
      <meta name="twitter:title" content={title} />
      <meta name="twitter:description" content={description} />
      <meta name="twitter:image" content={ogImage} />

      {/* JSON-LD Schemas */}
      {schemaList.map((item, idx) => (
        <script key={idx} type="application/ld+json">
          {JSON.stringify(item).replace(/</g, "\\u003c")}
        </script>
      ))}
    </Helmet>
  );
}
