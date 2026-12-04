// Shared plan copy for src/pages/Pricing.jsx and PaywallModal.jsx, so the
// two don't drift -- both need the same planType values ("monthly",
// "yearly", "lifetime") since they're passed straight to
// api/createStripeCheckout.js's validPlans check.
//
// Every line here must be true of the live app (checked 2026-12-03). All three
// plans grant the same "pro" tier, so they differ only in how you pay. What
// pro actually adds over a free account:
//   - unlimited live ads: free accounts get one, enforced by the
//     enforce_free_tier_post_limit trigger (docs/free-tier-first-ad-limit.sql);
//   - AI video ads: create_video_ad refuses free accounts (canMakeVideoAds in
//     api/_lib/assistantTools.js).
// Don't list a feature, support promise or limit the code doesn't keep.
const PRO_FEATURES = [
  "Unlimited live ads (the free plan includes one)",
  "AI video ads made for you by Maya",
  "Maya and Atlas, your AI helpers",
  "SafePost checks before anything posts",
  "Unlimited affiliate links",
];

export const plans = [
  {
    id: "monthly",
    name: "Monthly",
    price: "$29",
    period: "/month",
    description: "Perfect for getting started",
    features: [...PRO_FEATURES, "Cancel anytime in PayPal"],
    popular: false
  },
  {
    id: "yearly",
    name: "Yearly",
    price: "$290",
    period: "/year",
    description: "Save 2 months with annual billing",
    features: ["Everything in Monthly", "2 months free compared with paying monthly"],
    popular: true
  },
  {
    id: "lifetime",
    name: "Lifetime",
    price: "$997",
    period: "one-time",
    description: "Pay once, no renewals",
    features: ["Everything in Monthly", "One payment, nothing to renew", "Updates included for as long as APX runs"],
    popular: false
  }
];
