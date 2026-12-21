import { lazy, Suspense, useEffect } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { HelmetProvider } from "react-helmet-async";
import { SpeedInsights } from "@vercel/speed-insights/react";
import AuthErrorBoundary from "./components/AuthErrorBoundary";
import { initializeSession } from "./lib/sessionManager";
import Index from "./pages/Index";
import AdminRoute from "./components/AdminRoute";

const Auth = lazy(() => import("./pages/Auth"));
const PostAd = lazy(() => import("./pages/PostAd"));
const MyAds = lazy(() => import("./pages/MyAds"));
const SavedAds = lazy(() => import("./pages/SavedAds"));
const AdminAds = lazy(() => import("./pages/AdminAds"));
const ResetPassword = lazy(() => import("./pages/ResetPassword"));
const Blogs = lazy(() => import("./pages/Blogs"));
const BlogPost = lazy(() => import("./pages/BlogPost"));
const AdPage = lazy(() => import("./pages/AdPage"));
const DistrictPage = lazy(() => import("./pages/DistrictPage"));
const CategoryPage = lazy(() => import("./pages/CategoryPage"));
const About = lazy(() => import("./pages/About"));
const Privacy = lazy(() => import("./pages/Privacy"));
const Terms = lazy(() => import("./pages/Terms"));
const Contact = lazy(() => import("./pages/Contact"));
const SafetyTips = lazy(() => import("./pages/SafetyTips"));
const PostingRules = lazy(() => import("./pages/PostingRules"));
const NotFound = lazy(() => import("./pages/NotFound"));

const queryClient = new QueryClient();

const App = () => {
  useEffect(() => {
    initializeSession();
  }, []);
  return (
  <AuthErrorBoundary>
  <HelmetProvider>
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <Suspense fallback={<div className="p-6 text-center" role="status">Loading…</div>}>
          <Routes>
            <Route path="/" element={<Index />} />
            <Route path="/auth" element={<Auth />} />
            <Route path="/reset-password" element={<ResetPassword />} />
            <Route path="/post-ad" element={<PostAd />} />
            <Route path="/my-ads" element={<MyAds />} />
            <Route path="/saved-ads" element={<SavedAds />} />
            <Route path="/blogs" element={<Navigate to="/blog" replace />} />
            <Route path="/blog" element={<Blogs />} />
            <Route path="/blog/:slug" element={<BlogPost />} />
            <Route path="/about" element={<About />} />
            <Route path="/contact" element={<Contact />} />
            <Route path="/safety-tips" element={<SafetyTips />} />
            <Route path="/posting-rules" element={<PostingRules />} />
            <Route path="/privacy-policy" element={<Navigate to="/privacy" replace />} />
            <Route path="/privacy" element={<Privacy />} />
            <Route path="/terms" element={<Terms />} />
            <Route path="/admin/ads" element={<AdminRoute><AdminAds /></AdminRoute>} />
            {/* SEO pages */}
            <Route path="/ad/:slug" element={<AdPage />} />
            <Route path="/district/:district" element={<DistrictPage />} />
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
  </AuthErrorBoundary>
  );
};

export default App;
