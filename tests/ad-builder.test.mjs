import assert from "node:assert/strict";
import test from "node:test";
import {
  EMPTY, EXAMPLE, buildMayaRequest, buildPrompt, checkSummary, checklistFor,
  isBannedCategory, planIncludesVideo, runChecks, TEMPLATES,
} from "../src/lib/adBuilder.js";
import { canMakeVideoAds, executeTool } from "../api/_lib/assistantTools.js";

// The Ad Builder (/ad-builder, /ad-studio) writes the ad plan as text; making
// the video is the paid part. These pin both halves: what the free text
// refuses to write, and that the video tool itself refuses a free account
// before anything that costs money happens.

const brief = (over = {}) => ({ ...EXAMPLE, ...over });
const levels = (s) => runChecks(s).map((c) => c.level);

test("the example product passes the rules check", () => {
  assert.equal(checkSummary(runChecks(brief())), "All clear");
  assert.match(buildPrompt(brief()), /PRODUCT: Heatless curling rod from SilkCurl/);
});

test("fake-review, promise and timing wording is flagged", () => {
  const list = runChecks(brief({ facts: "I tried it and it's guaranteed to work in 3 days" }));
  assert.equal(checkSummary(list), "2 to fix");
  assert.ok(list.some((c) => /personal review/.test(c.msg)));
  assert.ok(list.some((c) => /Promises a result/.test(c.msg)));
  assert.ok(list.some((c) => c.level === "warn" && /Mentions a time/.test(c.msg)));
});

test("health, weight and income claims are each stopped", () => {
  for (const facts of ["Cures headaches", "Lose 20 lbs fast", "Make $500 a week from home", "8-hour wear"]) {
    assert.ok(levels(brief({ facts })).some((l) => l !== "ok"), facts);
  }
});

test("weight-loss and make-money products get no instruction and no video request, on any platform", () => {
  for (const category of ["weightloss", "money"]) {
    assert.ok(isBannedCategory(category));
    for (const platform of ["TikTok", "Instagram Reels", "YouTube Shorts", "Facebook Reels"]) {
      const s = brief({ category, platform });
      assert.equal(buildPrompt(s), null);
      assert.equal(buildMayaRequest(s), null);
      assert.equal(runChecks(s)[0].level, "bad");
    }
  }
});

test("a supplement is allowed with the FDA line, the adults-only step and its checklist items", () => {
  const s = brief({ category: "supplement" });
  assert.equal(runChecks(s)[0].level, "warn");
  assert.match(buildPrompt(s), /Food and Drug Administration/);
  const items = checklistFor("supplement").flatMap((g) => g.items.map((i) => i.id));
  assert.ok(items.includes("fda") && items.includes("adult"));
  const plain = checklistFor("beauty").flatMap((g) => g.items.map((i) => i.id));
  assert.ok(!plain.includes("fda") && !plain.includes("adult"));
});

test("every template builds, and the presenter is told never to review", () => {
  for (const t of TEMPLATES) {
    const out = buildPrompt(brief({ template: t.id }));
    assert.ok(out.length > 200, t.id);
    assert.match(out, /never review/);
  }
  assert.match(buildPrompt(brief({ template: "story" })), /never make them up/);
  assert.match(buildPrompt(brief({ template: "carousel" })), /Never draw the product/);
});

test("an empty form asks for a product and facts instead of saying all clear", () => {
  const list = runChecks({ ...EMPTY });
  assert.equal(checkSummary(list), "2 to check");
  assert.equal(buildMayaRequest({ ...EMPTY }), null);
});

test("the request handed to Maya names the product and only the facts given", () => {
  const ask = buildMayaRequest(brief());
  assert.match(ask, /"Heatless curling rod" by SilkCurl/);
  assert.match(ask, /No heat used/);
  assert.match(ask, /vertical/);
});

test("only paid plans make videos, and the page and server agree", () => {
  const cases = [
    [null, false], [{ id: "a" }, false], [{ id: "a", subscription_tier: "free" }, false],
    [{ id: "a", subscription_tier: "pro" }, true], [{ id: "a", subscription_tier: "veteran_free" }, true],
    [{ id: "a", subscription_tier: "free", role: "admin" }, true],
  ];
  for (const [user, ok] of cases) {
    assert.equal(canMakeVideoAds(user), ok, JSON.stringify(user));
    assert.equal(planIncludesVideo(user), ok, JSON.stringify(user));
  }
});

test("create_video_ad refuses a free account before reading products or spending a render", async () => {
  const boom = () => { throw new Error("must not be reached"); };
  const D = { Product: { filter: boom }, AdCreative: { create: boom } };
  const videoAds = { videoAdsConfigured: () => true, submitAdVideoRender: boom, synthesizeSpeechBuffer: boom };
  for (const user of [{ id: "me" }, { id: "me", subscription_tier: "free" }]) {
    const out = await executeTool("create_video_ad", { product_id: "p1" }, { user, D, videoAds, invokeLLM: boom });
    assert.equal(out.upgrade, true);
    assert.match(out.error, /paid APX plans/);
  }
});
