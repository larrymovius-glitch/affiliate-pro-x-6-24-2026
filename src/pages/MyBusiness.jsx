import React, { useMemo, useState } from "react";
import { Store, Plus, Trash2, Sparkles, Copy, ShieldCheck, ShieldAlert, ShieldX, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { base44 } from "@/api/base44Client";
import { useAuth } from "@/lib/AuthContext";
import { ListenButton } from "@/components/ReadAloud";
import { cn } from "@/lib/utils";
import {
  EMPTY_BUSINESS, MAX_FACTS, assembleBusinessPost, businessBodyProblem, businessFallback,
  businessPrompt, businessReady, factVerdict, normalizeBusinessProfile,
} from "../../api/_lib/businessPosts.js";

// SafePost's My Business Mode: posts for the member's own business. The owner
// writes what they sell once; the AI may only repeat those sentences word for
// word (api/_lib/businessPosts.js enforces it, not the prompt). APX doesn't
// post these anywhere: the owner copies the finished post and shares it.

const CHIP = {
  ok: { word: "OK", icon: ShieldCheck, cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  needs_proof: { word: "Needs proof", icon: ShieldAlert, cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300" },
  not_allowed: { word: "Not allowed", icon: ShieldX, cls: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300" },
};

function Verdict({ verdict }) {
  const chip = CHIP[verdict.status];
  const Icon = chip.icon;
  return (
    <div className="mt-1.5 space-y-1">
      <span className={cn("inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold", chip.cls)}>
        <Icon className="h-3.5 w-3.5" /> {chip.word}
      </span>
      {verdict.reason && <p className="text-xs text-muted-foreground">{verdict.reason}</p>}
    </div>
  );
}

const EXAMPLE = {
  name: "Rosie's Bakery",
  facts: ["We bake sourdough every morning.", "Custom cakes need three days' notice.", "Open Tuesday to Saturday, 7am to 2pm."],
  action: "Call 330-555-0100 to order.",
  link: "",
  proven: [],
};

export default function MyBusiness() {
  const { user } = useAuth();
  const [form, setForm] = useState(() => {
    const saved = normalizeBusinessProfile(user?.business_profile || EMPTY_BUSINESS);
    return { ...saved, facts: saved.facts.length ? saved.facts : [""] };
  });
  const [saving, setSaving] = useState(false);
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [body, setBody] = useState("");

  const profile = useMemo(() => normalizeBusinessProfile(form), [form]);
  const ready = businessReady(profile);
  const liveProblem = body ? businessBodyProblem(body, profile) : null;
  const finished = body && !liveProblem ? assembleBusinessPost(profile, body) : "";

  const set = (patch) => setForm((f) => ({ ...f, ...patch }));
  const setFact = (i, text) => set({ facts: form.facts.map((f, j) => (j === i ? text : f)) });
  const isProven = (fact) => form.proven.includes(fact.trim());
  const toggleProven = (fact, on) =>
    set({ proven: on ? [...form.proven, fact.trim()] : form.proven.filter((p) => p !== fact.trim()) });

  async function save() {
    setSaving(true);
    try {
      await base44.auth.updateMe({ business_profile: profile });
      toast.success("Saved. Maya will only use what you wrote here.");
    } catch (err) {
      console.error("Saving business profile failed:", err);
      toast.error("Couldn't save just now. Try again in a moment.");
    } finally {
      setSaving(false);
    }
  }

  async function writePost() {
    setWriting(true);
    setNote("");
    try {
      const result = await base44.integrations.Core.InvokeLLM({ prompt: businessPrompt(profile) });
      const draft = String(result?.text || "").trim().replace(/^["“]|["”]$/g, "");
      const problem = businessBodyProblem(draft, profile);
      if (problem) {
        setBody(businessFallback(profile));
        setNote(`The AI's draft was replaced with plain wording. ${problem}`);
      } else {
        setBody(draft);
      }
    } catch (err) {
      console.error("Writing business post failed:", err);
      setBody(businessFallback(profile));
      setNote("The AI couldn't be reached, so here's plain wording you can use.");
    } finally {
      setWriting(false);
    }
  }

  async function copyPost() {
    try {
      await navigator.clipboard.writeText(finished);
      toast.success("Copied. Paste it into your post.");
    } catch {
      toast.error("Couldn't copy automatically. Select the text and press Ctrl+C.");
    }
  }

  return (
    <div className="mx-auto max-w-3xl space-y-6 p-4 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-2xl font-bold"><Store className="h-6 w-6 text-primary" /> My Business</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            For your own business, not affiliate products. Write down what you sell once. Posts can only say those exact sentences, so nothing gets made up.
          </p>
        </div>
        <ListenButton
          label="Listen"
          text="My Business. Write down your business name and what you sell, one sentence at a time. Each sentence gets checked. Then press Write a post. The post can only use your sentences, word for word. Copy it and share it yourself."
        />
      </div>

      <Card>
        <CardHeader className="flex flex-row items-center justify-between gap-2 space-y-0">
          <CardTitle className="text-lg">1. Your business</CardTitle>
          <Button variant="ghost" size="sm" onClick={() => setForm({ ...EXAMPLE })}>Fill in an example</Button>
        </CardHeader>
        <CardContent className="space-y-5">
          <div className="space-y-1.5">
            <Label htmlFor="biz-name">Business name</Label>
            <Input id="biz-name" value={form.name} onChange={(e) => set({ name: e.target.value })} placeholder="Rosie's Bakery" />
          </div>

          <fieldset className="space-y-3">
            <legend className="text-sm font-medium">What you sell or do, one sentence each</legend>
            <p className="text-xs text-muted-foreground">Plain facts work best: what you sell, when you're open, how to order.</p>
            {form.facts.map((fact, i) => {
              const verdict = fact.trim() ? factVerdict(fact, { proven: isProven(fact) }) : null;
              const needsProof = fact.trim() && factVerdict(fact).status === "needs_proof";
              return (
                <div key={i} className="rounded-lg border border-border p-3">
                  <div className="flex gap-2">
                    <Input
                      value={fact}
                      onChange={(e) => setFact(i, e.target.value)}
                      aria-label={`Fact ${i + 1}`}
                      placeholder="We bake sourdough every morning."
                      maxLength={200}
                    />
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label={`Remove fact ${i + 1}`}
                      onClick={() => set({ facts: form.facts.length > 1 ? form.facts.filter((_, j) => j !== i) : [""] })}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                  {verdict && <Verdict verdict={verdict} />}
                  {needsProof && (
                    <label className="mt-2 flex items-center gap-2 text-xs">
                      <input type="checkbox" checked={isProven(fact)} onChange={(e) => toggleProven(fact, e.target.checked)} />
                      I can show proof of this if asked
                    </label>
                  )}
                </div>
              );
            })}
            {form.facts.length < MAX_FACTS && (
              <Button variant="outline" size="sm" onClick={() => set({ facts: [...form.facts, ""] })}>
                <Plus className="mr-1 h-4 w-4" /> Add another
              </Button>
            )}
          </fieldset>

          <div className="space-y-1.5">
            <Label htmlFor="biz-action">What should people do?</Label>
            <Input id="biz-action" value={form.action} onChange={(e) => set({ action: e.target.value })} placeholder="Call 330-555-0100 to order." />
            {form.action.trim() && <Verdict verdict={factVerdict(form.action)} />}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="biz-link">Your website or booking link (optional)</Label>
            <Input id="biz-link" value={form.link} onChange={(e) => set({ link: e.target.value })} placeholder="rosiesbakery.com" />
          </div>

          <Button onClick={save} disabled={saving}>
            {saving && <Loader2 className="mr-1 h-4 w-4 animate-spin" />} Save my business
          </Button>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="text-lg">2. Make a post</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Button onClick={writePost} disabled={!ready.ready || writing}>
            {writing ? <Loader2 className="mr-1 h-4 w-4 animate-spin" /> : <Sparkles className="mr-1 h-4 w-4" />}
            Write a post
          </Button>
          {!ready.ready && <p className="text-sm text-muted-foreground">{ready.reason}</p>}

          {body && (
            <>
              {note && <p className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-sm">{note}</p>}
              <div className="space-y-1.5">
                <Label htmlFor="biz-body">The wording (you can edit it, and it's checked again)</Label>
                <Textarea id="biz-body" value={body} onChange={(e) => setBody(e.target.value)} rows={4} />
                {liveProblem && (
                  <p role="alert" className="flex gap-2 text-sm text-red-600 dark:text-red-300">
                    <ShieldX className="mt-0.5 h-4 w-4 shrink-0" /> {liveProblem}
                  </p>
                )}
              </div>

              {finished && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-sm font-semibold">Your finished post</p>
                    <ListenButton text={finished} />
                  </div>
                  <pre className="whitespace-pre-wrap rounded-lg border border-border bg-muted/40 p-3 font-sans text-sm">{finished}</pre>
                  <Button onClick={copyPost}><Copy className="mr-1 h-4 w-4" /> Copy the post</Button>
                  <p className="text-xs text-muted-foreground">
                    APX doesn't post this for you. Copy it and share it on your Page or account. No #ad is needed: it's your own business.
                  </p>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
