import Navbar from "@/components/Navbar";
import PageSeo from "@/components/PageSeo";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { MessageCircle, Mail } from "lucide-react";
import { contactPage } from "@/lib/homeSearch";

const Contact = () => {
  return (
    <div className="min-h-screen bg-background">
      <PageSeo title={contactPage.title} description={contactPage.description}
        canonical={contactPage.schema.url} schema={contactPage.schema} />

      <Navbar />

      <div className="max-w-2xl mx-auto px-4 py-8">
        <h1 className="text-3xl font-bold text-foreground mb-4">Contact Ads SL</h1>
        <p className="text-muted-foreground mb-6">
          For help with a specific ad, include its page link and a short description of the issue.
        </p>

        <div className="space-y-4">
          <div className="border border-border rounded-lg p-4">
            <h2 className="font-semibold text-foreground mb-2 flex items-center gap-2">
              <MessageCircle className="w-5 h-5 text-primary" /> WhatsApp Support
            </h2>
            <p className="text-sm text-muted-foreground mb-3">
              Message us about publishing, updating or reporting an ad.
            </p>
            <Button asChild className="h-auto whitespace-normal break-words">
              <a href="https://wa.me/94789663179" target="_blank" rel="noopener noreferrer">
                Chat on WhatsApp (+94 78 966 3179)
              </a>
            </Button>
          </div>

          <div className="border border-border rounded-lg p-4">
            <h2 className="font-semibold text-foreground mb-2 flex items-center gap-2">
              <Mail className="w-5 h-5 text-primary" /> Email
            </h2>
            <p className="text-sm text-muted-foreground mb-3">
              You can also reach us by email.
            </p>
            <a href="mailto:support@ads-sl.com" className="text-primary hover:underline">
              support@ads-sl.com
            </a>
          </div>
        </div>

        <footer className="mt-12 border-t border-border pt-6 text-muted-foreground text-xs flex flex-wrap gap-2">
          <Link to="/" className="hover:text-primary">Home</Link>
          <span>·</span>
          <Link to="/about" className="hover:text-primary">About</Link>
          <span>·</span>
          <Link to="/privacy" className="hover:text-primary">Privacy</Link>
          <span>·</span>
          <Link to="/terms" className="hover:text-primary">Terms</Link>
        </footer>
      </div>
    </div>
  );
};

export default Contact;
