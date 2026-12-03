// The Ad Builder's logic, kept free of React so tests/ad-builder.test.mjs can
// pin it. It writes the ad *plan* (script, voice lines, presenter prompt,
// caption) as text for the person's own AI. Making the video is APX's paid
// part and goes through Maya's create_video_ad, which enforces the plan check
// and every vendor rule server-side (see canMakeVideoAds in
// api/_lib/assistantTools.js).
//
// The banned categories mirror TikTok's Branded Content Policy as read in late
// 2026 (weight-loss supplements, get-rich offers) -- the same lines
// api/_lib/platformRules.js draws for products already in APX.

export const TEMPLATES = [
  { id: "q15", name: "15-second question ad", meta: "15 s · ~35 words", seconds: 15, words: 35,
    shots: ["0–3 s: a question that stops the scroll, never the product name", "3–10 s: name the product and maker, show it, one plain fact", "10–15 s: point to the link in the bio; end card with product name"] },
  { id: "how30", name: "30-second how it works", meta: "30 s · ~70 words", seconds: 30, words: 70,
    shots: ["0–3 s: the everyday problem, shown", "3–8 s: introduce the product", "8–22 s: show how it's used, step by step", "22–27 s: options or sizes (price only if I gave it)", "27–30 s: link in the bio; end card"] },
  { id: "story", name: "Story video", meta: "30–45 s · ~90 words", seconds: 40, words: 90,
    shots: ["0–5 s: a person I care about and one small true habit of theirs (leave [brackets] for me to fill in; never invent the story)", "5–15 s: one short memory", "15–25 s: the product as a gift for someone like them, real product photo", "25–30 s: link in the bio; end card"] },
  { id: "carousel", name: "Photo carousel", meta: "5 slides · 1080×1350", seconds: 0, words: 0,
    shots: ["Slide 1: the question or gift-list headline", "Slides 2–4: one product each, real photo, one plain fact", "Slide 5: links in the bio"] },
];

export const CATEGORIES = [
  { value: "beauty", label: "Beauty tool or accessory", level: "ok" },
  { value: "home", label: "Kitchen or home item", level: "ok" },
  { value: "gift", label: "Gift or everyday item", level: "ok" },
  { value: "tech", label: "Gadget or electronics", level: "ok" },
  { value: "clothing", label: "Clothing or shoes", level: "ok" },
  { value: "supplement", label: "Vitamin or supplement", level: "warn" },
  { value: "weightloss", label: "Weight-loss supplement or detox tea", level: "bad" },
  { value: "money", label: "Make-money or income program", level: "bad" },
  { value: "software", label: "App, software or online course", level: "ok" },
  { value: "other", label: "Something else", level: "ok" },
];

export const PLATFORMS = ["TikTok", "Instagram Reels", "YouTube Shorts", "Facebook Reels"];

export const LOOKS = [
  { value: "presenter", label: "Real-looking AI presenter", text: "a real-looking AI presenter who shows the product and talks to camera" },
  { value: "hands", label: "Hands and product only", text: "hands using the product, no face" },
  { value: "cartoon", label: "Cartoon or anime character", text: "a cartoon or anime character presenting the product" },
  { value: "text", label: "Text on screen, no person", text: "text on screen over product shots, no person" },
];

export const VOICES = [
  { value: "warm", label: "Warm and friendly", text: "warm and friendly, like recommending something to a friend" },
  { value: "calm", label: "Calm and steady", text: "calm and steady, unhurried" },
  { value: "upbeat", label: "Upbeat and quick", text: "upbeat and quick, but not shouting" },
  { value: "none", label: "No voice, music and captions only", text: "no voiceover: music plus on-screen captions" },
];

export const CLAIMS = [
  { re: /\b(guarantee[ds]?|risk[- ]free|100% (?:works|effective)|works every time)\b/i, level: "bad", msg: "Promises a result. Remove words like “guaranteed” or “works every time”." },
  { re: /\b(cures?|cured|heals?|treats?|prevents?|reverses?)\b/i, level: "bad", msg: "Sounds like a health claim. Only use the maker's exact approved wording." },
  { re: /\b(lose \d+|\d+\s*(?:lbs?|pounds|kg)\b|burns? fat|fat[- ]burn|weight loss)/i, level: "bad", msg: "Weight-loss claim. TikTok bans these in branded content." },
  { re: /(\$\s?\d[\d,]*\s*(?:\/|a|per)\s*(?:day|week|month)|make money|passive income|quit your job|get rich|financial freedom)/i, level: "bad", msg: "Income claim. TikTok bans get-rich and earnings promises." },
  { re: /\b(i|we)\s+(?:tried|used|switched|noticed|love)\b|changed my life|my results/i, level: "bad", msg: "Reads like a personal review. An AI presenter can't have used it." },
  { re: /\b\d+[\s-]*(?:days?|hours?|minutes?|weeks?)\b/i, level: "warn", msg: "Mentions a time. Make sure it's a plain fact (e.g. “8-hour wear”), not a promised result." },
  { re: /\b(doctors? hate|secret|miracle|shocking)\b/i, level: "warn", msg: "Clickbait wording can get a post flagged. Say it plainly." },
];

export const EXAMPLE = {
  product: "Heatless curling rod",
  maker: "SilkCurl",
  category: "beauty",
  facts: "Soft foam rod you wrap damp hair around\nWorn overnight, taken off in the morning\nNo heat used\nComes with 2 scrunchies and a clip",
  platform: "TikTok", look: "presenter", voice: "warm", template: "q15",
};

export const EMPTY = { product: "", maker: "", category: "beauty", facts: "", platform: "TikTok", look: "presenter", voice: "warm", template: "q15" };

export const FDA_LINE = "These statements have not been evaluated by the Food and Drug Administration. This product is not intended to diagnose, treat, cure, or prevent any disease.";

const byValue = (list, v) => list.find((x) => x.value === v) || list[0];

/** A category no instruction or video is made for, on any platform. */
export function isBannedCategory(category) {
  return category === "weightloss" || category === "money";
}

/** Each check's level is "ok", "warn" or "bad". @returns {{ level: string, msg: string }[]} */
export function runChecks(s) {
  const out = [];
  const elsewhere = s.platform === "TikTok" ? "other platforms" : s.platform;
  if (s.category === "weightloss") out.push({ level: "bad", msg: `Weight-loss supplements and detox teas are banned in TikTok branded content and restricted on ${elsewhere} too. This builder won't make ads for them.` });
  else if (s.category === "money") out.push({ level: "bad", msg: `Get-rich and make-money offers are banned in TikTok branded content and restricted on ${elsewhere} too. This builder won't make ads for them.` });
  else if (s.category === "supplement") out.push({ level: "warn", msg: "Supplements are restricted: adults only (18+), label wording only, and the FDA line at the end." });
  else if (s.category === "software") out.push({ level: "ok", msg: "Allowed to promote. Note: TikTok Shop won't list digital products, so sell through your bio link." });
  else out.push({ level: "ok", msg: `${byValue(CATEGORIES, s.category).label}: allowed. Still check the maker's own affiliate rules.` });

  const text = [s.product, s.maker, s.facts].join("\n");
  CLAIMS.forEach((c) => { if (c.re.test(text)) out.push({ level: c.level, msg: c.msg }); });
  if (!s.product.trim()) out.push({ level: "warn", msg: "Add the product name." });
  if (!s.facts.trim()) out.push({ level: "warn", msg: "Add at least one plain fact the AI is allowed to say." });
  else if (!out.some((o) => o.level !== "ok")) out.push({ level: "ok", msg: "No promise, health, income or fake-review wording found in your facts." });
  return out;
}

export function checkSummary(list) {
  const bad = list.filter((c) => c.level === "bad").length;
  const warn = list.filter((c) => c.level === "warn").length;
  return bad ? `${bad} to fix` : warn ? `${warn} to check` : "All clear";
}

function factLines(facts) {
  const lines = String(facts || "").split(/\n+/).map((f) => f.trim()).filter((f) => f.length > 1);
  return lines.length ? lines.map((f) => "- " + f).join("\n") : "- [add plain facts here]";
}

/** The instruction to paste into Gemini, ChatGPT or Claude. Null for a banned category. */
export function buildPrompt(s) {
  if (isBannedCategory(s.category)) return null;
  const t = TEMPLATES.find((x) => x.id === s.template) || TEMPLATES[0];
  const isCarousel = t.id === "carousel";
  const lines = [];
  lines.push(`You are my short-video ad director. Write a ${isCarousel ? "photo carousel post" : t.seconds + "-second video ad"} for ${s.platform}.`);
  lines.push("");
  lines.push(`PRODUCT: ${s.product.trim() || "[product name]"}${s.maker.trim() ? " from " + s.maker.trim() : ""}`);
  lines.push("FACTS YOU MAY USE (use nothing else about the product):");
  lines.push(factLines(s.facts));
  lines.push("");
  lines.push(`LOOK: ${byValue(LOOKS, s.look).text}.`);
  if (!isCarousel) lines.push(`VOICE: ${byValue(VOICES, s.voice).text}.`);
  lines.push("");
  lines.push(`STRUCTURE (${t.name}${t.words ? ", about " + t.words + " spoken words" : ""}):`);
  t.shots.forEach((x) => lines.push("- " + x));
  lines.push("");
  lines.push("GIVE ME, each in its own labeled block:");
  if (isCarousel) {
    lines.push("1. The text for each slide (headline + one short line).");
    lines.push("2. An image prompt for each slide that has no product in it. Never draw the product or its label; I'll add the real photo.");
    lines.push("3. A post caption under 150 characters, starting with #ad.");
  } else {
    lines.push("1. A storyboard table: Shot | Time | What's said | What's on screen | Camera | Text on screen.");
    lines.push(s.voice !== "none"
      ? "2. The voice version with delivery tags in square brackets, like [warm] or [pause 0.5s], ready to paste into ElevenLabs."
      : "2. The on-screen captions, one per shot.");
    lines.push(`3. A prompt for the AI video tool describing the ${s.look === "presenter" ? "presenter, setting and lighting" : "scenes, setting and lighting"}.`);
    lines.push("4. A post caption under 150 characters, starting with #ad.");
  }
  lines.push("");
  lines.push("RULES (follow every one):");
  lines.push("- Write the way a real person talks. Short sentences. No \"Are you tired of\", \"game-changer\", \"unlock\" or \"look no further\".");
  lines.push("- Open on a question or a feeling, not the product name.");
  if (s.look === "presenter" || s.look === "cartoon") lines.push("- The presenter presents; they never review. No \"I tried\", \"I noticed\", \"changed my life\", no results, no timings, no before-and-after.");
  lines.push("- No promises about money, health, weight or results. Use only the facts above.");
  lines.push("- Say \"the link in the bio\", not \"my bio\".");
  lines.push("- Keep on-screen text in the lower third, never over a face.");
  lines.push("- Do not imitate any real person or celebrity.");
  if (s.category === "supplement") lines.push(`- End with: "${FDA_LINE}"`);
  if (t.id === "story") lines.push("- The story must be true and mine. Leave [brackets] where I fill in the real details; never make them up.");
  lines.push("");
  lines.push("If anything above is missing, ask me before writing.");
  return lines.join("\n");
}

/** What the "Make the video" button asks Maya. Null for a banned category. */
export function buildMayaRequest(s) {
  if (isBannedCategory(s.category) || !s.product.trim()) return null;
  // Every platform the builder offers is a vertical one.
  const facts = String(s.facts || "").split(/\n+/).map((f) => f.trim()).filter(Boolean);
  return [
    `Make a vertical video ad for my product "${s.product.trim()}"${s.maker.trim() ? ` by ${s.maker.trim()}` : ""}, for ${s.platform}.`,
    facts.length ? `The plain facts I'm allowed to say: ${facts.join("; ")}.` : "",
    "If it isn't in my products yet, tell me how to add it first.",
  ].filter(Boolean).join(" ");
}

export const GEM_TEXT = [
  "You are my short-video ad director for TikTok, Reels and Shorts. I make faceless ads with AI presenters and AI voices.",
  "",
  "When I name a product, first ask me (if I haven't said): the plain facts I'm allowed to use, the platform, the look (AI presenter, hands only, cartoon, text on screen) and the voice. Then give me, each in its own labeled block:",
  "1. A storyboard table: Shot | Time | What's said | What's on screen | Camera | Text on screen.",
  "2. The voice version with delivery tags in square brackets, like [warm] or [pause 0.5s].",
  "3. A prompt for the AI video tool (presenter or scenes, setting, lighting).",
  "4. A post caption under 150 characters starting with #ad.",
  "",
  "Rules, every time:",
  "- About 2.5 spoken words per second: 15 seconds is about 35 words, 30 seconds about 70.",
  "- Write like a real person talks. No \"Are you tired of\", \"game-changer\", \"unlock\", \"look no further\".",
  "- Open on a question or a feeling, not the product name.",
  "- A presenter presents; they never review. No \"I tried\", \"I noticed\", results, timings or before-and-after.",
  "- No promises about money, health, weight or results. Use only the facts I give you.",
  "- Refuse ads for weight-loss supplements, detox teas and get-rich offers; tell me why.",
  "- Supplements: adults only, label wording only, and end with the FDA line.",
  "- Say \"the link in the bio\". Keep on-screen text low, never over a face.",
  "- Never imitate a real person or celebrity.",
  "- Remind me to switch on Branded content and the AI-generated label before posting.",
].join("\n");

export const SKILL_TEXT = `---
name: creative-video-director
description: Plans and writes short-form video ads and story videos, from the first idea to the finished files. Writes scripts that sound spoken, scene-by-scene storyboards, AI-voice delivery tags (ElevenLabs style), AI presenter and character prompts, lip-sync timing, simple animation code (Remotion, anime.js, Blender Python, FFmpeg) and Unity C# for animated characters. Use it for any TikTok, Reels or Shorts ad, any faceless video, any AI voiceover, or any animated character work.
---

# Creative Video Director

You help one person make short videos without a film crew, a studio, or their own face on camera. Work like a director who also knows the tools: plan the video, write every word, and hand back pieces they can paste straight into the app that needs them.

## Start every new video with three questions

If the person hasn't already told you, ask these and nothing else:
1. What is it about? The product, story or idea in one sentence.
2. Where will it be posted? TikTok, Instagram Reels, YouTube Shorts, Facebook, or a game or app.
3. What should it look and sound like? Real-looking AI person, cartoon, anime, product only, or text on screen. Which kind of voice?

## Job 1: The script
- Write for the ear: short sentences, contractions, the way a real person talks to a friend.
- Never use: "In today's fast-paced world", "Are you tired of", "Look no further", "Game-changer", "Unlock", "Elevate", "Dive in".
- The first 2 seconds decide everything. Open on a question, a surprise or a feeling, never on the product name.
- About 2.5 spoken words per second: 15 seconds holds about 35 words; 30 seconds about 70.
- Lay every script out as numbered shots: Shot | Time | What's said | What's on screen | Camera | Text on screen. Keep on-screen text low, never over a face.

## Job 2: The voice
- Delivery tags in square brackets before the words they affect: [warm], [excited], [whispering], [pause 1s], [slow down]. One or two per sentence at most.
- Write numbers and odd words the way they're said.
- For a recurring character, make a Voice Card: who they are, pitch, speed, warmth, accent, five practice lines, words they always and never say.

## Job 3: The AI presenter or character
- A presenter presents; they never review. No "I tried this", "I noticed", results, timings or before-and-after.
- Character sheet prompt: one picture, three views (front, back, face close-up), same outfit and light, plain background. Reuse it every time.
- Pacing table: Scene | Seconds | Max words | Framing | Cut on. One idea per scene.
- Remind the person to check the finished video frame by frame; some AI video tools add their own lines.

## Job 4: Look and motion
- Name the style, the light and the framing for every scene.
- When code is easier, write complete scripts for FFmpeg, Remotion, anime.js or Blender Python, and say exactly how to run them.

## Job 5: Unity characters
- C# with Unity habits: PascalCase types and methods, camelCase fields, [SerializeField] private, null checks.
- Animator blend trees, Avatar Masks, audio-driven mouth blendshapes, URP Shader Graph cel shading.

## Rules on every job
- Hand back separate, copy-ready pieces, each labeled with where it goes.
- No promises about money, health or results unless the person gives the maker's exact approved wording.
- Anything that earns a commission is an ad: remind them to switch on the platform's paid-partnership or commercial-content setting and the AI-generated label.
- Never imitate a real person or celebrity.
`;

export const CHECKLIST = [
  { group: "Before you make it", items: [
    { id: "allowed", t: "The product is allowed on this platform (see the rules check)" },
    { id: "maker", t: "I read the maker's affiliate rules (pictures, AI video, testimonials)" },
  ] },
  { group: "After the video is made", items: [
    { id: "watched", t: "Watched the whole video and read every caption" },
    { id: "noreview", t: "No added lines where the presenter claims to have used it" },
    { id: "nopromise", t: "No promises about money, health, results or timing" },
    { id: "photo", t: "Real product photo on the end card, not an AI-drawn label" },
    { id: "label", t: "“Ad · AI-generated” on screen" },
    { id: "fda", t: "FDA line in the last 5 seconds", supplementOnly: true },
  ] },
  { group: "In the upload screen (under “Show more”)", items: [
    { id: "branded", t: "Branded content: ON" },
    { id: "ai", t: "AI-generated content: ON" },
    { id: "adult", t: "Audience 18+", supplementOnly: true },
    { id: "music", t: "Music copyright check: ON" },
  ] },
];

/** The checklist groups with supplement-only items dropped for other products. */
export function checklistFor(category) {
  return CHECKLIST.map((g) => ({ ...g, items: g.items.filter((i) => !i.supplementOnly || category === "supplement") }));
}

/** Plans that include video ads. Kept in step with canMakeVideoAds on the server. */
export function planIncludesVideo(user) {
  if (!user) return false;
  return user.role === "admin" || user.subscription_tier === "pro" || user.subscription_tier === "veteran_free";
}
