import RelatedLinks from "@/components/RelatedLinks";
import { articleBlocks, articleDateLabel, articleSchema, searchTitle } from "@/lib/searchContent";
import { LoadError, usePublicResults } from "@/components/PublicResults";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Navbar from "@/components/Navbar";

import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, User } from "lucide-react";
import { SITE_URL } from "@/lib/seo";

type BlogPostType = {
  id: string;
  title: string;
  slug: string;
  excerpt: string | null;
  content: string;
  author: string;
  image_url: string | null;
  created_at: string;
  updated_at: string;
};

const BlogPost = () => {
  const { slug } = useParams<{ slug: string }>();
  const { data, isLoading: loading, isError, refetch } = usePublicResults<BlogPostType>("blog", { slug: slug || "" }, !!slug);
  const post = data?.[0];
  if (isError) return <><Navbar /><LoadError retry={refetch} /></>;
  if (loading) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="flex items-center justify-center py-20">
          <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary" />
        </div>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background">
        <Helmet>
          <title>Blog Post Not Found | Ads SL</title>
          <meta name="robots" content="noindex, follow" />
        </Helmet>
        <Navbar />
        <div className="text-center py-20">
          <h1 className="text-2xl font-bold text-foreground mb-4">Blog Post Not Found</h1>
          <Link to="/blogs">
            <Button variant="outline">Back to Blog</Button>
          </Link>
        </div>
      </div>
    );
  }

  const metaTitle = searchTitle(post.title);
  const jsonLd = articleSchema(post);
  const { description: metaDescription, url: canonicalUrl, datePublished: publishDate, dateModified: modifiedDate } = jsonLd;

  return (
    <div className="min-h-screen bg-background">
      <Helmet>
        <title>{metaTitle}</title>
        <meta name="description" content={metaDescription} />
        <link rel="canonical" href={canonicalUrl} />
        <meta property="og:type" content="article" />
        <meta property="og:title" content={metaTitle} />
        <meta property="og:description" content={metaDescription} />
        <meta property="og:url" content={canonicalUrl} />
        <meta property="og:image" content={post.image_url || SITE_URL + "/logo.png"} />
        {publishDate && <meta property="article:published_time" content={publishDate} />}
        {modifiedDate && <meta property="article:modified_time" content={modifiedDate} />}
        {jsonLd.author && <meta property="article:author" content={jsonLd.author.name} />}
        <script type="application/ld+json">{JSON.stringify(jsonLd)}</script>
      </Helmet>

      <Navbar />

      <article className="max-w-3xl mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary transition-colors">Home</Link>
          <span>/</span>
          <Link to="/blogs" className="hover:text-primary transition-colors">Blog</Link>
          <span>/</span>
          <span className="text-foreground truncate max-w-[200px]">{post.title}</span>
        </nav>

        <Link to="/blogs">
          <Button variant="ghost" size="sm" className="gap-1 mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to Blog
          </Button>
        </Link>

        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-4 leading-tight">
          {post.title}
        </h1>

        <div className="flex flex-wrap items-center gap-4 text-sm text-muted-foreground mb-6">
          <span className="flex items-center gap-1">
            <User className="w-4 h-4" /> {jsonLd.author?.name || "Published by Ads SL"}
          </span>
          {publishDate && <span className="flex items-center gap-1">
            <Calendar className="w-4 h-4" />
            <time dateTime={publishDate}>{articleDateLabel(publishDate)}</time>
          </span>}
          {modifiedDate && modifiedDate !== publishDate && (
            <span>Updated <time dateTime={modifiedDate}>{articleDateLabel(modifiedDate)}</time></span>
          )}
        </div>

        {post.image_url && (
          <div className="aspect-video overflow-hidden rounded-lg mb-6">
            <img
              src={post.image_url}
              alt={post.title}
              className="w-full h-full object-cover"
              loading="lazy"
            />
          </div>
        )}

        <div className="space-y-4 break-words text-foreground leading-relaxed">
          {articleBlocks(post.content).map(({ heading, parts }, i) => {
            const Tag = heading ? "h2" : "p";
            return (
              <Tag key={i} className={heading ? "pt-3 text-lg font-semibold" : undefined}>
                {parts.map((part, j) => j % 2
                  ? <a key={j} href={part} className="text-primary underline">{part}</a>
                  : part)}
              </Tag>
            );
          })}
        </div>
        <RelatedLinks kind="blog" slug={post.slug} />
      </article>
    </div>
  );
};

export default BlogPost;
