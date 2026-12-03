// SafePost's answer for one product: Safe, Not allowed, or Ask the vendor.
//
// Every check has three outcomes, never two (docs/policies-and-procedures.md
// rule 1). The third one is what makes SafePost different: when a vendor's
// rules are unclear or unchecked, nothing is guessed -- the owner gets a
// polite question, already written, to send to the vendor's affiliate team.
// The app never sends it: messages go out only from the owner's own email.
//
// Pure (no Supabase, no fetch) so the Products page and the tests can both
// use it.

import { productFlags, tiktokRule, vendorCreativeCheck } from "./platformRules.js";
import { detectNetwork, isShopifyUrl } from "./tracking.js";

function hostOf(url) {
  try {
    return new URL(String(url || "")).hostname;
  } catch {
    return "";
  }
}

function isEbay(product) {
  return detectNetwork(hostOf(product?.url), String(product?.category || "").split("_")[0]) === "ebay";
}

/**
 * @typedef {{ status: "safe" | "not_allowed" | "ask_vendor", reason: string, ask?: "unchecked" | "wording_source" | "brand_permission", tiktok?: string }} SafePostVerdict
 */

/**
 * @param {any} product a products row
 * @returns {SafePostVerdict}
 */
export function safePostVerdict(product) {
  const name = product?.name || "This product";
  const ebay = isEbay(product);
  const tiktok = tiktokRule(product, { isEbay: ebay });
  const tiktokNote = tiktok?.status === "banned" ? "TikTok bans this kind of product in affiliate posts." : undefined;

  if (ebay) return { status: "safe", reason: "eBay items use the listing's own photos and facts.", tiktok: tiktokNote };

  const creative = /** @type {{ ok: boolean, escalate?: boolean, reason?: string }} */ (vendorCreativeCheck(product));
  if (!creative.ok && creative.escalate) {
    return { status: "ask_vendor", ask: "brand_permission", reason: creative.reason, tiktok: tiktokNote };
  }
  if (!product?.creative_rule) {
    return {
      status: "ask_vendor",
      ask: "unchecked",
      reason: `Nobody has checked ${name}'s vendor rules yet, so it isn't known which pictures and wording are allowed.`,
      tiktok: tiktokNote,
    };
  }
  if (String(product?.approved_copy || "").trim() && !String(product?.approved_copy_source || "").trim()) {
    return {
      status: "ask_vendor",
      ask: "wording_source",
      reason: `Wording is saved for ${name}, but not where it came from, so it can't be confirmed as the vendor's.`,
      tiktok: tiktokNote,
    };
  }
  if (product.creative_rule === "unaltered") {
    if (product.image_source === "official" && product.image_url) {
      return { status: "safe", reason: "Only the vendor's own picture, posted unchanged, with no claims.", tiktok: tiktokNote };
    }
    return { status: "not_allowed", reason: `${name}'s vendor allows only its own pictures, posted unchanged, and none is saved yet.`, tiktok: tiktokNote };
  }
  if (!creative.ok) return { status: "not_allowed", reason: creative.reason, tiktok: tiktokNote };

  const flags = productFlags(product);
  if (flags.weightLoss || flags.getRich) {
    return { status: "safe", reason: "Vendor rules are met. Post this kind of offer by hand.", tiktok: tiktokNote };
  }
  return { status: "safe", reason: "Vendor rules are checked and the saved picture is allowed.", tiktok: tiktokNote };
}

/**
 * The question for the owner to send to the vendor's affiliate team. Only for
 * an "ask_vendor" verdict; returns null otherwise. Plain, polite, and makes
 * no claim about the product.
 *
 * @param {any} product
 * @param {{ senderName?: string }} [opts]
 * @returns {{ subject: string, body: string } | null}
 */
export function draftVendorQuestion(product, { senderName = "" } = {}) {
  const verdict = safePostVerdict(product);
  if (verdict.status !== "ask_vendor") return null;
  const name = product?.name || "your product";

  let questions;
  if (verdict.ask === "brand_permission") {
    const brand = isShopifyUrl(product?.url) ? "Shopify" : "your brand";
    questions = [
      `May I use the ${brand} name in short social media posts and video ads?`,
      "If yes, could you confirm that in writing, so I have it on record?",
    ];
  } else if (verdict.ask === "wording_source") {
    const copy = String(product.approved_copy).trim().replace(/\s+/g, " ");
    const excerpt = copy.length > 300 ? `${copy.slice(0, 300)}...` : copy;
    questions = [
      `I have this wording saved for ${name}:\n"${excerpt}"`,
      "Is this wording approved for affiliates to use in social media posts?",
      "If not, could you send me the wording you'd like affiliates to use?",
    ];
  } else {
    questions = [
      `May I promote ${name} on Facebook, TikTok and Instagram?`,
      "Which pictures and videos may I use: only yours, or ones I make myself too? May I use AI-made video?",
      "Is there approved wording I should use, and anything I must never say?",
    ];
  }

  const body = [
    "Hi,",
    "",
    `I'm an affiliate promoting ${name}. Before I post anything, I want to make sure I follow your rules.`,
    "",
    ...questions.map((q, i) => `${i + 1}. ${q}`),
    "",
    "If you have an affiliate kit (approved pictures, videos or wording), could you send me the link?",
    "",
    "Thank you,",
    senderName.trim() || "",
  ].join("\n").trimEnd();

  return { subject: `Question about promoting ${name} on social media`, body };
}
