import GuideLinks from "@/components/GuideLinks";
import { articleParts } from "@/lib/guideLinks";
import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import PageSeo from "@/components/PageSeo";
import { blogMeta, BROWSE_LABEL, publishedDate } from "@/lib/searchPages";
import Navbar from "@/components/Navbar";
import { publicSupabase } from "@/lib/publicSupabase";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Calendar, User } from "lucide-react";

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
  const [post, setPost] = useState<BlogPostType | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadFailed, setLoadFailed] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setLoadFailed(false);
    setLoading(true);
    const fetchPost = async () => {
      if (!slug) return;
      const { data, error } = await publicSupabase
        .from("blog_posts")
        .select("*")
        .eq("slug", slug)
        .maybeSingle();
      if (cancelled) return;
      if (error) {
        setLoadFailed(true);
        setLoading(false);
        return;
      }
      setPost(data);
      setLoading(false);
    };
    fetchPost();
    return () => { cancelled = true; };
  }, [slug]);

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

  if (loadFailed) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <p className="py-12 text-center" role="alert">
          Could not load this post.{" "}
          <button className="underline" onClick={() => window.location.reload()}>Try again</button>
        </p>
      </div>
    );
  }

  if (!post) {
    return (
      <div className="min-h-screen bg-background">
        <Navbar />
        <div className="text-center py-20">
          <Helmet><title>Blog Post Not Found | Ads SL</title><meta name="robots" content="noindex, follow" /></Helmet>
          <h1 className="text-2xl font-bold text-foreground mb-4">Blog Post Not Found</h1>
          <Link to="/blog">
            <Button variant="outline">Back to Blog</Button>
          </Link>
        </div>
      </div>
    );
  }

  const published = publishedDate(post.created_at);
  return (
    <div className="min-h-screen bg-background">
      <PageSeo {...blogMeta(post)} />

      <Navbar />

      <article className="max-w-3xl mx-auto px-4 py-8">
        {/* Breadcrumb */}
        <nav className="flex items-center gap-2 text-sm text-muted-foreground mb-6">
          <Link to="/" className="hover:text-primary transition-colors">Home</Link>
          <span>/</span>
          <Link to="/blog" className="hover:text-primary transition-colors">Blog</Link>
          <span>/</span>
          <span className="text-foreground truncate max-w-[200px]">{post.title}</span>
        </nav>

        <Link to="/blog">
          <Button variant="ghost" size="sm" className="gap-1 mb-4">
            <ArrowLeft className="w-4 h-4" /> Back to Blog
          </Button>
        </Link>

        <h1 className="text-2xl md:text-3xl font-bold text-foreground mb-4 leading-tight">
          {post.title}
        </h1>

        <div className="flex items-center gap-4 text-sm text-muted-foreground mb-6">
          <span className="flex items-center gap-1">
            <User className="w-4 h-4" /> {post.author}
          </span>
          {published && (
            <time dateTime={published.iso} className="flex items-center gap-1">
              <Calendar className="w-4 h-4" />
              {published.label}
            </time>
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

        <div className="prose prose-sm max-w-none text-foreground leading-relaxed whitespace-pre-wrap">
          {articleParts(post.content).map(({ href, text }, i) => href ? <Link key={i} to={href} className="text-primary underline">{text}</Link> : text)}
        </div>
        <GuideLinks current={post.slug} />
        <nav className="mt-8 flex flex-wrap gap-4 text-sm text-primary" aria-label="More on Ads SL">
          <Link to="/">{BROWSE_LABEL}</Link>
          <Link to="/posting-rules">Posting rules</Link>
          <Link to="/safety-tips">Safety tips</Link>
        </nav>
      </article>
    </div>
  );
};

export default BlogPost;
