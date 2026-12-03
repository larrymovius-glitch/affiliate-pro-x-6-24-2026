import assert from "node:assert/strict";
import test from "node:test";
import { draftVendorQuestion, safePostVerdict } from "../api/_lib/safePost.js";

// SafePost's three answers: Safe, Not allowed, Ask the vendor. The third is
// never skipped or guessed past, and the question it drafts is only ever a
// draft: nothing here sends anything.

const p = (over = {}) => ({
  id: "p1",
  name: "Advanced Amino Formula",
  url: "https://www.advancedbionutritionals.com/aminos",
  category: "digistore24",
  creative_rule: "own_or_official",
  image_source: "own",
  image_url: "https://apx.amhere4utoday.com/product-images/advanced-amino-formula.jpg",
  ...over,
});

test("checked vendor with an allowed picture is Safe", () => {
  assert.equal(safePostVerdict(p()).status, "safe");
  assert.equal(draftVendorQuestion(p()), null);
});

test("a vendor nobody has checked is Ask the vendor, never Safe", () => {
  const v = safePostVerdict(p({ creative_rule: null }));
  assert.equal(v.status, "ask_vendor");
  assert.equal(v.ask, "unchecked");
  const q = draftVendorQuestion(p({ creative_rule: null }), { senderName: "Larry" });
  assert.match(q.subject, /Advanced Amino Formula/);
  assert.match(q.body, /May I promote Advanced Amino Formula on Facebook, TikTok and Instagram\?/);
  assert.match(q.body, /affiliate kit/);
  assert.match(q.body, /Larry$/);
});

test("wording with no recorded source asks the vendor to confirm it", () => {
  const prod = p({ approved_copy: "A daily amino blend.", approved_copy_source: "" });
  assert.equal(safePostVerdict(prod).ask, "wording_source");
  assert.match(draftVendorQuestion(prod).body, /"A daily amino blend\."/);
});

test("Shopify's name without written permission asks Shopify, not guessed", () => {
  const shop = p({ name: "Shopify", url: "https://www.shopify.com/free-trial", category: "impact" });
  const v = safePostVerdict(shop);
  assert.equal(v.status, "ask_vendor");
  assert.equal(v.ask, "brand_permission");
  assert.match(draftVendorQuestion(shop).body, /Shopify name/);
});

test("a known rule that says no is Not allowed, not a question", () => {
  assert.equal(safePostVerdict(p({ image_source: "sales_page" })).status, "not_allowed");
  assert.equal(safePostVerdict(p({ creative_rule: "unaltered", image_source: "own" })).status, "not_allowed");
  assert.equal(safePostVerdict(p({ creative_rule: "unaltered", image_source: "official" })).status, "safe");
});

test("eBay items are Safe on the listing's own photos and facts", () => {
  const item = { name: "Kitsch Heatless Curler", url: "https://www.ebay.com/itm/227501213273", category: "ebay" };
  assert.equal(safePostVerdict(item).status, "safe");
});

test("TikTok bans are flagged alongside the vendor answer", () => {
  const v = safePostVerdict(p({ name: "Java Burn" }));
  assert.match(v.tiktok || "", /TikTok bans/);
});

test("the drafted question makes no claim about the product", () => {
  const { body } = draftVendorQuestion(p({ creative_rule: null }));
  assert.doesNotMatch(body, /\b(cure|heal|lose weight|guarantee|proven|results)\b/i);
});
