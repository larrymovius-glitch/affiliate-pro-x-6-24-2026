// Read aloud: Maya's replies and page text spoken with the voice already on
// the person's phone or computer (the browser's speech synthesis). Free to
// run, no account or key, and it uses whatever voice and speed the person has
// set up -- which matters most for someone who can't read the screen.
//
// Screen readers (VoiceOver, TalkBack, NVDA) still work as before; this is for
// people who don't use one but want to hear instead of read.

const STORE_KEY = "apx-read-aloud-v1";
export const RATES = [
  { value: 0.8, label: "Slower" },
  { value: 1, label: "Normal" },
  { value: 1.25, label: "Faster" },
];
const DEFAULTS = { on: false, voice: "", rate: 1 };

/** Markdown and links turned into words that sound right when spoken. */
export function speechText(text) {
  return String(text || "")
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]*)`/g, "$1")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/https?:\/\/\S+/g, "a link")
    .replace(/^\s{0,3}#{1,6}\s+/gm, "")
    .replace(/^\s*[-*•]\s+/gm, "")
    .replace(/(\*\*|__|\*|_|~~)(.*?)\1/g, "$2")
    .replace(/\s*\n+\s*/g, ". ")
    .replace(/(\.\s*){2,}/g, ". ")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, 4000);
}

export function readAloudSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window && typeof window.SpeechSynthesisUtterance === "function";
}

export function loadReadAloud() {
  try {
    const saved = JSON.parse(localStorage.getItem(STORE_KEY) || "null");
    return { ...DEFAULTS, ...(saved && typeof saved === "object" ? saved : {}) };
  } catch {
    return { ...DEFAULTS };
  }
}

export function saveReadAloud(prefs) {
  const next = { ...loadReadAloud(), ...prefs };
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(next));
  } catch {
    // Private browsing can refuse storage; the choice just won't be remembered.
  }
  window.dispatchEvent(new CustomEvent("apx:read-aloud-changed", { detail: next }));
  return next;
}

/** The voices on this device. Some browsers load them a moment after the page. */
export function listVoices() {
  if (!readAloudSupported()) return Promise.resolve([]);
  const now = window.speechSynthesis.getVoices();
  if (now.length) return Promise.resolve(now);
  return new Promise((resolve) => {
    const done = () => resolve(window.speechSynthesis.getVoices());
    window.speechSynthesis.addEventListener("voiceschanged", done, { once: true });
    setTimeout(done, 1500);
  });
}

/**
 * Speaks the text, stopping anything already being read.
 * @param {string} text
 * @param {{ onEnd?: () => void }} [opts]
 */
export function speak(text, { onEnd } = {}) {
  if (!readAloudSupported()) return false;
  const words = speechText(text);
  if (!words) return false;
  const prefs = loadReadAloud();
  window.speechSynthesis.cancel();
  const u = new window.SpeechSynthesisUtterance(words);
  u.rate = Number(prefs.rate) || 1;
  const voice = window.speechSynthesis.getVoices().find((v) => v.voiceURI === prefs.voice);
  if (voice) u.voice = voice;
  if (onEnd) {
    u.onend = onEnd;
    u.onerror = onEnd;
  }
  window.speechSynthesis.speak(u);
  return true;
}

export function stopSpeaking() {
  if (readAloudSupported()) window.speechSynthesis.cancel();
}
