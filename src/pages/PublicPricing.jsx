import React from "react";
import { Link } from "react-router-dom";
import BrandLogo from "@/components/BrandLogo";
import Pricing from "@/pages/Pricing";

// /plans: the same Pricing page, open to visitors who aren't signed in, so
// they can see what APX costs before making an account. Pricing itself swaps
// the pay buttons for "Create a free account" when nobody is signed in.
export default function PublicPricing() {
  return (
    <div className="dark min-h-screen bg-background text-foreground">
      <header className="mx-auto flex max-w-6xl items-center justify-between gap-3 px-4 py-4">
        <Link to="/safepost" className="flex items-center gap-2" aria-label="Affiliate Pro X, about SafePost">
          <BrandLogo className="h-9 w-14" />
          <span className="font-display font-bold">Affiliate Pro X</span>
        </Link>
        <nav className="flex items-center gap-2 text-sm">
          <Link to="/login" className="rounded-full px-4 py-2 font-semibold hover:bg-white/10">Sign in</Link>
          <Link to="/register" className="rounded-full bg-primary px-4 py-2 font-semibold text-primary-foreground hover:opacity-90">
            Create free account
          </Link>
        </nav>
      </header>
      <Pricing />
    </div>
  );
}
