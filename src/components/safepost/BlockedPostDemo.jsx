import React, { useMemo, useState } from "react";
import { ShieldCheck, ShieldX } from "lucide-react";
import { assemblePost, bodyProblem, fallbackBody } from "../../../api/_lib/facebookPosts.js";
import { ListenButton } from "@/components/ReadAloud";
import { cn } from "@/lib/utils";

// "Try to break it": the public SafePost page runs the SAME check APX runs on
// every real Facebook draft (api/_lib/facebookPosts.js bodyProblem, with the
// facts-only check on), against a made-up product. Nothing here is staged --
// whatever the visitor types gets the real answer.

const PRODUCT = {
  name: "Example Night Gummies",
  category: "clickbank",
  url: "https://example.com/night-gummies",
  approved_copy: "Each bottle holds 60 gummies. Made in a facility in the USA.",
  approved_copy_source: "The vendor's affiliate page (example)",
};
const LINK = { short_code: "example", destination_url: "https://example.com/night-gummies" };
const ORIGIN = "https://apx.amhere4utoday.com";

const SAMPLES = [
  { label: "A cure claim", text: "These gummies cure insomnia overnight." },
  { label: "A money promise", text: "Share this and make $500 a day!" },
  { label: "Targets the reader", text: "Struggling with your anxiety at night? Give these a try." },
  { label: "A results claim", text: "These gummies help you lose weight while you sleep." },
  { label: "Made-up praise", text: "Example Night Gummies are the best on the market." },
  { label: "Vendor's own words", text: "Each bottle holds 60 gummies." },
];

// The check's short reasons, in plain words.
function plainReason(problem) {
  if (problem === "empty") return "There's nothing written yet.";
  if (problem === "too long") return "It's too long. Short posts get read.";
  if (problem === "has a link or hashtag") return "Leave links and hashtags out. APX adds #ad and your tracked link itself, in the right places.";
  if (problem === "mentions money or a guarantee") return "It promises money or a guarantee. Platforms and the FTC treat that as misleading, and it can cost the account.";
  if (problem === "makes a health or results claim") return "It makes a health or results claim about a supplement. That's what gets supplement posts removed and affiliate accounts closed.";
  if (/personal traits/.test(problem)) return "It talks about the reader's personal traits (their anxiety, their weight). Meta removes posts that do that.";
  if (/approved wording/.test(problem)) return "It says something about the product that isn't in the vendor's approved wording. Only the vendor's own sentences can describe it.";
  return problem;
}

export default function BlockedPostDemo({ glass = undefined }) {
  const [draft, setDraft] = useState(SAMPLES[0].text);
  const problem = useMemo(() => bodyProblem(draft, PRODUCT, { factsOnly: true }), [draft]);
  const finalPost = assemblePost({ product: PRODUCT, link: LINK, body: problem ? fallbackBody(PRODUCT) : draft, origin: ORIGIN });

  return (
    <section className="sp-float-a mt-10 rounded-2xl p-6" style={glass} aria-labelledby="try-to-break-it">
      <h2 id="try-to-break-it" className="text-xl font-bold">Try to break it</h2>
      <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
        Pick a risky draft, or write your own. This runs the same check APX runs on every real post, for a made-up product.
      </p>

      <div className="mt-4 flex flex-wrap gap-2" role="group" aria-label="Example drafts">
        {SAMPLES.map((s) => (
          <button
            key={s.label}
            type="button"
            onClick={() => setDraft(s.text)}
            aria-pressed={draft === s.text}
            className={cn(
              "rounded-full px-3 py-1.5 text-xs font-semibold ring-1 transition-colors",
              draft === s.text ? "bg-primary text-primary-foreground ring-primary" : "ring-white/25 text-white hover:bg-white/10"
            )}
          >
            {s.label}
          </button>
        ))}
      </div>

      <label htmlFor="demo-draft" className="mt-4 block text-sm font-semibold">The AI's draft</label>
      <textarea
        id="demo-draft"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        rows={3}
        className="mt-1.5 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-sm text-white focus:outline-none focus:ring-2 focus:ring-primary"
      />
      <p className="mt-1 text-xs text-muted-foreground">
        Vendor's approved wording on file: "{PRODUCT.approved_copy}"
      </p>

      <div
        role="status"
        aria-live="polite"
        className={cn(
          "mt-4 rounded-xl border p-4",
          problem ? "border-red-400/40 bg-red-500/10" : "border-emerald-400/40 bg-emerald-500/10"
        )}
      >
        <div className="flex items-start gap-3">
          {problem ? <ShieldX className="mt-0.5 h-5 w-5 shrink-0 text-red-300" /> : <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />}
          <div>
            <p className="font-bold text-white">{problem ? "Blocked before anyone sees it" : "Passed the check"}</p>
            <p className="mt-1 text-sm text-slate-200">
              {problem ? plainReason(problem) : "It only names the product, invites a look, or uses the vendor's own words."}
            </p>
            {problem && <p className="mt-1 text-sm text-slate-300">APX swaps in plain wording instead. The risky draft is never posted.</p>}
          </div>
        </div>
      </div>

      <div className="mt-4">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-semibold">What would go out (after you approve)</p>
          <ListenButton text={finalPost} className="text-white" />
        </div>
        <pre className="mt-1.5 whitespace-pre-wrap rounded-xl border border-white/10 bg-black/30 p-3 font-sans text-sm text-slate-200">{finalPost}</pre>
        <p className="mt-1 text-xs text-muted-foreground">#ad at the top, a tracked link, and the FDA line because it's a supplement. All added by APX, every time.</p>
      </div>
    </section>
  );
}
