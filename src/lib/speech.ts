// Real browser SpeechSynthesis & SpeechRecognition utilities

export function isSpeechSynthesisSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

export function getAvailableVoices(): SpeechSynthesisVoice[] {
  if (!isSpeechSynthesisSupported()) return [];
  return window.speechSynthesis.getVoices() || [];
}

export interface SpeakOptions {
  text: string;
  lang?: string;
  voiceURI?: string;
  rate?: number;
  pitch?: number;
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (msg: string) => void;
  onBoundary?: (charIndex: number) => void;
}

export function stopSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.cancel();
  } catch {
    // ignore
  }
}

export function pauseSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.pause();
  } catch {
    // ignore
  }
}

export function resumeSpeaking(): void {
  if (!isSpeechSynthesisSupported()) return;
  try {
    window.speechSynthesis.resume();
  } catch {
    // ignore
  }
}

export function sanitizeTextForSpeech(raw: string): string {
  return raw
    .replace(/\r\n/g, '\n')
    // Remove code fences while keeping readable content
    .replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, '$1')
    // Convert markdown images ![alt](url) -> alt
    .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Convert markdown links [label](url) -> label
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
    // Strip markdown inline code backticks
    .replace(/`([^`]*)`/g, '$1')
    // Strip markdown horizontal rules (---, ***, ___)
    .replace(/^[ \t]*([-*_]){3,}[ \t]*$/gm, '')
    // Strip leading heading hashes (#, ##, ###), blockquotes (>), and bullet markers (*, -, +, •)
    .replace(/^[ \t]*#{1,6}[ \t]*/gm, '')
    .replace(/^[ \t]*>+[ \t]*/gm, '')
    .replace(/^[ \t]*[*+\-•◦▪‣][ \t]+/gm, '')
    // Strip table separator rows
    .replace(/^[ \t]*\|?[-: ]+\|[-:| ]+\|?[ \t]*$/gm, '')
    // Remove raw markdown emphasis/symbol characters (#, *, _, ~, `, |, ^, \, brackets, decorative icons)
    .replace(/[#*_~`|^\[\]{}<>\\•●◆▪▸►→←↑↓✓✔✗✘✕★☆✦✧✨]/g, ' ')
    // Strip pictographic emojis so Read Aloud never reads emoji names out loud
    .replace(/\p{Extended_Pictographic}/gu, ' ')
    .replace(/[\uFE0F\u200D]/g, '')
    // Turn line breaks into natural short pauses
    .replace(/\n{2,}/g, '. ')
    .replace(/\n+/g, ', ')
    // Clean repeated punctuation and extra whitespace
    .replace(/\s+([.,!?;:])/g, '$1')
    .replace(/([.,!?;:]){2,}/g, '$1')
    .replace(/,\s*\./g, '.')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function speakText(options: SpeakOptions): boolean {
  if (!isSpeechSynthesisSupported()) {
    options.onError?.('Text-to-speech is not supported in this browser.');
    return false;
  }
  const clean = sanitizeTextForSpeech(options.text);
  if (!clean) {
    options.onError?.('There is no readable text to speak aloud.');
    return false;
  }
  stopSpeaking();
  const utterance = new SpeechSynthesisUtterance(clean);
  utterance.rate = Math.max(0.5, Math.min(2, options.rate ?? 1));
  utterance.pitch = Math.max(0.5, Math.min(2, options.pitch ?? 1));
  if (options.lang) utterance.lang = options.lang;
  if (options.voiceURI) {
    const match = getAvailableVoices().find((v) => v.voiceURI === options.voiceURI);
    if (match) utterance.voice = match;
  }
  utterance.onstart = () => options.onStart?.();
  utterance.onend = () => options.onEnd?.();
  utterance.onerror = (evt) => {
    if (evt.error !== 'interrupted' && evt.error !== 'canceled') {
      options.onError?.(`Speech playback error: ${evt.error}`);
    }
    options.onEnd?.();
  };
  utterance.onboundary = (evt) => {
    if (typeof evt.charIndex === 'number') {
      options.onBoundary?.(evt.charIndex);
    }
  };
  window.speechSynthesis.speak(utterance);
  return true;
}

export function splitIntoSentences(text: string): string[] {
  const cleaned = text.replace(/\r\n/g, '\n').trim();
  if (!cleaned) return [];
  const matches = cleaned.match(/[^.!?\n]+[.!?\n]*/g);
  return (matches || [cleaned]).map((s) => s.trim()).filter(Boolean);
}

// Type-safe wrapper for browser Web Speech Recognition API
export interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: ArrayLike<{
    isFinal: boolean;
    length: number;
    [index: number]: { transcript: string; confidence?: number };
  }>;
}

export interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((ev: SpeechRecognitionEventLike) => void) | null;
  onerror: ((ev: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}

export function createSpeechRecognition(): SpeechRecognitionLike | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as {
    SpeechRecognition?: new () => SpeechRecognitionLike;
    webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  };
  const Ctor = w.SpeechRecognition || w.webkitSpeechRecognition;
  if (!Ctor) return null;
  return new Ctor();
}

export function isSpeechRecognitionSupported(): boolean {
  if (typeof window === 'undefined') return false;
  const w = window as unknown as {
    SpeechRecognition?: unknown;
    webkitSpeechRecognition?: unknown;
  };
  return Boolean(w.SpeechRecognition || w.webkitSpeechRecognition);
}

export function downloadTextFile(filename: string, content: string, mime = 'text/plain;charset=utf-8'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export function downloadBase64File(filename: string, base64: string, mime = 'audio/wav'): void {
  const byteString = atob(base64);
  const bytes = new Uint8Array(byteString.length);
  for (let i = 0; i < byteString.length; i++) {
    bytes[i] = byteString.charCodeAt(i);
  }
  const blob = new Blob([bytes], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
