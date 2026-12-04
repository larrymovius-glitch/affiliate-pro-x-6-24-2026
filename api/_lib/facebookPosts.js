// Facebook Page auto-posting: which product goes out next, what the post
// says, and the Graph API calls that publish it. Kept free of Supabase and
// fetch so tests can pin every refusal (policies rule 3).
//
// Three outcomes for every product, never two (policies rule 1):
//   - post it (with its picture only when the vendor allows that picture);
//   - skip it, because a rule says no;
//   - hold it for the owner, because nobody has checked the vendor's rules
//     yet, or the category is one where a wrong guess can cost the account.
// Held products are counted and shown on the Social page, never guessed at.

import { normalizeSentence, splitSentences, SUPPLEMENT_CLAIM, usableSentences } from "./adScripts.js";
import { FDA_DISCLAIMER, productFlags, vendorCreativeCheck } from "./platformRules.js";
import { detectNetwork, shareUrlFor } from "./tracking.js";

// Same test as autoProductImages.isEbayProduct, kept here so this file has no
// Node-only imports: the public SafePost page runs these checks in the browser.
function isEbayProduct(p) {
  let host = "";
  try {
    host = new URL(String(p?.url || "")).hostname;
  } catch {
    host = "";
  }
  return detectNetwork(host, String(p?.category || "").split("_")[0]) === "ebay";
}

export const GRAPH_VERSION = "v23.0";
export const GRAPH = `https://graph.facebook.com/${GRAPH_VERSION}`;
// Facebook takes video uploads on its own host.
export const GRAPH_VIDEO = `https://graph-video.facebook.com/${GRAPH_VERSION}`;
export const DIALOG_URL = `https://www.facebook.com/${GRAPH_VERSION}/dialog/oauth`;
// pages_manage_posts needs the other two alongside it to find the Page and
// read back what it published.
export const SCOPES = "pages_show_list,pages_read_engagement,pages_manage_posts";

export const DISCLOSURE = "#ad — I may earn a commission if you buy through my link.";
// The same product doesn't go out twice inside this window.
export const REPOST_AFTER_DAYS = 14;
const MAX_BODY_WORDS = 60;

const INCOME_CLAIM = /\$\s?\d|\bearn(s|ed|ing)?\b|\bincome\b|\bprofits?\b|\bmoney\b|\brich\b|\bguarantee\w*/i;
const LINKISH = /https?:\/\/|www\.|#\w/i;

// Meta's personal-attributes rule: a post must never say or imply that it
// knows something personal about the reader -- "you're a veteran", "struggling
// with your diabetes?", "other disabled folks like you". "For veterans" is
// fine; "you are a veteran" is not. Errs toward refusing: a refused sentence
// costs a rewrite, an ad that targets someone's disability or money troubles
// can cost the Page. https://transparency.meta.com/policies/ad-standards/
const ATTRIBUTE_WORDS =
  "veterans?|vets?|service ?members?|disab\\w*|handicap\\w*|wheelchair|homeless|diabet\\w*|depress\\w*|anxiety|ptsd|cancer|arthritis|neuropath\\w*|overweight|obes\\w*|bankrupt\\w*|debts?|broke|poor|unemployed|jobless|low[- ]income|credit scores?|divorc\\w*|pregnan\\w*|gay|lesbian|transgender|christians?|muslims?|jewish|catholics?|hispanic|latin[oa]s?|african americans?|seniors?|elderly|criminal record|felon\\w*";
export const PERSONAL_ATTRIBUTE = new RegExp(
  `\\b(you|you're|youre|you are|are you|your|yourself)\\b[^.!?\\n]{0,40}\\b(${ATTRIBUTE_WORDS})\\b|\\b(${ATTRIBUTE_WORDS})\\b[^.!?\\n]{0,15}\\b(like you|such as you|like yourself)\\b`,
  "i"
);

/**
 * Whether a product may go out on the owner's Facebook Page unattended.
 *
 * @returns {{ status: "post", withImage: boolean } | { status: "skip" | "hold", reason: string }}
 */
export function facebookEligibility(product, link) {
  if (!product || product.is_active === false) return { status: "skip", reason: "Product is switched off." };
  if (!link || link.is_active === false || !link.short_code) return { status: "skip", reason: "No active tracked link." };

  const creative = /** @type {{ ok: boolean, escalate?: boolean, reason?: string }} */ (vendorCreativeCheck(product));
  // Shopify's name can't appear in social posts without its written OK.
  if (!creative.ok && creative.escalate) return { status: "hold", reason: creative.reason };
  if (!product.creative_rule) {
    return { status: "hold", reason: "The vendor's rules haven't been checked yet, so it isn't known whether social posts are allowed." };
  }
  if (product.creative_rule === "unaltered") {
    // The vendor's own picture, posted as supplied, under a caption of ours
    // that makes no claim: nothing of theirs is altered. Anything else of
    // theirs -- an AI video, an edited banner -- is (videoFor refuses those).
    if (product.image_source === "official" && product.image_url) {
      const flags = productFlags(product);
      if (flags.weightLoss || flags.getRich) {
        return { status: "hold", reason: "Weight-loss and make-money offers go out by hand." };
      }
      return { status: "post", withImage: true };
    }
    return { status: "skip", reason: "The vendor allows only its own ads, posted exactly as supplied, and no official picture is saved yet." };
  }

  const flags = productFlags(product);
  if (flags.weightLoss) {
    return { status: "hold", reason: "Weight-loss products are a category Facebook watches closely; post these yourself." };
  }
  if (flags.getRich) {
    return { status: "hold", reason: "Make-money offers are a category Facebook watches closely; post these yourself." };
  }

  return { status: "post", withImage: Boolean(creative.ok && product.image_url) };
}

/**
 * The next product to post for one owner, or null when nothing qualifies.
 *
 * Videos come from ad_assets: only ones tied to a product, and only where the
 * vendor's rules allow footage of that kind (official_only vendors need one
 * marked official).
 *
 * @param {{ products: any[], links: any[], recentPosts: { product_id?: string, published_at?: string }[], videos?: any[], now?: Date }} input
 */
export function pickNextPost(input) {
  const { options, held } = pickPostOptions({ ...input, count: 1 });
  return { next: options[0] || null, held };
}

/**
 * Up to `count` different products to offer the owner today, best first.
 * The owner flicks through them and approves one; nothing here publishes.
 *
 * @param {{ products: any[], links: any[], recentPosts?: { product_id?: string, published_at?: string }[], videos?: any[], now?: Date, count?: number, exclude?: string[] }} input
 */
export function pickPostOptions({ products, links, recentPosts = [], videos = [], now = new Date(), count = 3, exclude = [] }) {
  const cutoff = now.getTime() - REPOST_AFTER_DAYS * 86400000;
  const recentlyPosted = new Set(
    recentPosts
      .filter((p) => p.product_id && new Date(p.published_at || 0).getTime() >= cutoff)
      .map((p) => p.product_id)
  );
  const excluded = new Set(exclude);
  const byId = new Map(products.map((p) => [p.id, p]));

  const held = [];
  const candidates = [];
  const seenProducts = new Set();
  for (const link of links) {
    const product = byId.get(link.product_id);
    if (!product || seenProducts.has(product.id)) continue;
    seenProducts.add(product.id);
    const verdict = facebookEligibility(product, link);
    if (verdict.status === "hold") held.push({ product: product.name, reason: verdict.reason });
    if (verdict.status !== "post" || recentlyPosted.has(product.id) || excluded.has(product.id)) continue;
    candidates.push({ product, link, withImage: verdict.withImage, video: videoFor(product, videos) });
  }

  // Video gets the most reach, then a picture; then what people already click.
  candidates.sort(
    (a, b) =>
      Number(Boolean(b.video)) - Number(Boolean(a.video)) ||
      Number(b.withImage) - Number(a.withImage) ||
      (b.link.clicks || 0) - (a.link.clicks || 0)
  );
  return { options: candidates.slice(0, Math.max(0, count)), held };
}

/** The newest video for this product whose footage the vendor's rules allow, or null. */
export function videoFor(product, videos = []) {
  const usable = videos
    .filter((v) => v?.product_id === product.id && v.file_type === "video" && v.file_url)
    .filter((v) => vendorCreativeCheck(product, { footage: true, footageIsOfficial: v.is_official === true }).ok)
    .sort((a, b) => String(b.created_at || "").localeCompare(String(a.created_at || "")));
  return usable[0] || null;
}

// Words that only name, point at or invite -- they tell the reader nothing
// about the product. A sentence made only of these (plus the product's own
// name) is not a claim. Any other word makes the sentence count as stating a
// fact, which must then come word for word from an approved source. Errs
// toward counting: a sentence wrongly counted is replaced by plain wording; a
// fact wrongly let through is a claim nobody approved.
const NEUTRAL_WORDS = new Set(
  (
    "a an the this that these those it its it's i i'm i've i'd me my we we're our you you'd your yourself " +
    "here here's there there's just came come across found find spotted ran into saw seen noticed " +
    "sharing share shared wanted want to thought think might may could would if sounds sound like " +
    "something someone for of on in at with about and or but so take took have look looking peek " +
    "check out see whether fits fit suits suit right decide yourselves worth curious more learn " +
    "details read up tap link below above bio page one option pick product item thing quick " +
    "who knows maybe please feel free give glance"
  ).split(/\s+/)
);

/** Whether a sentence, once the product's own name is taken out, says anything about the product. */
export function statesFact(sentence, product) {
  return stripName(sentence, product)
    .toLowerCase()
    .replace(/[‘’]/g, "'")
    .split(/[^a-z0-9'#%$]+/)
    .map((w) => w.replace(/^'+|'+$/g, ""))
    .filter(Boolean)
    .some((w) => !NEUTRAL_WORDS.has(w));
}

function stripName(sentence, product) {
  const name = String(product?.name || "").trim();
  if (!name) return sentence;
  return sentence.replace(new RegExp(name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "ig"), " ");
}

/**
 * Where the facts in a post may come from: the vendor's approved wording, and
 * for eBay items the listing itself (the seller's own facts, saved by
 * syncEbayTrending). Nothing else -- not the model's memory, not a sales page.
 */
export function approvedFactSources(product) {
  const sources = [];
  const copy = String(product?.approved_copy || "").trim();
  if (copy && String(product?.approved_copy_source || "").trim()) {
    sources.push(...usableSentences(copy, { supplement: productFlags(product).supplement }).usable);
  }
  if (isEbayProduct(product || {}) && String(product?.description || "").trim()) {
    sources.push(...splitSentences(product.description));
  }
  return sources;
}

/**
 * The facts-only check, with all three outcomes (policies rule 1):
 *   - pass: every sentence that states a fact is, word for word, one the vendor
 *     (or the eBay listing) supplied; the rest only name the product and invite;
 *   - refuse: a sentence states a fact that no approved source contains;
 *   - escalate: the product has wording saved but no record of where it came
 *     from, so nobody can say it is the vendor's -- the owner has to.
 *
 * @returns {{ status: "pass" } | { status: "refuse" | "escalate", reason: string, sentence?: string }}
 */
export function factsCheck(body, product) {
  const sentences = splitSentences(body);
  const factual = sentences.filter((s) => statesFact(s, product));
  if (!factual.length) return { status: "pass" };

  const hasCopy = Boolean(String(product?.approved_copy || "").trim());
  const hasSource = Boolean(String(product?.approved_copy_source || "").trim());
  if (hasCopy && !hasSource && !isEbayProduct(product || {})) {
    return {
      status: "escalate",
      reason: "states product facts, but where this product's approved wording came from isn't recorded, so it can't be confirmed as the vendor's",
      sentence: factual[0],
    };
  }

  const allowed = approvedFactSources(product).map(normalizeSentence).filter(Boolean);
  for (const sentence of factual) {
    const key = normalizeSentence(sentence);
    // Whole sentences only: part of an approved sentence can drop a "not" or
    // an "if" and say the opposite of what the vendor approved.
    if (!key || !allowed.includes(key)) {
      return { status: "refuse", reason: "states a product fact that isn't in the vendor's approved wording", sentence };
    }
  }
  return { status: "pass" };
}

/**
 * Whether this member has SafePost's facts-only check switched on. Off unless
 * the profile says so, so APX's own posting is unchanged; SafePost members get
 * it on. Reads profiles.safepost_facts_only (absent column = off).
 */
export function factsOnlyFor(profile) {
  return profile?.safepost_facts_only === true;
}

/**
 * Why a written post body can't be used, or null when it can. The model is
 * told the rules; this is what enforces them. `factsOnly` adds SafePost's
 * facts-only check.
 */
export function bodyProblem(body, product, { factsOnly = false } = {}) {
  const text = String(body || "").trim();
  if (!text) return "empty";
  if (text.split(/\s+/).length > MAX_BODY_WORDS) return "too long";
  if (LINKISH.test(text)) return "has a link or hashtag";
  if (INCOME_CLAIM.test(text)) return "mentions money or a guarantee";
  if (PERSONAL_ATTRIBUTE.test(text)) return "speaks to the reader's personal traits (Meta's personal-attributes rule)";
  if (productFlags(product).supplement && SUPPLEMENT_CLAIM.test(text)) return "makes a health or results claim";
  if (factsOnly) {
    const facts = factsCheck(text, product);
    if (facts.status !== "pass") return facts.reason;
  }
  return null;
}

/** A body that says nothing a vendor or Facebook could object to. */
export function fallbackBody(product) {
  return `Here's something I came across: ${product.name}. If it sounds like something for you, take a look and decide for yourself.`;
}

/** The instruction given to the model for the post body. */
export function bodyPrompt(product, { factsOnly = false } = {}) {
  if (!factsOnly) {
    // APX's own posting, as it was before SafePost.
    const description = String(product.description || "").slice(0, 600);
    return [
      "Write the middle of a short Facebook Page post sharing an affiliate product. Write 1 or 2 sentences, under 45 words, in a friendly first-person voice.",
      "Say plainly what the product is and invite people to take a look and decide for themselves.",
      "Strict rules: no health, disease, weight, body or results claims; no income or money claims; no prices; no words like guaranteed, proven, miracle or secret; no links, no hashtags, no emojis.",
      "Return only the sentences, nothing else.",
      "",
      `Product: ${product.name}`,
      product.category ? `Category: ${product.category}` : "",
      description ? `Description: ${description}` : "",
    ].filter(Boolean).join("\n");
  }
  const facts = approvedFactSources(product).slice(0, 12);
  return [
    "Write the middle of a short Facebook Page post sharing an affiliate product. Write 1 or 2 sentences, under 45 words, in a friendly first-person voice.",
    "Name the product and invite people to take a look and decide for themselves.",
    facts.length
      ? "If you describe the product at all, copy ONE of the approved lines below word for word, exactly as written. Never reword them and never add any other fact, feature, ingredient, number or quality."
      : "Do not describe the product: no features, ingredients, numbers, qualities or how it ships. Only name it and invite a look.",
    "Strict rules: no health, disease, weight, body or results claims; no income or money claims; no prices; no words like guaranteed, proven, miracle or secret; no links, no hashtags, no emojis.",
    "Return only the sentences, nothing else.",
    "",
    `Product: ${product.name}`,
    ...(facts.length ? ["Approved lines:", ...facts.map((f) => `- ${f}`)] : []),
  ].filter(Boolean).join("\n");
}

/**
 * Why a finished post can't be published, or null when it can. Run again at
 * the moment of publishing, so a draft that was fine yesterday is re-checked
 * against today's rules.
 */
export function messageProblem(message) {
  const text = String(message || "");
  if (!text.trim()) return "empty";
  if (!text.startsWith(DISCLOSURE)) return "the #ad disclosure is missing from the top";
  if (PERSONAL_ATTRIBUTE.test(text)) return "speaks to the reader's personal traits (Meta's personal-attributes rule)";
  return null;
}

/** The full post: disclosure first, the tracked link on its own line, the FDA line for supplements. */
export function assemblePost({ product, link, body, origin }) {
  const url = shareUrlFor(link, origin);
  const parts = [DISCLOSURE, body.trim(), url];
  if (productFlags(product).supplement) parts.push(FDA_DISCLAIMER);
  return parts.join("\n\n");
}

/** Which Page to post to: one named for the app if there is one, else the first the person can post on. */
export function choosePage(pages = []) {
  const usable = pages.filter(
    (p) => p?.id && p?.access_token && (!Array.isArray(p.tasks) || p.tasks.includes("CREATE_CONTENT"))
  );
  return usable.find((p) => /\bapx\b|affiliate\s*pro/i.test(p.name || "")) || usable[0] || null;
}

/**
 * Page ids the person granted, read from a debug_token response. Pages owned
 * by a business portfolio often don't come back from /me/accounts unless the
 * app also holds business_management, but Login for Business still records
 * which Pages were ticked as the target_ids of each granted scope.
 */
export function pageIdsFromGranularScopes(debugData) {
  const wanted = new Set(["pages_manage_posts", "pages_show_list", "pages_read_engagement"]);
  const ids = new Set();
  for (const s of debugData?.data?.granular_scopes || []) {
    if (!wanted.has(s?.scope)) continue;
    for (const id of s.target_ids || []) ids.add(String(id));
  }
  return [...ids];
}

/** The Graph API request that publishes the post. */
export function publishRequest({ pageId, pageToken, message, imageUrl, videoUrl }) {
  if (videoUrl) {
    return {
      url: `${GRAPH_VIDEO}/${encodeURIComponent(pageId)}/videos`,
      body: new URLSearchParams({ file_url: videoUrl, description: message, access_token: pageToken }),
    };
  }
  if (imageUrl) {
    return {
      url: `${GRAPH}/${encodeURIComponent(pageId)}/photos`,
      body: new URLSearchParams({ url: imageUrl, caption: message, access_token: pageToken }),
    };
  }
  return {
    url: `${GRAPH}/${encodeURIComponent(pageId)}/feed`,
    body: new URLSearchParams({ message, access_token: pageToken }),
  };
}

/** True when Facebook says the stored token no longer works and only reconnecting will fix it. */
export function needsReconnect(error) {
  return Number(error?.code) === 190 || Number(error?.error_subcode) === 460 || Number(error?.error_subcode) === 463;
}
