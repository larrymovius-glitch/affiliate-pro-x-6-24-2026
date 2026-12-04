import React from "react";
import { Link } from "react-router-dom";
import { ShieldCheck, FileCheck2, CalendarCheck, HeartHandshake, XCircle, Store } from "lucide-react";
import BrandLogo from "@/components/BrandLogo";
import Starfield from "@/components/safepost/Starfield";
import BlockedPostDemo from "@/components/safepost/BlockedPostDemo";
import { ListenButton } from "@/components/ReadAloud";

// Public page explaining SafePost: how APX turns a vendor's approved material
// into posts. Every line here must stay true of the live app -- what posts
// automatically today is Facebook only, and only after the owner approves
// (or chooses automatic). TikTok and Instagram ads are made here and posted
// by the owner. Don't add a platform, a number or a promise the code doesn't
// keep.

const steps = [
  {
    icon: FileCheck2,
    title: "1. Approved material in one place",
    body: "Start from the vendor's own pictures and the wording they approved, not a screenshot, a guess or a rewrite. Vendor rules are saved with each product and checked every time.",
  },
  {
    icon: ShieldCheck,
    title: "2. Checked before you see it",
    body: "AI drafts the post, then APX checks it before it reaches you: #ad at the top, a tracked link, no money or guarantee claims, and no health or results claims for supplements. A draft that fails is replaced with plain wording, never posted.",
  },
  {
    icon: CalendarCheck,
    title: "3. You approve, then it posts",
    body: "Facebook Page posts go out after you approve each one, or automatically if you choose that. TikTok and Instagram ads are made and checked here, then you post them yourself.",
  },
];

const notSelling = [
  "Not affiliate products. You join the programs yourself.",
  "Not followers, clicks or guaranteed sales.",
  "Not posting behind your back. Nothing goes on your Page unless you approved it or chose automatic.",
];

// Dark floating glass: the night sky shows softly through each box.
const glass = {
  background: "rgba(8,12,30,0.72)",
  border: "1px solid rgba(255,255,255,0.16)",
  boxShadow: "inset 0 1px 0 rgba(255,255,255,0.12), 0 24px 60px rgba(0,0,0,0.5)",
  backdropFilter: "blur(18px) saturate(140%)",
  WebkitBackdropFilter: "blur(18px) saturate(140%)",
};

export default function SafePost() {
  return (
    <div className="dark relative min-h-screen bg-[#01020A] text-foreground">
      <Starfield />
      <div data-safepost-page className="relative mx-auto max-w-4xl px-5 py-12 sm:py-16" style={{ zIndex: 1 }}>
        <BrandLogo className="mx-auto mb-6 w-24 h-16" />
        <p className="text-center text-xs font-extrabold uppercase tracking-[0.35em] text-primary">SafePost by Affiliate Pro X</p>
        <h1 className="mt-3 text-center font-display text-4xl sm:text-5xl font-bold tracking-tight text-white" style={{ textShadow: "0 2px 24px rgba(120,160,255,0.35)" }}>Post safe. Post true.</h1>
        <p className="mx-auto mt-4 max-w-2xl text-center text-lg text-slate-300 leading-relaxed">
          Turn a vendor's approved material into posts that stay inside their rules, with a check before anything goes live.
        </p>

        <div className="mt-4 flex justify-center">
          <ListenButton
            label="Listen to this page"
            className="text-slate-200"
            text={() => /** @type {HTMLElement | null} */ (document.querySelector("[data-safepost-page]"))?.innerText || ""}
          />
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Link to="/register" className="rounded-full bg-primary px-6 py-3 text-sm font-bold text-primary-foreground hover:opacity-90">
            Create free account
          </Link>
          <Link to="/login" className="rounded-full px-6 py-3 text-sm font-bold text-white ring-1 ring-white/30 bg-white/5 backdrop-blur hover:bg-white/10">
            Sign in
          </Link>
          <Link to="/plans" className="rounded-full px-6 py-3 text-sm font-bold text-white ring-1 ring-white/30 bg-white/5 backdrop-blur hover:bg-white/10">
            See prices
          </Link>
        </div>

        <h2 className="mt-14 text-center text-2xl font-bold">Three parts. One safe workflow.</h2>
        <div className="mt-6 grid gap-4 sm:grid-cols-3">
          {steps.map(({ icon: Icon, title, body }, i) => (
            <div key={title} className={`rounded-2xl p-5 ${i % 2 ? "sp-float-b" : "sp-float-a"}`} style={glass}>
              <Icon className="h-6 w-6 text-primary" />
              <h3 className="mt-3 font-bold">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </div>
          ))}
        </div>

        <BlockedPostDemo glass={glass} />

        <div className="sp-float-b mt-6 rounded-2xl p-6" style={glass}>
          <div className="flex items-center gap-3">
            <Store className="h-6 w-6 text-primary" />
            <h2 className="text-xl font-bold">Selling your own business instead?</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            My Business Mode is for a bakery, a lawn service, a coach: anyone selling their own thing. Write down what you sell once. The AI may only use those exact sentences, and cures, guarantees and money promises are refused. Words like "best" or "certified" stay only if you say you can prove them. You copy the finished post and share it yourself.
          </p>
        </div>

        <div className="sp-float-a mt-6 rounded-2xl p-6" style={glass}>
          <h2 className="text-xl font-bold">What we are not selling</h2>
          <ul className="mt-4 space-y-3">
            {notSelling.map((line) => (
              <li key={line} className="flex gap-3 text-sm leading-relaxed">
                <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-muted-foreground" />
                <span>{line}</span>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm text-muted-foreground">APX only posts what the vendor allows and what you approve.</p>
        </div>

        <div className="sp-float-b mt-6 rounded-2xl p-6" style={glass}>
          <div className="flex items-center gap-3">
            <HeartHandshake className="h-6 w-6 text-primary" />
            <h2 className="text-xl font-bold">Veteran Access</h2>
          </div>
          <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
            Certified disabled and homeless veterans can apply for free access. You upload proof after signing in, and a person reviews it.
          </p>
        </div>

        <p className="mt-12 text-center text-xs text-muted-foreground">
          Affiliate Pro X, amhere4utoday.com. No guaranteed results.{" "}
          <Link to="/privacy-policy" className="underline">Privacy</Link> ·{" "}
          <Link to="/terms-of-service" className="underline">Terms</Link>
        </p>
      </div>
    </div>
  );
}
