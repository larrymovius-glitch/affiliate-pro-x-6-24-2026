import React from "react";
import { Link } from "react-router-dom";
import { useAuth } from "@/lib/AuthContext";
import Pricing from "@/pages/Pricing";
import Starfield from "@/components/safepost/Starfield";

// /plans: the same Pricing page, open to visitors who aren't signed in, so
// they can see what APX costs before making an account. Pricing itself swaps
// the pay buttons for "Create a free account" when nobody is signed in; a
// signed-in member gets their PayPal buttons and a way back into the app.
// Same calm night sky and floating glass boxes as the SafePost page.
export default function PublicPricing() {
  const { user } = useAuth();
  return (
    <div className="dark relative min-h-screen bg-[#01020A] text-foreground">
      <Starfield />
      <div className="relative" style={{ zIndex: 1 }}>
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
          <Link to={user ? "/" : "/safepost"} className="flex items-center gap-2.5">
            <img src="/brand/logo-192.png" alt="" className="h-10 w-10 rounded-full object-cover" />
            <span className="font-display text-lg font-bold text-white">Affiliate Pro X</span>
          </Link>
          <nav className="flex items-center gap-2 text-sm">
            {user ? (
              <Link to="/" className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground hover:opacity-90">
                Back to my dashboard
              </Link>
            ) : (
              <>
                <Link to="/login" className="rounded-full px-4 py-2 font-semibold text-white hover:bg-white/10">Sign in</Link>
                <Link to="/register" className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground hover:opacity-90">
                  Create free account
                </Link>
              </>
            )}
          </nav>
        </header>
        <Pricing glass />
      </div>
    </div>
  );
}
