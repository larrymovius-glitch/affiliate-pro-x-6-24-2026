import assert from "node:assert/strict";
import test from "node:test";
import { readAloudSupported, speechText } from "../src/lib/readAloud.js";

// Read aloud speaks Maya's replies with the device's own voice. What it says
// must sound like words, not markdown symbols or a long web address.

test("markdown is spoken as plain words", () => {
  assert.equal(speechText("**Hi** there, _friend_."), "Hi there, friend.");
  assert.equal(speechText("## Next steps\n- Pick a product\n- Press Approve"), "Next steps. Pick a product. Press Approve");
});

test("links are read as their words, bare addresses as 'a link'", () => {
  assert.equal(speechText("See [the pricing page](https://apx.amhere4utoday.com/pricing)."), "See the pricing page.");
  assert.equal(speechText("Go to https://apx.amhere4utoday.com/r/abc now"), "Go to a link now");
});

test("code and pictures are skipped; very long text is capped", () => {
  assert.equal(speechText("Before ```const x = 1``` after ![logo](x.png)"), "Before after");
  assert.equal(speechText("word ".repeat(2000)).length, 4000);
});

test("outside a browser it reports no speech instead of crashing", () => {
  assert.equal(readAloudSupported(), false);
});
