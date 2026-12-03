import assert from "node:assert/strict";
import test from "node:test";
import { bodyProblem, bodyPrompt, factsCheck, factsOnlyFor, fallbackBody } from "../api/_lib/facebookPosts.js";

// SafePost's facts-only check: a post may state a fact about a product only
// when the vendor's approved wording (or, for eBay, the listing) says it word
// for word. Three outcomes, never two (docs/policies-and-procedures.md rule 1).

const ON = { factsOnly: true };

const septifix = (over = {}) => ({
  id: "p2",
  name: "SeptiFix",
  url: "https://septifix.com/",
  category: "clickbank",
  creative_rule: "own_or_official",
  approved_copy: "SeptiFix is a tablet you flush once a month. It adds oxygen and bacteria to help break down sludge.",
  approved_copy_source: "septifix.com/aff-th, read 2026-11-11",
  ...over,
});

test("a post that only names the product and invites a look passes", () => {
  assert.deepEqual(factsCheck("I came across SeptiFix. Take a look and decide for yourself.", septifix()), { status: "pass" });
});

test("a fact copied word for word from the approved wording passes", () => {
  const body = "SeptiFix is a tablet you flush once a month. Take a look and decide for yourself.";
  assert.deepEqual(factsCheck(body, septifix()), { status: "pass" });
  assert.equal(bodyProblem(body, septifix(), ON), null);
});

test("a fact the vendor never wrote is refused", () => {
  const out = factsCheck("SeptiFix is the best septic treatment around. Worth a look.", septifix());
  assert.equal(out.status, "refuse");
  assert.match(out.sentence, /best septic/);
  assert.match(bodyProblem("SeptiFix is the best septic treatment around.", septifix(), ON), /isn't in the vendor's approved wording/);
});

test("reworded approved wording is refused: word for word or nothing", () => {
  assert.equal(factsCheck("SeptiFix is a tablet that you flush every month.", septifix()).status, "refuse");
});

test("with no approved wording at all, any product fact is refused", () => {
  const p = septifix({ approved_copy: null, approved_copy_source: null });
  assert.equal(factsCheck("SeptiFix is a tablet you flush once a month.", p).status, "refuse");
});

test("wording saved without a source escalates to the owner instead of guessing", () => {
  const p = septifix({ approved_copy_source: "" });
  const out = factsCheck("SeptiFix is a tablet you flush once a month.", p);
  assert.equal(out.status, "escalate");
  assert.match(out.reason, /can't be confirmed as the vendor's/);
});

test("numbers in a product's name are not counted as facts", () => {
  const ps5 = { name: "PlayStation 5 Slim Console", url: "https://www.ebay.com/itm/1", category: "ebay" };
  assert.deepEqual(factsCheck("Here's the PlayStation 5 Slim Console. Take a look.", ps5), { status: "pass" });
});

test("eBay posts may repeat the listing's own facts, and nothing more", () => {
  const item = { name: "Kitsch Heatless Curler", url: "https://www.ebay.com/itm/227501213273", category: "ebay", description: "Condition: New. Shipping: free." };
  assert.equal(factsCheck("Condition: New. Take a look.", item).status, "pass");
  assert.equal(factsCheck("It ships free and comes with a warranty.", item).status, "refuse");
});

test("the fallback text passes the facts-only check for every product", () => {
  for (const p of [septifix(), septifix({ approved_copy: null }), { name: "iPhone 15 Pro 128GB" }]) {
    assert.equal(bodyProblem(fallbackBody(p), p, ON), null, p.name);
  }
});

test("the prompt hands the model only approved lines, never the sales description", () => {
  const prompt = bodyPrompt(septifix({ description: "Miracle formula from the sales page." }), ON);
  assert.match(prompt, /SeptiFix is a tablet you flush once a month\./);
  assert.doesNotMatch(prompt, /Miracle formula/);
  assert.match(bodyPrompt(septifix({ approved_copy: null }), ON), /Do not describe the product/);
});

test("the switch is off unless the member's profile turns it on, so APX posting is unchanged", () => {
  assert.equal(factsOnlyFor(null), false);
  assert.equal(factsOnlyFor({}), false);
  assert.equal(factsOnlyFor({ safepost_facts_only: "yes" }), false);
  assert.equal(factsOnlyFor({ safepost_facts_only: true }), true);
  const described = "SeptiFix is the best septic treatment around.";
  assert.equal(bodyProblem(described, septifix()), null);
  assert.match(bodyPrompt(septifix({ description: "From the listing." })), /Description: From the listing\./);
});

test("part of an approved sentence doesn't pass, so a dropped 'not' can't flip its meaning", () => {
  const product = septifix({ approved_copy: "SeptiFix is not a replacement for pumping your tank." });
  assert.equal(factsCheck("SeptiFix is a replacement for pumping your tank.", product).status, "refuse");
  assert.equal(factsCheck("A replacement for pumping your tank.", product).status, "refuse");
  assert.deepEqual(factsCheck("SeptiFix is not a replacement for pumping your tank.", product), { status: "pass" });
});
