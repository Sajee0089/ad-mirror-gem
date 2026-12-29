import { useEffect } from "react";
import { termsPage as page } from "@/lib/policies";
import Navbar from "@/components/Navbar";
import PageSeo from "@/components/PageSeo";
import { Link } from "react-router-dom";
import { SITE_URL } from "@/lib/seo";

const Terms = () => {
  useEffect(() => {
    if (window.location.hash === "#posting-rules") {
      document.getElementById("posting-rules")?.scrollIntoView();
    }
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <PageSeo title={page.title} description={page.description} canonical={SITE_URL + page.path} />

      <Navbar />

      <div className="max-w-3xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-foreground mb-6">{page.h1}</h1>

        {page.body}

        <footer className="mt-12 border-t border-border pt-6 pb-4 text-muted-foreground text-xs flex flex-wrap gap-2">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span>·</span>
          <Link to="/about" className="hover:text-primary">About Us</Link>
          <span>·</span>
          <Link to="/privacy" className="hover:text-primary">Privacy Policy</Link>
        </footer>
      </div>
    </div>
  );
};

export default Terms;
