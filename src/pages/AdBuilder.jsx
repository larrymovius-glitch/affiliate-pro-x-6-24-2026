import React, { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { Clapperboard, Copy, Sparkles, ShieldCheck, ShieldAlert, ShieldX } from "lucide-react";
import { toast } from "sonner";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Checkbox } from "@/components/ui/checkbox";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/lib/AuthContext";
import { cn } from "@/lib/utils";
import {
  CATEGORIES, EMPTY, EXAMPLE, GEM_TEXT, LOOKS, PLATFORMS, SKILL_TEXT, TEMPLATES, VOICES,
  buildMayaRequest, buildPrompt, checkSummary, checklistFor, planIncludesVideo, runChecks,
} from "@/lib/adBuilder";

// The Ad Builder. Two routes render it: /ad-builder is public (no account, the
// free taste we link from TikTok bios), /ad-studio sits inside the app with
// Maya alongside, so a paid plan's "Make the video" can hand the brief to her.
// The free part only ever writes text for the person's own AI; the video is
// made by Maya's create_video_ad, which refuses free accounts on the server.

const STORE_KEY = "apx-ad-builder-v1";

function loadSaved() {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

async function copyText(text, what) {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(`${what} copied. Paste it into your AI.`);
  } catch {
    toast.error("Couldn't copy automatically. Select the text and press Ctrl+C.");
  }
}

const CHIP = {
  ok: { word: "OK", icon: ShieldCheck, cls: "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300" },
  warn: { word: "Check", icon: ShieldAlert, cls: "border-amber-500/30 bg-amber-500/10 text-amber-800 dark:text-amber-300" },
  bad: { word: "Stop", icon: ShieldX, cls: "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300" },
};

function Field({ label, htmlFor, hint = undefined, children }) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={htmlFor}>{label}</Label>
      {children}
      {hint && <p className="text-xs text-muted-foreground">{hint}</p>}
    </div>
  );
}

function NativeSelect({ id, value, onChange, options }) {
  return (
    <select
      id={id}
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="flex h-9 w-full rounded-md border border-input bg-transparent px-3 py-1 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
    >
      {options.map((o) => (
        <option key={o.value} value={o.value} className="bg-background text-foreground">{o.label}</option>
      ))}
    </select>
  );
}

function CopyBlock({ text, label, testId }) {
  return (
    <div className="space-y-3">
      <pre
        data-testid={testId}
        className="max-h-80 overflow-auto whitespace-pre-wrap rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed"
      >
        {text}
      </pre>
      <Button type="button" onClick={() => copyText(text, label)}>
        <Copy className="mr-2 h-4 w-4" /> Copy {label.toLowerCase()}
      </Button>
    </div>
  );
}

function VideoCard({ inApp, user, brief, banned }) {
  const paid = planIncludesVideo(user);
  const request = buildMayaRequest(brief);

  let body;
  if (inApp && paid) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Maya records the voice, builds a vertical video from your product's picture and gives it a tracked
          link, with the maker's picture rules checked first. The product needs to be on your Products page.
        </p>
        <Button
          type="button"
          disabled={!request}
          onClick={() => window.dispatchEvent(new CustomEvent("apx:ask-maya", { detail: { text: request } }))}
        >
          <Sparkles className="mr-2 h-4 w-4" /> Make the video with Maya
        </Button>
        {!request && !banned && <p className="text-xs text-muted-foreground">Add the product name first.</p>}
      </>
    );
  } else if (paid) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">Your plan includes video. Open the builder inside APX and Maya makes it.</p>
        <Button asChild><Link to="/ad-studio">Open in APX</Link></Button>
      </>
    );
  } else if (user) {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Making the video is part of the paid plans: Maya records the voice, builds the video and gives it a
          tracked link. Your free plan keeps the script writer above.
        </p>
        <Button asChild><Link to="/pricing">See the plans</Link></Button>
      </>
    );
  } else {
    body = (
      <>
        <p className="text-sm text-muted-foreground">
          Affiliate Pro X writes the script, records the voice, builds the video and gives it a tracked link,
          with these rule checks done for you.
        </p>
        <div className="flex flex-wrap gap-2">
          <Button asChild><Link to="/register">Create a free account</Link></Button>
          <Button asChild variant="outline"><Link to="/login">Sign in</Link></Button>
        </div>
      </>
    );
  }

  return (
    <Card className="border-primary/30 bg-primary/5">
      <CardHeader className="pb-2">
        <CardTitle className="flex items-center gap-2 text-lg">
          <Clapperboard className="h-5 w-5" /> Want the video made for you?
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3">
        {banned ? <p className="text-sm text-muted-foreground">Not for this product type: it's banned or restricted in branded content.</p> : body}
      </CardContent>
    </Card>
  );
}

export default function AdBuilder({ inApp = false }) {
  const { user } = useAuth();
  const saved = useMemo(loadSaved, []);
  const [brief, setBrief] = useState(() => ({ ...EMPTY, ...(saved?.brief || EXAMPLE) }));
  const [isExample, setIsExample] = useState(!saved);
  const [ticked, setTicked] = useState(() => saved?.ticked || {});

  useEffect(() => {
    try { localStorage.setItem(STORE_KEY, JSON.stringify({ brief, ticked })); } catch { /* storage off */ }
  }, [brief, ticked]);

  const set = (key) => (value) => { setIsExample(false); setBrief((b) => ({ ...b, [key]: value })); };

  const checks = runChecks(brief);
  const prompt = buildPrompt(brief);
  const banned = prompt === null;
  const groups = checklistFor(brief.category);
  const allItems = groups.flatMap((g) => g.items);
  const done = allItems.filter((i) => ticked[i.id]).length;

  return (
    <div className={cn("text-foreground", inApp ? "space-y-6" : "min-h-screen bg-background px-4 py-8 sm:px-6")}>
      <div className={cn("mx-auto max-w-6xl space-y-6")}>
        {!inApp && (
          <div className="flex items-center justify-between">
            <span className="text-sm font-semibold">Affiliate Pro X</span>
            <Link to={user ? "/" : "/login"} className="text-sm text-muted-foreground hover:text-foreground">
              {user ? "Open APX" : "Sign in"}
            </Link>
          </div>
        )}

        <header className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-widest text-muted-foreground">Free · works with Gemini, ChatGPT or Claude</p>
          <h1 className="font-heading text-3xl font-bold sm:text-4xl">Faceless Ad Builder</h1>
          <p className="max-w-2xl text-muted-foreground">
            Fill in the brief and get the plan for a rule-safe short video ad: the script, the voice lines, the
            presenter prompt and the caption. Paste it into your own AI to write it out, then make the video in
            your video tool{inApp ? ", or let Maya make it" : ""}.
          </p>
        </header>

        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.15fr)]">
          <Card>
            <CardHeader><CardTitle className="text-lg">1 · The brief</CardTitle></CardHeader>
            <CardContent className="space-y-4">
              {isExample && (
                <div className="rounded-md border border-dashed p-3 text-sm text-muted-foreground">
                  Filled in with an example product so you can see how it works.{" "}
                  <button
                    type="button"
                    className="underline hover:text-foreground"
                    onClick={() => { setIsExample(false); setBrief({ ...EMPTY, template: brief.template }); }}
                  >
                    Clear the form
                  </button>
                </div>
              )}
              <Field label="Product name" htmlFor="ab-product">
                <Input id="ab-product" value={brief.product} onChange={(e) => set("product")(e.target.value)} placeholder="e.g. Heatless curling rod" />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Brand or maker" htmlFor="ab-maker">
                  <Input id="ab-maker" value={brief.maker} onChange={(e) => set("maker")(e.target.value)} placeholder="e.g. SilkCurl" />
                </Field>
                <Field label="What kind of product?" htmlFor="ab-category">
                  <NativeSelect id="ab-category" value={brief.category} onChange={set("category")} options={CATEGORIES} />
                </Field>
              </div>
              <Field label="Facts you're allowed to say" htmlFor="ab-facts" hint="The AI may only use these. No results, no timings, no promises.">
                <Textarea
                  id="ab-facts" rows={5} value={brief.facts}
                  onChange={(e) => set("facts")(e.target.value)}
                  placeholder="Plain facts from the label or the maker's own approved wording. One per line."
                />
              </Field>
              <div className="grid gap-4 sm:grid-cols-2">
                <Field label="Where will it be posted?" htmlFor="ab-platform">
                  <NativeSelect id="ab-platform" value={brief.platform} onChange={set("platform")} options={PLATFORMS.map((p) => ({ value: p, label: p }))} />
                </Field>
                <Field label="Look" htmlFor="ab-look">
                  <NativeSelect id="ab-look" value={brief.look} onChange={set("look")} options={LOOKS} />
                </Field>
              </div>
              <Field label="Voice" htmlFor="ab-voice">
                <NativeSelect id="ab-voice" value={brief.voice} onChange={set("voice")} options={VOICES} />
              </Field>
              <div className="space-y-1.5">
                <span className="text-sm font-medium" id="ab-tpl">Template</span>
                <div className="grid gap-2 sm:grid-cols-2" role="group" aria-labelledby="ab-tpl">
                  {TEMPLATES.map((t) => (
                    <button
                      key={t.id} type="button" aria-pressed={brief.template === t.id}
                      onClick={() => setBrief((b) => ({ ...b, template: t.id }))}
                      className={cn(
                        "rounded-lg border p-3 text-left transition-colors hover:bg-muted/50",
                        brief.template === t.id && "border-primary bg-primary/10",
                      )}
                    >
                      <span className="block text-sm font-semibold">{t.name}</span>
                      <span className="block font-mono text-xs text-muted-foreground">{t.meta}</span>
                    </button>
                  ))}
                </div>
              </div>
            </CardContent>
          </Card>

          <div className="min-w-0 space-y-6">
            <Card>
              <CardHeader className="flex-row items-center justify-between space-y-0">
                <CardTitle className="text-lg">2 · Rules check</CardTitle>
                <span className="font-mono text-xs text-muted-foreground" data-testid="check-summary">{checkSummary(checks)}</span>
              </CardHeader>
              <CardContent className="space-y-2" aria-live="polite">
                {checks.map((c, i) => {
                  const chip = CHIP[c.level];
                  const Icon = chip.icon;
                  return (
                    <div key={i} className={cn("flex items-start gap-3 rounded-md border p-3 text-sm", chip.cls)}>
                      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                      <span><strong className="mr-1">{chip.word}:</strong>{c.msg}</span>
                    </div>
                  );
                })}
              </CardContent>
            </Card>

            <Card>
              <CardHeader><CardTitle className="text-lg">3 · Make it</CardTitle></CardHeader>
              <CardContent>
                <Tabs defaultValue="any">
                  <TabsList className="h-auto flex-wrap">
                    <TabsTrigger value="any">Any AI</TabsTrigger>
                    <TabsTrigger value="claude">Claude skill</TabsTrigger>
                    <TabsTrigger value="gem">Gemini Gem / ChatGPT</TabsTrigger>
                    <TabsTrigger value="post">Before you post</TabsTrigger>
                  </TabsList>

                  <TabsContent value="any" className="space-y-3 pt-2">
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                      <li><strong className="text-foreground">Copy</strong> the instruction below.</li>
                      <li>Open your AI and <strong className="text-foreground">paste</strong> it into a new chat.</li>
                      <li>It gives you the storyboard, voice script, presenter prompt and caption.</li>
                    </ol>
                    {banned ? (
                      <div className="rounded-md border border-red-500/30 bg-red-500/10 p-3 text-sm" data-testid="blocked">
                        This product type is banned or restricted in branded content, so there's no instruction to copy. Pick a different product.
                      </div>
                    ) : (
                      <CopyBlock text={prompt} label="Instruction" testId="prompt" />
                    )}
                    <p className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      Open your AI:
                      <a className="underline hover:text-foreground" href="https://gemini.google.com/app" target="_blank" rel="noopener noreferrer">Gemini</a>
                      <a className="underline hover:text-foreground" href="https://chatgpt.com/" target="_blank" rel="noopener noreferrer">ChatGPT</a>
                      <a className="underline hover:text-foreground" href="https://claude.ai/new" target="_blank" rel="noopener noreferrer">Claude</a>
                    </p>
                  </TabsContent>

                  <TabsContent value="claude" className="space-y-3 pt-2">
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                      <li>Make a folder named <strong className="text-foreground">creative-video-director</strong>.</li>
                      <li>Inside it, save the text below as a file named <strong className="text-foreground">SKILL.md</strong>.</li>
                      <li>Zip the folder, then in Claude go to <strong className="text-foreground">Settings → Capabilities → Skills → Upload skill</strong>.</li>
                      <li>Then just say: <em>"Use the creative video director skill. Make a 15-second TikTok ad for …"</em></li>
                    </ol>
                    <CopyBlock text={SKILL_TEXT} label="Skill text" testId="skill" />
                  </TabsContent>

                  <TabsContent value="gem" className="space-y-3 pt-2">
                    <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                      <li><strong className="text-foreground">Gemini:</strong> Gems → New Gem, name it "Ad Director", paste the text below into Instructions, and save.</li>
                      <li><strong className="text-foreground">ChatGPT:</strong> GPTs → Create → Configure, paste the text below into Instructions, and save.</li>
                      <li>Then just tell it the product. It follows these rules every time.</li>
                    </ol>
                    <CopyBlock text={GEM_TEXT} label="Instructions" testId="gem" />
                  </TabsContent>

                  <TabsContent value="post" className="space-y-4 pt-2">
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-mono text-xs text-muted-foreground" data-testid="post-progress">{done} of {allItems.length} done</span>
                      <button type="button" className="text-muted-foreground underline hover:text-foreground" onClick={() => setTicked({})}>Untick all</button>
                    </div>
                    {groups.map((g) => (
                      <div key={g.group} className="space-y-2">
                        <p className="font-mono text-xs uppercase tracking-wider text-muted-foreground">{g.group}</p>
                        {g.items.map((item) => (
                          <label key={item.id} htmlFor={`ab-chk-${item.id}`} className="flex cursor-pointer items-start gap-3 text-sm">
                            <Checkbox
                              id={`ab-chk-${item.id}`} checked={!!ticked[item.id]}
                              onCheckedChange={(v) => setTicked((t) => ({ ...t, [item.id]: v === true }))}
                            />
                            <span>{item.t}</span>
                          </label>
                        ))}
                      </div>
                    ))}
                  </TabsContent>
                </Tabs>
              </CardContent>
            </Card>

            <VideoCard inApp={inApp} user={user} brief={brief} banned={banned} />
          </div>
        </div>

        <p className="text-xs text-muted-foreground">
          Platform rules change. Check TikTok's Branded Content Policy and each product maker's affiliate rules
          yourself before posting. This tool doesn't promise views, sales or income.
        </p>
      </div>
    </div>
  );
}
