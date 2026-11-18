import assert from "node:assert/strict";
import test from "node:test";
import { STRIPE_PAUSED } from "../api/_lib/stripePause.js";
import createStripeCheckout from "../api/createStripeCheckout.js";
import stripeWebhook from "../api/stripeWebhook.js";
import processStripePayout from "../api/processStripePayout.js";
import savePaymentInfo from "../api/savePaymentInfo.js";

// Stripe is switched off (api/_lib/stripePause.js). These pin that every
// route that used to reach Stripe refuses up front, with keys present and
// with any outside call treated as a failure.

function fakeRes() {
  return {
    statusCode: 200,
    body: undefined,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

async function withKeysAndNoNetwork(fn) {
  const env = { ...process.env };
  const realFetch = globalThis.fetch;
  process.env.STRIPE_SECRET_KEY = "sk_test_dummy";
  process.env.STRIPE_WEBHOOK_SECRET = "whsec_dummy";
  globalThis.fetch = async () => {
    throw new Error("made an outside call while Stripe is paused");
  };
  try {
    return await fn();
  } finally {
    globalThis.fetch = realFetch;
    process.env = env;
  }
}

test("Stripe is paused", () => {
  assert.equal(STRIPE_PAUSED, true);
});

for (const [name, handler] of [
  ["createStripeCheckout", createStripeCheckout],
  ["stripeWebhook", stripeWebhook],
  ["processStripePayout", processStripePayout],
  ["savePaymentInfo", savePaymentInfo],
]) {
  test(`${name} refuses with 503 while Stripe is paused`, { skip: !STRIPE_PAUSED }, async () => {
    const res = fakeRes();
    await withKeysAndNoNetwork(() =>
      handler({ headers: { host: "apx.example", authorization: "Bearer x", "stripe-signature": "t=1,v1=x" }, body: { planType: "monthly" } }, res)
    );
    assert.equal(res.statusCode, 503);
    assert.match(res.body.error, /paused/i);
  });
}
