export type ModuleId =
  | 'home'
  | 'vision'
  | 'echo'
  | 'read'
  | 'voice'
  | 'connect'
  | 'lingua'
  | 'speak'
  | 'scene'
  | 'access-scan'
  | 'alert'
  | 'learn'
  | 'web'
  | 'controls'
  | 'studio';

export type AccessibilityCategory = 'visual' | 'hearing' | 'both';

export interface ModuleDefinition {
  id: Exclude<ModuleId, 'home'>;
  name: string;
  shortDesc: string;
  category: AccessibilityCategory;
  categoryLabel: string;
  featured?: boolean;
}

export const MODULES: ModuleDefinition[] = [
  {
    id: 'vision',
    name: 'Vision',
    shortDesc: 'AI image descriptions, OCR, scene understanding and read-aloud support.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
    featured: true,
  },
  {
    id: 'echo',
    name: 'Echo',
    shortDesc: 'Live captions, speech-to-text, speaker labels and transcript export.',
    category: 'hearing',
    categoryLabel: 'Hearing Accessibility',
    featured: true,
  },
  {
    id: 'read',
    name: 'Read',
    shortDesc: 'Accessible PDF reader, focus mode, simplification and highlighting.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
    featured: true,
  },
  {
    id: 'voice',
    name: 'Voice',
    shortDesc: 'Optional speech-to-text input, voice search, editing and playback.',
    category: 'hearing',
    categoryLabel: 'Hearing Accessibility',
    featured: true,
  },
  {
    id: 'connect',
    name: 'Connect',
    shortDesc: 'Two-way text & speech conversation mode with quick message cards.',
    category: 'hearing',
    categoryLabel: 'Hearing Accessibility',
  },
  {
    id: 'lingua',
    name: 'Lingua',
    shortDesc: 'Text, document, image and speech translation with bilingual display.',
    category: 'both',
    categoryLabel: 'Visual & Hearing',
  },
  {
    id: 'speak',
    name: 'Speak',
    shortDesc: 'Text-to-speech studio with voice selection, speed and audio export.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
  },
  {
    id: 'scene',
    name: 'Scene',
    shortDesc: 'Camera-guided capture for scene descriptions, text and follow-up Q&A.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
  },
  {
    id: 'access-scan',
    name: 'Access Scan',
    shortDesc: 'Automated WCAG checks for alt text, contrast, labels and headings.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
  },
  {
    id: 'alert',
    name: 'Alert',
    shortDesc: 'Visual sound notifications, frequency detection and event history.',
    category: 'hearing',
    categoryLabel: 'Hearing Accessibility',
  },
  {
    id: 'learn',
    name: 'Learn',
    shortDesc: 'Simplified lessons, read-aloud study notes, vocab and summaries.',
    category: 'both',
    categoryLabel: 'Visual & Hearing',
  },
  {
    id: 'web',
    name: 'Web',
    shortDesc: 'Safe webpage simplification, summaries, headings and read aloud.',
    category: 'visual',
    categoryLabel: 'Visual Accessibility',
  },
  {
    id: 'controls',
    name: 'Settings',
    shortDesc: 'Font scale, contrast themes, captions, spacing and saved local data.',
    category: 'both',
    categoryLabel: 'Visual & Hearing',
  },
  {
    id: 'studio',
    name: 'Universal Studio',
    shortDesc: 'Unified workspace for images, PDFs, text, audio and video captions.',
    category: 'both',
    categoryLabel: 'Visual & Hearing',
  },
];

export type ContrastMode = 'cream' | 'high' | 'dark' | 'yellow-black';

export interface AccessibilityPreferences {
  fontScale: number; // 0.85 - 1.5
  contrastMode: ContrastMode;
  accentColor: string;
  reducedMotion: boolean;
  strongFocus: boolean;
  letterSpacing: number; // 0 - 0.12 em
  lineHeight: number; // 1.3 - 2.0
  captionSize: number; // 14 - 40 px
  captionBg: string;
  captionFg: string;
  captionFont: 'sans' | 'mono' | 'serif';
  preferredLanguage: string;
  readingFont: 'sans' | 'serif' | 'mono';
  speechRate: number; // 0.5 - 2.0
  autoHighlightSentence: boolean;
}

export const DEFAULT_PREFERENCES: AccessibilityPreferences = {
  fontScale: 1,
  contrastMode: 'cream',
  accentColor: '#ef6437',
  reducedMotion: false,
  strongFocus: true,
  letterSpacing: 0,
  lineHeight: 1.5,
  captionSize: 22,
  captionBg: '#141413',
  captionFg: '#ffffff',
  captionFont: 'sans',
  preferredLanguage: 'en-US',
  readingFont: 'sans',
  speechRate: 1,
  autoHighlightSentence: true,
};

export interface HistoryEntry {
  id: string;
  moduleId: string;
  title: string;
  preview: string;
  createdAt: string;
}

export interface QuickMessageCard {
  id: string;
  label: string;
  text: string;
}

export interface SoundAlertEvent {
  id: string;
  type: string;
  levelDb: number;
  frequencyHz: number;
  message: string;
  timestamp: string;
}

export interface ServerStatus {
  aiConfigured: boolean;
  provider: string;
  endpoint: string;
  capabilities: {
    text: boolean;
    vision: boolean;
    audioTranscribe: boolean;
    translate: boolean;
    ttsDownload: boolean;
    browserSpeech: boolean;
  };
  models?: {
    text: string;
    vision: string;
    audio_transcribe: string;
    tts: string;
  };
}

export const LANGUAGES = [
  { code: 'en-US', label: 'English (US)' },
  { code: 'en-GB', label: 'English (UK)' },
  { code: 'es-ES', label: 'Spanish' },
  { code: 'fr-FR', label: 'French' },
  { code: 'de-DE', label: 'German' },
  { code: 'hi-IN', label: 'Hindi' },
  { code: 'ja-JP', label: 'Japanese' },
  { code: 'ko-KR', label: 'Korean' },
  { code: 'zh-CN', label: 'Chinese (Simplified)' },
  { code: 'ar-SA', label: 'Arabic' },
  { code: 'pt-BR', label: 'Portuguese (Brazil)' },
  { code: 'it-IT', label: 'Italian' },
  { code: 'ru-RU', label: 'Russian' },
  { code: 'nl-NL', label: 'Dutch' },
  { code: 'tr-TR', label: 'Turkish' },
];
