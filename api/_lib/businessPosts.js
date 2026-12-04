// SafePost's My Business Mode: posts for the member's OWN business (a bakery,
// a lawn service, a coach), not an affiliate product.
//
// Same idea as the facts-only check for vendor products (facebookPosts.js):
// the AI may only state facts the owner wrote down about their own business,
// word for word. Anything else is refused and replaced with plain wording.
//
// Each fact the owner saves gets three possible answers, never two
// (docs/policies-and-procedures.md rule 1):
//   - ok: an ordinary statement about their business;
//   - not allowed: health cures, guarantees, money promises, or talking about
//     the reader's personal traits -- the things platforms remove posts for;
//   - needs proof: "best", "#1", "certified", "award-winning", "doctor
//     recommended" and the like. Fine if true, but only the owner knows, so it
//     is kept only after the owner says they can show proof.
//
// No #ad: this is the owner talking about their own business, not a paid
// endorsement. Pure (no Supabase, no fetch) so the page and the tests share it.

import { normalizeSentence, splitSentences } from "./adScripts.js";
import { PERSONAL_ATTRIBUTE, statesFact } from "./facebookPosts.js";

export const MAX_FACTS = 12;
export const MAX_FACT_CHARS = 200;
const MAX_NAME_CHARS = 80;
const MAX_ACTION_CHARS = 140;
const MAX_BODY_WORDS = 60;

export const EMPTY_BUSINESS = Object.freeze({ name: "", facts: [], action: "", link: "", proven: [] });

// What platforms (and the FTC) act on in a small business's own posts.
const NOT_ALLOWED = [
  {
    test: /\b(cures?|cured|treats?|treatment for|heals?|healing|prevents? (disease|illness|cancer|covid)|disease|diabetes|cancer|covid|anxiety|depression|arthritis)\b/i,
    reason: "Health claims (cures, treats, heals, names an illness) get posts removed unless a doctor-level claim is proven. Say what you sell, not what it fixes.",
  },
  {
    test: /\b(guarantee[ds]?|guaranteed|risk[- ]free|100% (safe|effective|results)|miracle|no risk)\b/i,
    reason: "Guarantees and \"risk-free\" are promises platforms treat as misleading. Leave them out of posts.",
  },
  {
    test: /\b(make|earn|making|earning) (money|\$|cash|income)|\bget rich\b|\bpassive income\b|\$\s?\d+[,\d]*\s*(a|per|\/)\s*(day|week|month)/i,
    reason: "Money promises (\"earn $500 a week\") break platforms' income-claim rules.",
  },
];

// True claims are fine, but only the owner can say they're true.
const NEEDS_PROOF =
  /\b(best|#\s?1|number one|no\.? ?1|top[- ]rated|award[- ]winning|certified|licensed|accredited|clinically|proven|doctor[- ]recommended|lowest price|cheapest|fastest|only one in|voted)\b/i;

// Greeting and visit words a local business uses ("stop by", "come see us")
// that say nothing about what it sells. Taken out before the facts test, on
// top of the neutral words facebookPosts.statesFact already allows.
const GREETING_WORDS =
  /\b(hi|hello|hey|welcome|everyone|folks|friends|neighbors|neighbours|stop|by|swing|drop|visit|come|us|today|this|week|weekend|anytime|soon|glad|happy|love|thanks|thank)\b/gi;

function withoutGreetings(sentence) {
  return String(sentence || "").replace(GREETING_WORDS, " ");
}

function clip(value, max) {
  return String(value ?? "").replace(/\s+/g, " ").trim().slice(0, max);
}

/**
 * One saved fact, judged.
 *
 * @param {string} fact
 * @param {{ proven?: boolean }} [opts] proven: the owner said they can show proof
 * @returns {{ status: "ok" | "not_allowed" | "needs_proof", reason?: string }}
 */
export function factVerdict(fact, { proven = false } = {}) {
  const text = String(fact || "");
  if (PERSONAL_ATTRIBUTE.test(text)) {
    return {
      status: "not_allowed",
      reason: "It talks about the reader's personal traits (\"you're a veteran\", \"struggling with your weight?\"). Meta removes posts that do that. Say who it's for instead: \"for veterans\".",
    };
  }
  for (const rule of NOT_ALLOWED) {
    if (rule.test.test(text)) return { status: "not_allowed", reason: rule.reason };
  }
  if (NEEDS_PROOF.test(text) && !proven) {
    return {
      status: "needs_proof",
      reason: "Words like \"best\", \"#1\" or \"certified\" are fine only if you can show proof. Tick the box if you can, or reword it.",
    };
  }
  return { status: "ok" };
}

function safeLink(value) {
  const text = clip(value, 300);
  if (!text) return "";
  try {
    const url = new URL(/^https?:\/\//i.test(text) ? text : `https://${text}`);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : "";
  } catch {
    return "";
  }
}

/**
 * Tidies what the owner typed into what gets saved: trimmed, capped, at most
 * MAX_FACTS facts (one sentence each), and `proven` kept only for facts that
 * are still there.
 */
export function normalizeBusinessProfile(input) {
  const raw = input && typeof input === "object" ? input : {};
  const facts = [];
  for (const f of Array.isArray(raw.facts) ? raw.facts : []) {
    const text = clip(f, MAX_FACT_CHARS);
    if (text && !facts.some((x) => normalizeSentence(x) === normalizeSentence(text))) facts.push(text);
    if (facts.length >= MAX_FACTS) break;
  }
  const proven = (Array.isArray(raw.proven) ? raw.proven : [])
    .map((p) => clip(p, MAX_FACT_CHARS))
    .filter((p) => facts.some((f) => normalizeSentence(f) === normalizeSentence(p)));
  return {
    name: clip(raw.name, MAX_NAME_CHARS),
    facts,
    action: clip(raw.action, MAX_ACTION_CHARS),
    link: safeLink(raw.link),
    proven,
  };
}

function isProven(profile, fact) {
  return (profile.proven || []).some((p) => normalizeSentence(p) === normalizeSentence(fact));
}

/** The facts a post may use: saved, and judged ok (with proof where needed). */
export function usableFacts(profile) {
  const p = normalizeBusinessProfile(profile);
  return p.facts.filter((f) => factVerdict(f, { proven: isProven(p, f) }).status === "ok");
}

/** The call to action, only if it passes the same check as a fact (no proof option). */
export function usableAction(profile) {
  const p = normalizeBusinessProfile(profile);
  return p.action && factVerdict(p.action).status === "ok" ? p.action : "";
}

/** Whether the profile has enough to write a post from. */
export function businessReady(profile) {
  const p = normalizeBusinessProfile(profile);
  if (!p.name) return { ready: false, reason: "Add your business name first." };
  if (!usableFacts(p).length) return { ready: false, reason: "Add at least one thing you sell or do that passes the check." };
  return { ready: true };
}

/**
 * Why a post body can't be used, or null when it can. Every sentence that says
 * anything about the business beyond naming it and inviting a look must be one
 * of the owner's usable facts, word for word (whole sentences only, so a
 * dropped "not" can't flip one), or the owner's own call to action.
 */
export function businessBodyProblem(body, profile) {
  const p = normalizeBusinessProfile(profile);
  const text = String(body || "").trim();
  if (!text) return "The post is empty.";
  if (text.split(/\s+/).length > MAX_BODY_WORDS) return `It's over ${MAX_BODY_WORDS} words. Shorter posts get read.`;
  if (/https?:\/\/|www\./i.test(text)) return "Leave the link out of the wording. APX adds your link on its own line.";
  if (PERSONAL_ATTRIBUTE.test(text)) return "It talks about the reader's personal traits, which Meta removes posts for.";
  for (const rule of NOT_ALLOWED) if (rule.test.test(text)) return rule.reason;

  const allowed = [...usableFacts(p), usableAction(p)].map(normalizeSentence).filter(Boolean);
  const named = { name: p.name };
  for (const sentence of splitSentences(text)) {
    if (!statesFact(withoutGreetings(sentence), named)) continue;
    if (!allowed.includes(normalizeSentence(sentence))) {
      return `"${sentence}" isn't one of the facts you saved, word for word. Posts can only say what you wrote about your business.`;
    }
  }
  return null;
}

/** Plain wording used when a draft fails: names the business, invites a look. */
export function businessFallback(profile) {
  const p = normalizeBusinessProfile(profile);
  return `Here's a look at ${p.name || "my business"}. If it sounds like something for you, take a look and decide for yourself.`;
}

/** The instruction for the AI. The check above is what enforces it. */
export function businessPrompt(profile) {
  const p = normalizeBusinessProfile(profile);
  const facts = usableFacts(p);
  return [
    "Write the middle of a short social media post for a small business, in the owner's friendly first-person voice. Write 2 or 3 sentences, under 50 words.",
    "Name the business and invite people to take a look.",
    "If you describe the business at all, copy ONE or TWO of the owner's lines below word for word, exactly as written. Never reword them and never add any other fact, price, number, quality or claim.",
    "Strict rules: no health or results claims, no guarantees, no money promises, nothing about the reader's personal traits, no links, no hashtags, no emojis.",
    "Return only the sentences, nothing else.",
    "",
    `Business: ${p.name}`,
    "Owner's lines:",
    ...facts.map((f) => `- ${f}`),
  ].join("\n");
}

/** The finished post: wording, then the owner's call to action and link, each on its own line. */
export function assembleBusinessPost(profile, body) {
  const p = normalizeBusinessProfile(profile);
  return [String(body || "").trim(), usableAction(p), p.link].filter(Boolean).join("\n\n");
}
