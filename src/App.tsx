import { lazy, Suspense } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, useLocation } from "react-router-dom";
import { HelmetProvider, Helmet } from "react-helmet-async";
import { SpeedInsights } from "@vercel/speed-insights/react";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import AdminRoute from "./components/AdminRoute";
import ResetPassword from "./pages/ResetPassword";
import Blogs from "./pages/Blogs";
import BlogPost from "./pages/BlogPost";
import AdPage from "./pages/AdPage";
import DistrictPage from "./pages/DistrictPage";
import CategoryPage from "./pages/CategoryPage";
import About from "./pages/About";
import Privacy from "./pages/Privacy";
import Terms from "./pages/Terms";
import Contact from "./pages/Contact";
import NotFound from "./pages/NotFound";

const LocalizedHome = lazy(() => import("./pages/LocalizedHome"));
const AdminAds = lazy(() => import("./pages/AdminAds"));
const PostAd = lazy(() => import("./pages/PostAd"));
const MyAds = lazy(() => import("./pages/MyAds"));
const SavedAds = lazy(() => import("./pages/SavedAds"));

const queryClient = new QueryClient();

function DocumentLanguage() {
  const { pathname } = useLocation();
  const lang = pathname === "/si" || pathname === "/ta" ? pathname.slice(1) : "en";
  return <Helmet htmlAttributes={{ lang }} />;
}

const App = () => (
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <DocumentLanguage />
          <Suspense fallback={<p role="status" className="py-12 text-center">Loading…</p>}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/si" element={<LocalizedHome lang="si" />} />
            <Route path="/ta" element={<LocalizedHome lang="ta" />} />
            <Route path="/page/:number" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/post-ad" element={<PostAd />} />
            <Route path="/my-ads" element={<MyAds />} />
            <Route path="/saved-ads" element={<SavedAds />} />
            <Route path="/blogs" element={<Blogs />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/privacy-policy" element={<Privacy />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/admin/ads" element={<AdminRoute><AdminAds /></AdminRoute>} />
            {/* SEO pages */}
            <Route path="/ad/:slug" element={<AdPage />} />
            <Route path="/district/:district" element={<DistrictPage />} />
            <Route path="/district/:district/:city" element={<DistrictPage />} />
            <Route path="/:category" element={<CategoryPage />} />
            <Route path="/:district/:category" element={<CategoryPage />} />
            {/* Catch-all */}
            <Route path="*" element={<NotFound />} />
          </Routes>
          </Suspense>
        </BrowserRouter>
        <SpeedInsights />
      </TooltipProvider>
    </QueryClientProvider>
  </HelmetProvider>
);

export default App;
