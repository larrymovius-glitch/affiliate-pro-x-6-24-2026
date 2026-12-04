import React, { useEffect, useState } from "react";
import { Volume2, VolumeX, Square, Settings2 } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  RATES, listVoices, loadReadAloud, readAloudSupported, saveReadAloud, speak, stopSpeaking,
} from "@/lib/readAloud";

/** The read-aloud settings, kept in step across every place that shows them. */
export function useReadAloud() {
  const [prefs, setPrefs] = useState(loadReadAloud);
  useEffect(() => {
    const onChange = (e) => setPrefs(e.detail || loadReadAloud());
    window.addEventListener("apx:read-aloud-changed", onChange);
    return () => window.removeEventListener("apx:read-aloud-changed", onChange);
  }, []);
  return [prefs, (next) => setPrefs(saveReadAloud(next))];
}

/**
 * "Listen" for one piece of text: tap to hear it, tap again to stop.
 * Renders nothing on a browser with no speech.
 */
export function ListenButton({ text, label = "Listen", className = "", compact = false }) {
  const [playing, setPlaying] = useState(false);
  useEffect(() => () => { if (playing) stopSpeaking(); }, [playing]);
  if (!readAloudSupported()) return null;

  const toggle = () => {
    if (playing) {
      stopSpeaking();
      setPlaying(false);
      return;
    }
    const started = speak(typeof text === "function" ? text() : text, { onEnd: () => setPlaying(false) });
    setPlaying(started);
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-label={playing ? "Stop reading out loud" : `${label}: read this out loud`}
      aria-pressed={playing}
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full text-xs font-semibold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
        compact ? "p-1" : "px-3 py-1.5 ring-1 ring-white/25 hover:bg-white/10",
        className
      )}
    >
      {playing ? <Square className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
      {!compact && (playing ? "Stop" : label)}
    </button>
  );
}

/**
 * On/off for reading Maya's replies out loud, with voice and speed choices.
 * The voices are the ones already on this device.
 */
export function ReadAloudControl({ className = "" }) {
  const [prefs, setPrefs] = useReadAloud();
  const [voices, setVoices] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => { listVoices().then(setVoices); }, []);
  if (!readAloudSupported()) return null;

  return (
    <div className={cn("flex items-center", className)}>
      <button
        type="button"
        onClick={() => {
          if (prefs.on) stopSpeaking();
          setPrefs({ on: !prefs.on });
        }}
        aria-pressed={prefs.on}
        aria-label={prefs.on ? "Stop reading Maya's replies out loud" : "Read Maya's replies out loud"}
        title={prefs.on ? "Reading replies out loud" : "Read replies out loud"}
        className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
      >
        {prefs.on ? <Volume2 className="w-4 h-4 text-pink-200" /> : <VolumeX className="w-4 h-4" />}
      </button>
      <div className="relative">

        <button
            type="button"
            aria-label="Voice settings"
            aria-expanded={open}
            onClick={() => setOpen((o) => !o)}
            className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
          >
            <Settings2 className="w-4 h-4" />
          </button>

        {open && (
        <div role="dialog" aria-label="Voice settings" className="absolute right-0 top-full z-50 mt-2 w-72 space-y-3 rounded-xl border border-border bg-popover p-4 text-sm text-popover-foreground shadow-xl">
          <p className="font-semibold">How do you want to hear Maya?</p>
          <label className="flex items-center justify-between gap-3">
            <span>Read replies out loud</span>
            <input
              type="checkbox"
              checked={prefs.on}
              onChange={(e) => setPrefs({ on: e.target.checked })}
              className="h-4 w-4 accent-pink-500"
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs text-muted-foreground">Voice (from this device)</span>
            <select
              value={prefs.voice}
              onChange={(e) => setPrefs({ voice: e.target.value })}
              className="w-full rounded-md border border-input bg-background px-2 py-1.5"
            >
              <option value="">This device's usual voice</option>
              {voices.map((v) => (
                <option key={v.voiceURI} value={v.voiceURI}>{v.name} ({v.lang})</option>
              ))}
            </select>
          </label>
          <fieldset className="space-y-1">
            <legend className="text-xs text-muted-foreground">Speed</legend>
            <div className="flex gap-2">
              {RATES.map((r) => (
                <button
                  key={r.value}
                  type="button"
                  aria-pressed={prefs.rate === r.value}
                  onClick={() => setPrefs({ rate: r.value })}
                  className={cn(
                    "flex-1 rounded-md border px-2 py-1",
                    prefs.rate === r.value ? "border-pink-500 bg-pink-500/15 font-semibold" : "border-input"
                  )}
                >
                  {r.label}
                </button>
              ))}
            </div>
          </fieldset>
        <button
            type="button"
            onClick={() => speak("Hi, I'm Maya. This is how I'll sound when I read to you.")}
            className="w-full rounded-md bg-pink-500/90 px-3 py-1.5 font-semibold text-white hover:bg-pink-500"
          >
            Test the voice
          </button>
          <p className="text-xs text-muted-foreground">
            Free. It uses the voices already on your phone or computer, so nothing is sent anywhere.
          </p>
        </div>
        )}
      </div>
    </div>
  );
}
