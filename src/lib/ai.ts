import type { ServerStatus } from '../types/sonnixx';

export type AITask = 'text' | 'vision' | 'audio_transcribe' | 'translate' | 'tts';

export interface AIRequestOptions {
  task: AITask;
  systemPrompt?: string;
  prompt: string;
  images?: string[];
  audio?: {
    data: string;
    format: string;
    mimeType?: string;
  };
  voice?: string;
  temperature?: number;
  maxTokens?: number;
  signal?: AbortSignal;
}

export interface AIResponse {
  text: string;
  model?: string;
  task?: AITask;
  supported?: boolean;
  audioBase64?: string;
  mimeType?: string;
  error?: string;
}

export interface WebFetchResult {
  url: string;
  title: string;
  lang: string | null;
  headings: Array<{ level: number; text: string }>;
  links: Array<{ text: string; href: string }>;
  images: Array<{ src: string | null; alt: string; hasAlt: boolean }>;
  text: string;
  stats: {
    headingCount: number;
    linkCount: number;
    imageCount: number;
    missingAltCount: number;
    unlabeledFormCount: number;
    emptyInteractiveCount: number;
  };
  issues: Array<{
    id: string;
    severity: 'critical' | 'serious' | 'moderate' | 'minor';
    wcag: string;
    element: string;
    explanation: string;
    suggestion: string;
  }>;
  safeHtmlSnippet?: string;
}

export async function fetchServerStatus(): Promise<ServerStatus> {
  const res = await fetch('/api/status', { method: 'GET' });
  if (!res.ok) {
    throw new Error('Could not check AI service status.');
  }
  return (await res.json()) as ServerStatus;
}

export async function runAITask(options: AIRequestOptions): Promise<AIResponse> {
  const { signal, ...payload } = options;
  const res = await fetch('/api/openrouter', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
    signal,
  });

  const data = (await res.json().catch(() => ({}))) as AIResponse & { code?: string };
  if (!res.ok) {
    throw new Error(data.error || `Request failed with status ${res.status}.`);
  }
  return data;
}

export async function fetchWebpage(url: string, includeHtml = false, signal?: AbortSignal): Promise<WebFetchResult> {
  const res = await fetch('/api/web-fetch', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ url, includeHtml }),
    signal,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error((data as { error?: string }).error || 'Unable to scan that webpage URL.');
  }
  return data as WebFetchResult;
}
