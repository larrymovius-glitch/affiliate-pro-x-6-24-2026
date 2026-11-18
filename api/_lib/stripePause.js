// Stripe is switched off until Larry says otherwise (Nov 18, 2026).
// One switch for the whole app, server and browser alike: while it is true,
// no code path calls Stripe, Stripe's webhook is refused, and the pay
// buttons offer PayPal only. To turn Stripe back on, set it to false and
// redeploy. Database rows are untouched either way.
export const STRIPE_PAUSED = true;

export const STRIPE_PAUSED_MESSAGE = "Card payments through Stripe are paused. Please use PayPal.";
