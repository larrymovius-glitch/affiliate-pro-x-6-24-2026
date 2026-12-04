import { useEffect } from 'react';
import { Toaster } from "@/components/ui/toaster"
import { QueryClientProvider } from '@tanstack/react-query'
import { queryClientInstance } from '@/lib/query-client'
import { BrowserRouter as Router, Route, Routes, Navigate } from 'react-router-dom';
import PageNotFound from './lib/PageNotFound';
import { AuthProvider, useAuth } from '@/lib/AuthContext';
import { AssistantSessionProvider } from '@/lib/AssistantSessionProvider';
import UserNotRegisteredError from '@/components/UserNotRegisteredError';
import ProtectedRoute from '@/components/ProtectedRoute';

// Auth pages
import Login from '@/pages/Login';
import Register from '@/pages/Register';
import ForgotPassword from '@/pages/ForgotPassword';
import ResetPassword from '@/pages/ResetPassword';

// Layout
import AppLayout from '@/components/layout/AppLayout';

// Pages
import Splash from '@/pages/Splash.jsx';
import SafePost from '@/pages/SafePost.jsx';
import MakeMoney from '@/pages/MakeMoney';
import Products from '@/pages/Products';
import Links from '@/pages/Links';
import Campaigns from '@/pages/Campaigns';
import Analytics from '@/pages/Analytics';
import Payouts from '@/pages/Payouts';

import AutoPilot from '@/pages/AutoPilot';
import SocialConnect from '@/pages/SocialConnect';
import Networks from '@/pages/Networks';
import ApplicationProfile from '@/pages/ApplicationProfile';
import VendorApplications from '@/pages/VendorApplications';
import PrivacyPolicy from '@/pages/PrivacyPolicy';
import TermsOfService from '@/pages/TermsOfService';
import Admin from '@/pages/Admin';
import Pricing from '@/pages/Pricing';
import AdBuilder from '@/pages/AdBuilder';
import MyBusiness from '@/pages/MyBusiness';
import PublicPricing from '@/pages/PublicPricing';
import PaymentSuccess from '@/pages/PaymentSuccess';
import AdTracker from '@/pages/AdTracker';
import PreviewDashboard from '@/components/preview/PreviewDashboard';

const AuthenticatedApp = () => {
  const { isLoadingAuth, isLoadingPublicSettings, authError, navigateToLogin, checkAppState } = useAuth();

  if (isLoadingPublicSettings || isLoadingAuth) {
    return (
      <div className="fixed inset-0 flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-3">
          <div className="w-8 h-8 border-3 border-primary/20 border-t-primary rounded-full animate-spin"></div>
          <p className="text-sm text-muted-foreground font-medium">Loading...</p>
        </div>
      </div>
    );
  }

  if (authError) {
    if (authError.type === 'user_not_registered') {
      return <UserNotRegisteredError />;
    } else if (authError.type === 'network') {
      return (
        <div className="fixed inset-0 flex items-center justify-center bg-background px-4">
          <div className="flex max-w-sm flex-col items-center gap-4 text-center">
            <p className="text-base font-medium">{authError.message}</p>
            <button
              type="button"
              onClick={() => checkAppState()}
              className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground hover:bg-primary/90"
            >
              Retry
            </button>
          </div>
        </div>
      );
    } else if (authError.type === 'auth_required') {
      navigateToLogin();
      return null;
    }
  }

  return (
    <Routes>
      <Route path="/privacy-policy" element={<PrivacyPolicy />} />
      <Route path="/terms-of-service" element={<TermsOfService />} />
      <Route path="/splash" element={<Splash />} />
      <Route path="/safepost" element={<SafePost />} />
      <Route path="/ad-builder" element={<AdBuilder />} />
      <Route path="/plans" element={<PublicPricing />} />
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />

      <Route path="/forgot-password" element={<ForgotPassword />} />
      <Route path="/reset-password" element={<ResetPassword />} />
      <Route path="/payment-success" element={<PaymentSuccess />} />

      <Route element={<ProtectedRoute unauthenticatedElement={<Navigate to="/login" replace />} />}>
        <Route element={<AppLayout />}>
          <Route path="/" element={<PreviewDashboard />} />
          <Route path="/make-money" element={<MakeMoney />} />
          <Route path="/products" element={<Products />} />
          <Route path="/links" element={<Links />} />
          <Route path="/campaigns" element={<Campaigns />} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/payouts" element={<Payouts />} />
          <Route path="/autopilot" element={<AutoPilot />} />
          <Route path="/ad-tracker" element={<AdTracker />} />
          <Route path="/social" element={<SocialConnect />} />
          <Route path="/networks" element={<Networks />} />
          <Route path="/application-profile" element={<ApplicationProfile />} />
          <Route path="/vendor-applications" element={<VendorApplications />} />
          <Route path="/admin" element={<Admin />} />
          <Route path="/pricing" element={<Pricing />} />
          <Route path="/ad-studio" element={<AdBuilder inApp />} />
          <Route path="/my-business" element={<MyBusiness />} />
        </Route>
      </Route>

      <Route path="*" element={<PageNotFound />} />
    </Routes>
  );
};

function App() {
  useEffect(() => {
    const savedTheme = localStorage.getItem("affiliateProThemeMode");
    const activeTheme = savedTheme === "light" ? "light" : "dark";

    document.documentElement.classList.toggle("dark", activeTheme === "dark");
    localStorage.setItem("affiliateProThemeMode", activeTheme);
  }, []);

  return (
    <AuthProvider>
      <QueryClientProvider client={queryClientInstance}>
        <AssistantSessionProvider>
          <Router>
            <AuthenticatedApp />
          </Router>
        </AssistantSessionProvider>
        <Toaster />
      </QueryClientProvider>
    </AuthProvider>
  )
}

export default App