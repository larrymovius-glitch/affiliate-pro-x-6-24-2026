import assert from "node:assert/strict";
import test from "node:test";
import {
  assembleBusinessPost,
  businessBodyProblem,
  businessFallback,
  businessPrompt,
  businessReady,
  factVerdict,
  normalizeBusinessProfile,
  usableFacts,
  MAX_FACTS,
} from "../api/_lib/businessPosts.js";

// My Business Mode: posts for the member's own business may state only the
// facts the owner saved, word for word, and every saved fact gets one of three
// answers -- ok, not allowed, or needs the owner's word that they can prove it.

const bakery = (over = {}) => ({
  name: "Rosie's Bakery",
  facts: ["We bake sourdough every morning.", "Custom cakes need three days' notice."],
  action: "Call 330-555-0100 to order.",
  link: "rosiesbakery.example",
  proven: [],
  ...over,
});

test("ordinary statements about the business are ok", () => {
  assert.equal(factVerdict("We bake sourdough every morning.").status, "ok");
  assert.equal(factVerdict("Open Tuesday to Saturday, 7am to 2pm.").status, "ok");
});

test("health cures, guarantees and money promises are not allowed", () => {
  assert.equal(factVerdict("Our tea cures anxiety.").status, "not_allowed");
  assert.equal(factVerdict("Results guaranteed or your money back.").status, "not_allowed");
  assert.equal(factVerdict("Learn how to earn $500 a week from home.").status, "not_allowed");
});

test("speaking to the reader's personal traits is not allowed (Meta's rule)", () => {
  assert.equal(factVerdict("Are you a veteran looking for work?").status, "not_allowed");
});

test("'best', '#1' and 'certified' need the owner's word, then pass", () => {
  assert.equal(factVerdict("Best bread in Akron.").status, "needs_proof");
  assert.equal(factVerdict("Best bread in Akron.", { proven: true }).status, "ok");
  assert.equal(factVerdict("We are a certified organic farm.").status, "needs_proof");
});

test("only facts that pass are usable; an unproven 'best' is held back", () => {
  const p = bakery({ facts: ["We bake sourdough every morning.", "Best bread in Akron.", "Our bread cures colds."] });
  assert.deepEqual(usableFacts(p), ["We bake sourdough every morning."]);
  assert.deepEqual(usableFacts({ ...p, proven: ["Best bread in Akron."] }), ["We bake sourdough every morning.", "Best bread in Akron."]);
});

test("a saved fact passes word for word; a new or reworded one is refused", () => {
  const p = bakery();
  assert.equal(businessBodyProblem("Hi neighbors! We bake sourdough every morning. Stop by Rosie's Bakery and take a look.", p), null);
  assert.match(businessBodyProblem("We bake the best sourdough in Ohio.", p), /isn't one of the facts you saved/);
  assert.match(businessBodyProblem("We bake sourdough every single morning.", p), /isn't one of the facts you saved/);
});

test("the owner's call to action counts as theirs", () => {
  assert.equal(businessBodyProblem("Call 330-555-0100 to order.", bakery()), null);
});

test("claims, links and over-long posts are refused even if the AI wrote them", () => {
  const p = bakery();
  assert.match(businessBodyProblem("This bread cures colds.", p), /Health claims/);
  assert.match(businessBodyProblem("Visit https://x.example now.", p), /link/);
  assert.match(businessBodyProblem(Array(70).fill("bread").join(" "), p), /over 60 words/);
  assert.match(businessBodyProblem("", p), /empty/);
});

test("the plain fallback always passes its own check", () => {
  const p = bakery();
  assert.equal(businessBodyProblem(businessFallback(p), p), null);
});

test("the prompt lists only usable facts", () => {
  const prompt = businessPrompt(bakery({ facts: ["We bake sourdough every morning.", "Our bread cures colds."] }));
  assert.match(prompt, /We bake sourdough every morning\./);
  assert.doesNotMatch(prompt, /cures colds/);
});

test("profiles are tidied: capped, de-duplicated, safe link, stale proof dropped", () => {
  const p = normalizeBusinessProfile({
    name: "  Rosie's   Bakery ",
    facts: [...Array(20).fill(0).map((_, i) => `Fact number ${i}.`), "Fact number 0."],
    link: "javascript:alert(1)",
    proven: ["Not a saved fact."],
  });
  assert.equal(p.name, "Rosie's Bakery");
  assert.equal(p.facts.length, MAX_FACTS);
  assert.equal(p.link, "");
  assert.deepEqual(p.proven, []);
  assert.equal(normalizeBusinessProfile({ link: "rosiesbakery.example" }).link, "https://rosiesbakery.example/");
});

test("ready only with a name and at least one usable fact", () => {
  assert.equal(businessReady(bakery()).ready, true);
  assert.equal(businessReady(bakery({ name: "" })).ready, false);
  assert.equal(businessReady(bakery({ facts: ["Our bread cures colds."] })).ready, false);
});

test("a call to action that makes a promise is left off the post", () => {
  const p = bakery({ action: "Order now, satisfaction guaranteed." });
  assert.equal(assembleBusinessPost(p, "We bake sourdough every morning."), "We bake sourdough every morning.\n\nhttps://rosiesbakery.example/");
  assert.match(businessBodyProblem("Order now, satisfaction guaranteed.", p), /Guarantees/);
});

test("the finished post has no #ad and puts the call to action and link on their own lines", () => {
  const post = assembleBusinessPost(bakery(), "We bake sourdough every morning.");
  assert.equal(post, "We bake sourdough every morning.\n\nCall 330-555-0100 to order.\n\nhttps://rosiesbakery.example/");
  assert.doesNotMatch(post, /#ad/);
});
