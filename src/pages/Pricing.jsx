import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";
import { supabase } from "@/lib/supabaseClient";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Check, Star, Shield, Heart, FlaskConical } from "lucide-react";
import { toast } from "sonner";
import { plans } from "@/lib/pricingPlans";
import { useStripeCheckout, usePaypalCheckout, isPendingFor } from "@/lib/useStripeCheckout";
import { useAuth } from "@/lib/AuthContext";
import { Link } from "react-router-dom";
import { STRIPE_PAUSED, STRIPE_PAUSED_MESSAGE } from "../../api/_lib/stripePause.js";

const veteranPlan = {
  name: "Veteran Access",
  price: "FREE",
  period: " after approval",
  description: "For certified disabled & homeless veterans",
  features: [
    "Everything in the paid plans, video ads included",
    "No credit card required",
    "A person reviews each application"
  ]
};

// Dark floating glass, the same look as the SafePost page: the night sky
// shows softly through each box. Used when /plans draws the starfield.
const GLASS = "border-white/15 bg-[rgba(8,12,30,0.72)] backdrop-blur-xl shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_24px_60px_rgba(0,0,0,0.5)]";

export default function Pricing({ glass = false }) {
  const [veteranRequestStatus, setVeteranRequestStatus] = useState("");
  const [verificationDocument, setVerificationDocument] = useState(null);
  const { user } = useAuth();
  const isAdmin = user?.role === "admin";
  // /plans shows this page to visitors who aren't signed in: same prices, but
  // the buttons lead to a free account first (checkout needs one).
  const signedIn = Boolean(user);

  const veteranMutation = useMutation({
    mutationFn: async () => {
      if (!verificationDocument) throw new Error("Select a verification document first");
      const upload = await base44.functions.invoke("createVeteranVerificationUpload", {
        fileName: verificationDocument.name,
        contentType: verificationDocument.type,
        size: verificationDocument.size,
      });
      const { path, token } = upload.data;
      const { error } = await supabase.storage
        .from("veteran-verification")
        .uploadToSignedUrl(path, token, verificationDocument, { contentType: verificationDocument.type });
      if (error) throw error;
      const response = await base44.functions.invoke("requestVeteranVerification", { documentPath: path });
      return response.data;
    },
    onSuccess: (data) => {
      setVeteranRequestStatus(data.status);
      toast.success(data.message);
    },
    onError: (/** @type {any} */ err) => toast.error(err.response?.data?.error || err.message || "Failed to submit verification request")
  });

  const checkoutMutation = useStripeCheckout();

  const paypalCheckoutMutation = usePaypalCheckout();
  // While either checkout is starting, every pay button stays disabled so a
  // second click can't open a second session -- but only the clicked one
  // says "Processing...".
  const anyCheckoutPending = checkoutMutation.isPending || paypalCheckoutMutation.isPending;

  return (
    <div className={glass ? "py-10 px-4" : "min-h-screen bg-gradient-to-b from-background to-muted/20 py-12 px-4"}>
      <div className="max-w-6xl mx-auto space-y-12">
        {/* Header */}
        <div className="text-center space-y-4">
          <h1
            className={`text-4xl md:text-5xl font-display font-bold tracking-tight ${glass ? "text-white" : ""}`}
            style={glass ? { textShadow: "0 2px 24px rgba(120,160,255,0.35)" } : undefined}
          >
            Simple, honest pricing
          </h1>
          <p className="text-lg text-muted-foreground max-w-2xl mx-auto">
            All three plans include the same tools; only how you pay changes. Veterans can apply for free access.
          </p>
          <Badge variant="outline" className="text-sm px-4 py-2 bg-primary/10 text-primary border-primary/20">
            <Heart className="w-4 h-4 mr-2" />
            Disabled & homeless veterans can apply for free access
          </Badge>
        </div>

        {/* Veteran Plan */}
        <Card className={glass ? `${GLASS} sp-float-a ring-1 ring-emerald-400/30` : "border-emerald-500/30 bg-emerald-500/5"}>
          <CardHeader>
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-lg bg-emerald-500/10 flex items-center justify-center">
                <Shield className="w-5 h-5 text-emerald-600" />
              </div>
              <div>
                <CardTitle className="text-xl font-display">{veteranPlan.name}</CardTitle>
                <CardDescription>{veteranPlan.description}</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="text-3xl font-bold font-display text-emerald-600">
              {veteranPlan.price}<span className="text-lg text-muted-foreground">{veteranPlan.period}</span>
            </div>
            <ul className="space-y-2">
              {veteranPlan.features.map((feature, i) => (
                <li key={i} className="flex items-center gap-2 text-sm">
                  <Check className="w-4 h-4 text-emerald-600" />
                  <span>{feature}</span>
                </li>
              ))}
            </ul>
            {!signedIn ? (
              <Button asChild className="w-full bg-emerald-600 hover:bg-emerald-700">
                <Link to="/register">Create a free account to apply</Link>
              </Button>
            ) : (
            <>
            <div className="space-y-2">
              <label htmlFor="veteran-verification-document" className="text-sm font-medium">Verification document</label>
              <input
                id="veteran-verification-document"
                type="file"
                accept="application/pdf,image/jpeg,image/png"
                onChange={(event) => setVerificationDocument(event.target.files?.[0] || null)}
                disabled={veteranMutation.isPending || veteranRequestStatus !== ""}
                className="block w-full text-sm"
              />
              <p className="text-xs text-muted-foreground">PDF, JPG, or PNG up to 10 MB. Documents are stored privately for authorized review only.</p>
            </div>
            <Button 
              className="w-full bg-emerald-600 hover:bg-emerald-700"
              onClick={() => veteranMutation.mutate()}
              disabled={veteranMutation.isPending || veteranRequestStatus !== ""}
            >
              {veteranRequestStatus === "verified"
                ? "Veteran Access Active"
                : veteranRequestStatus === "pending_verification"
                ? "Verification Pending Review"
                : veteranMutation.isPending
                ? "Submitting..."
                : "Request Veteran Verification"}
            </Button>
            </>
            )}
          </CardContent>
        </Card>

        {/* Paid Plans */}
        <div className="grid md:grid-cols-3 gap-6">
          {plans.map((plan) => (
            <Card key={plan.id} className={`relative ${glass ? GLASS : ''} ${plan.popular ? 'border-primary shadow-lg scale-105' + (glass ? ' ring-1 ring-primary/60' : '') : (glass ? (plan.id === 'monthly' ? 'sp-float-a' : 'sp-float-b') : '')}`}>
              {plan.popular && (
                <Badge className="absolute -top-3 left-1/2 -translate-x-1/2 bg-primary">
                  <Star className="w-3 h-3 mr-1" /> Most Popular
                </Badge>
              )}
              <CardHeader>
                <CardTitle className="font-display">{plan.name}</CardTitle>
                <CardDescription>{plan.description}</CardDescription>
              </CardHeader>
              <CardContent className="space-y-6">
                <div className="text-4xl font-bold font-display">
                  {plan.price}<span className="text-lg text-muted-foreground">{plan.period}</span>
                </div>
                <ul className="space-y-3">
                  {plan.features.map((feature, i) => (
                    <li key={i} className="flex items-center gap-2 text-sm">
                      <Check className="w-4 h-4 text-primary" />
                      <span>{feature}</span>
                    </li>
                  ))}
                </ul>
                {!signedIn ? (
                  <Button asChild className="w-full">
                    <Link to="/register">Create a free account to buy</Link>
                  </Button>
                ) : (
                <div className={`grid gap-2 ${STRIPE_PAUSED ? "grid-cols-1" : "grid-cols-2"}`}>
                  <Button
                    className="w-full"
                    onClick={() => paypalCheckoutMutation.mutate({ planType: plan.id })}
                    disabled={anyCheckoutPending || veteranRequestStatus === "verified"}
                  >
                    {isPendingFor(paypalCheckoutMutation, plan.id) ? "Processing..." : "Pay with PayPal"}
                  </Button>
                  {!STRIPE_PAUSED && (
                    <Button
                      className="w-full"
                      onClick={() => checkoutMutation.mutate({ planType: plan.id })}
                      disabled={anyCheckoutPending || veteranRequestStatus === "verified"}
                    >
                      {isPendingFor(checkoutMutation, plan.id) ? "Processing..." : "Pay with Stripe"}
                    </Button>
                  )}
                </div>
                )}
              </CardContent>
            </Card>
          ))}
        </div>

        {/* Admin-only subscription test -- $1/month, real live charge.
            Hiding this card is convenience only; the server rejects
            planType "test_subscription" for non-admins in
            api/createStripeCheckout.js and api/createPaypalOrder.js. */}
        {isAdmin && (
          <Card className={glass ? `${GLASS} ring-1 ring-amber-400/40` : "border-amber-500/40 bg-amber-500/5"}>
            <CardHeader>
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 rounded-lg bg-amber-500/10 flex items-center justify-center">
                  <FlaskConical className="w-5 h-5 text-amber-600" />
                </div>
                <div>
                  <CardTitle className="text-xl font-display">Subscription Test — $1/month</CardTitle>
                  <CardDescription>Admin only. Real, not sandbox, $1/month charge through the live subscription path.</CardDescription>
                </div>
              </div>
            </CardHeader>
            <CardContent className="space-y-4">
              <p className="text-sm text-muted-foreground">
                This runs the exact Monthly/Yearly subscription flow — checkout, approval, activation, Payment row, and tier grant — for $1/month, so subscriptions can be verified without spending $29 or $290. It grants the same pro access a paid plan does. Cancel the subscription in Stripe / PayPal after testing, then reset the tier from Admin to test the upgrade again. PayPal needs a $1/month Billing Plan first — see docs/test-subscription.md.
              </p>
              <div className={`grid gap-2 ${STRIPE_PAUSED ? "grid-cols-1" : "grid-cols-2"}`}>
                <Button
                  className="w-full"
                  onClick={() => paypalCheckoutMutation.mutate({ planType: "test_subscription" })}
                  disabled={anyCheckoutPending}
                >
                  {isPendingFor(paypalCheckoutMutation, "test_subscription") ? "Processing..." : "Test $1/mo with PayPal"}
                </Button>
                {!STRIPE_PAUSED && (
                  <Button
                    className="w-full"
                    onClick={() => checkoutMutation.mutate({ planType: "test_subscription" })}
                    disabled={anyCheckoutPending}
                  >
                    {isPendingFor(checkoutMutation, "test_subscription") ? "Processing..." : "Test $1/mo with Stripe"}
                  </Button>
                )}
              </div>
            </CardContent>
          </Card>
        )}

        {/* Trust Badges */}
        <div className={`text-center pt-8 border-t ${glass ? "border-white/10" : ""}`}>
          <p className="text-sm text-muted-foreground mb-4">
            {STRIPE_PAUSED ? `Secure payments powered by PayPal. ${STRIPE_PAUSED_MESSAGE}` : "Secure payments powered by Stripe & PayPal"}
          </p>
          <div className="flex justify-center gap-6 opacity-60">
            <Shield className="w-8 h-8" />
            <Star className="w-8 h-8" />
            <Heart className="w-8 h-8" />
          </div>
        </div>
      </div>
    </div>
  );
}