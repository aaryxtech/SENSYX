import 'dotenv/config';
import dns from 'node:dns/promises';
import net from 'node:net';
import path from 'node:path';
import fs from 'node:fs';
import express, { type Request, type Response, type NextFunction } from 'express';
import * as cheerio from 'cheerio';
import { createServer as createViteServer } from 'vite';

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// ---------------------------------------------------------------------------
// OpenRouter Unified Model Registry (capability-matched per task)
// ---------------------------------------------------------------------------
type TaskType = 'text' | 'vision' | 'audio_transcribe' | 'translate' | 'tts';

interface ModelSpec {
  primary: string;
  fallback: string;
  modalities: string[];
}

const MODEL_REGISTRY: Record<TaskType, ModelSpec> = {
  text: {
    primary: process.env.OPENROUTER_TEXT_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
    modalities: ['text'],
  },
  translate: {
    primary: process.env.OPENROUTER_TEXT_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
    modalities: ['text'],
  },
  vision: {
    primary: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
    modalities: ['text', 'image'],
  },
  audio_transcribe: {
    primary: process.env.OPENROUTER_AUDIO_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-audio-preview',
    modalities: ['text', 'audio'],
  },
  tts: {
    primary: process.env.OPENROUTER_TTS_MODEL || 'openai/gpt-audio-mini',
    fallback: 'openai/gpt-4o-audio-preview',
    modalities: ['text', 'audio_out'],
  },
};

const ALLOWED_IMAGE_MIME = new Set([
  'image/png',
  'image/jpeg',
  'image/jpg',
  'image/webp',
  'image/gif',
]);

const ALLOWED_AUDIO_FORMATS = new Set([
  'wav',
  'mp3',
  'mpeg',
  'webm',
  'ogg',
  'm4a',
  'mp4',
  'flac',
  'aac',
]);

const MAX_IMAGE_BYTES = 12 * 1024 * 1024;
const MAX_AUDIO_BYTES = 15 * 1024 * 1024;
const MAX_TEXT_CHARS = 60000;
const MAX_HTML_FETCH_BYTES = 2 * 1024 * 1024;

// ---------------------------------------------------------------------------
// Simple sliding-window in-memory rate limiter
// ---------------------------------------------------------------------------
const rateBuckets = new Map<string, number[]>();
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQ = 45;

function rateLimitMiddleware(req: Request, res: Response, next: NextFunction) {
  const ip =
    (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
    req.socket.remoteAddress ||
    'local';
  const now = Date.now();
  const history = (rateBuckets.get(ip) || []).filter((t) => now - t < RATE_WINDOW_MS);
  if (history.length >= RATE_MAX_REQ) {
    res.status(429).json({
      error: 'Too many requests. Please wait a moment before trying again.',
      code: 'RATE_LIMITED',
    });
    return;
  }
  history.push(now);
  rateBuckets.set(ip, history);
  next();
}

setInterval(() => {
  const now = Date.now();
  for (const [ip, times] of rateBuckets.entries()) {
    const active = times.filter((t) => now - t < RATE_WINDOW_MS);
    if (active.length === 0) rateBuckets.delete(ip);
    else rateBuckets.set(ip, active);
  }
}, 120_000).unref?.();

// ---------------------------------------------------------------------------
// Strict SSRF Protection for /api/web-fetch
// ---------------------------------------------------------------------------
function isPrivateIp(ip: string): boolean {
  const normalized = ip.toLowerCase().trim();
  if (net.isIPv4(normalized)) {
    const parts = normalized.split('.').map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true;
    if (a >= 224) return true;
    return false;
  }
  if (net.isIPv6(normalized)) {
    if (normalized === '::' || normalized === '::1') return true;
    if (normalized.startsWith('fe80:') || normalized.startsWith('fc') || normalized.startsWith('fd')) {
      return true;
    }
    if (normalized.startsWith('::ffff:')) {
      const mapped = normalized.slice(7);
      if (net.isIPv4(mapped)) return isPrivateIp(mapped);
    }
    return false;
  }
  return true;
}

async function validateExternalUrl(rawUrl: string): Promise<URL> {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    throw new Error('Invalid URL format. Please include https:// or http://.');
  }

  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('Only http:// and https:// URLs are supported.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('URLs containing credentials are not allowed.');
  }
  if (parsed.port && parsed.port !== '80' && parsed.port !== '443') {
    throw new Error('Only standard web ports (80 and 443) are allowed.');
  }

  const host = parsed.hostname.toLowerCase();
  if (
    host === 'localhost' ||
    host.endsWith('.localhost') ||
    host.endsWith('.local') ||
    host.endsWith('.internal') ||
    host === 'metadata.google.internal' ||
    host === 'metadata'
  ) {
    throw new Error('Local and internal network addresses cannot be accessed.');
  }

  if (net.isIP(host)) {
    if (isPrivateIp(host)) {
      throw new Error('Private and loopback IP addresses cannot be accessed.');
    }
    return parsed;
  }

  let lookups: Array<{ address: string }>;
  try {
    lookups = await dns.lookup(host, { all: true });
  } catch {
    throw new Error('Could not resolve that domain name.');
  }
  if (!lookups.length || lookups.some((entry) => isPrivateIp(entry.address))) {
    throw new Error('Target domain resolves to a restricted network address.');
  }
  return parsed;
}

async function safeFetchHtml(initialUrl: string): Promise<{ finalUrl: string; html: string; contentType: string }> {
  let currentUrl = initialUrl;
  for (let hop = 0; hop < 4; hop++) {
    const valid = await validateExternalUrl(currentUrl);
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8500);
    let response: globalThis.Response;
    try {
      response = await fetch(valid.toString(), {
        method: 'GET',
        redirect: 'manual',
        signal: controller.signal,
        headers: {
          'User-Agent': 'SONNIXX-Accessibility-Reader/1.0',
          Accept: 'text/html,text/plain;q=0.9,*/*;q=0.1',
        },
      });
    } finally {
      clearTimeout(timer);
    }

    if (response.status >= 300 && response.status < 400) {
      const location = response.headers.get('location');
      if (!location) throw new Error('Redirect response missing target location.');
      currentUrl = new URL(location, valid).toString();
      continue;
    }

    if (!response.ok) {
      throw new Error(`Website responded with status ${response.status}.`);
    }

    const contentType = (response.headers.get('content-type') || '').toLowerCase();
    if (!contentType.includes('text/html') && !contentType.includes('text/plain')) {
      throw new Error('That URL does not point to a readable HTML or text webpage.');
    }

    const reader = response.body?.getReader();
    if (!reader) {
      const text = await response.text();
      return { finalUrl: valid.toString(), html: text.slice(0, MAX_HTML_FETCH_BYTES), contentType };
    }

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      total += value.byteLength;
      if (total > MAX_HTML_FETCH_BYTES) {
        await reader.cancel();
        break;
      }
      chunks.push(value);
    }
    const merged = Buffer.concat(chunks.map((c) => Buffer.from(c))).toString('utf-8');
    return { finalUrl: valid.toString(), html: merged, contentType };
  }
  throw new Error('Too many redirects while fetching webpage.');
}

// ---------------------------------------------------------------------------
// OpenRouter Request Helper
// ---------------------------------------------------------------------------
function getOpenRouterKey(): string {
  return (process.env.OPENROUTER_API_KEY || '').trim();
}

function estimateBase64Bytes(base64: string): number {
  const cleaned = base64.replace(/\s+/g, '');
  const padding = cleaned.endsWith('==') ? 2 : cleaned.endsWith('=') ? 1 : 0;
  return Math.max(0, Math.floor((cleaned.length * 3) / 4) - padding);
}

function mapAudioFormat(mimeOrName: string): string {
  const lower = mimeOrName.toLowerCase();
  if (lower.includes('wav')) return 'wav';
  if (lower.includes('mp3') || lower.includes('mpeg')) return 'mp3';
  if (lower.includes('ogg')) return 'ogg';
  if (lower.includes('m4a') || lower.includes('mp4')) return 'mp4';
  if (lower.includes('flac')) return 'flac';
  if (lower.includes('aac')) return 'aac';
  if (lower.includes('webm')) return 'webm';
  return 'wav';
}

async function callOpenRouter(body: Record<string, unknown>, timeoutMs = 45_000) {
  const apiKey = getOpenRouterKey();
  if (!apiKey) {
    const err = new Error(
      'OpenRouter API key is not configured on the server. Add OPENROUTER_API_KEY in Settings / Secrets to run AI features.'
    ) as Error & { status?: number; code?: string };
    err.status = 503;
    err.code = 'KEY_MISSING';
    throw err;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch('https://openrouter.ai/api/v1/chat/completions', {
      method: 'POST',
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
        'HTTP-Referer': process.env.APP_URL || 'https://sonnixx.app',
        'X-Title': 'SONNIXX Accessibility Platform',
      },
      body: JSON.stringify(body),
    });

    const rawText = await response.text();
    let json: Record<string, unknown> = {};
    try {
      json = JSON.parse(rawText);
    } catch {
      json = {};
    }

    if (!response.ok) {
      const apiErrObj = json.error as { message?: string } | undefined;
      const upstreamMsg = apiErrObj?.message || `Upstream provider error (${response.status})`;
      const err = new Error(
        response.status === 401 || response.status === 403
          ? 'OpenRouter rejected the server API key. Please verify OPENROUTER_API_KEY.'
          : response.status === 429
            ? 'OpenRouter rate limit reached. Please try again in a few seconds.'
            : upstreamMsg
      ) as Error & { status?: number; code?: string };
      err.status = response.status >= 400 && response.status < 600 ? response.status : 502;
      err.code = response.status === 401 ? 'AUTH_ERROR' : 'PROVIDER_ERROR';
      throw err;
    }

    return json;
  } catch (error) {
    if ((error as Error).name === 'AbortError') {
      const err = new Error('The AI request timed out. Please try with a smaller file or shorter prompt.') as Error & {
        status?: number;
        code?: string;
      };
      err.status = 504;
      err.code = 'TIMEOUT';
      throw err;
    }
    throw error;
  } finally {
    clearTimeout(timer);
  }
}

function extractAssistantText(json: Record<string, unknown>): string {
  const choices = json.choices as Array<{ message?: { content?: string | Array<{ text?: string }> } }> | undefined;
  const content = choices?.[0]?.message?.content;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .map((part) => (typeof part?.text === 'string' ? part.text : ''))
      .join('\n')
      .trim();
  }
  return '';
}

function formatCleanDisplayText(raw: string, task: TaskType): string {
  let out = raw.replace(/\r\n/g, '\n');
  // Remove code fence markers while keeping content
  out = out.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, '$1');
  // Convert markdown headings (#, ##, ###) to clean emoji section headers (or plain headings for translate)
  out = out.replace(/^[ \t]*#{1,6}[ \t]*(.+)$/gm, (_match, title: string) => {
    const cleanTitle = title.replace(/[*_`#]+/g, '').trim();
    if (task === 'translate' || task === 'audio_transcribe') return cleanTitle;
    return /^\p{Extended_Pictographic}/u.test(cleanTitle) ? cleanTitle : `📌 ${cleanTitle}`;
  });
  // Convert markdown bullet points (* , - , + ) at start of line into clean round bullets (• )
  out = out.replace(/^[ \t]*[*+\-][ \t]+/gm, '• ');
  // Remove horizontal rule lines (---, ***, ___)
  out = out.replace(/^[ \t]*([-*_]){3,}[ \t]*$/gm, '');
  // Strip bold/italic stars, underscores, backticks, and remaining stray hashtags
  out = out.replace(/[*_`~]/g, '');
  out = out.replace(/(^|\s)#+/g, '$1');
  // Collapse excess blank lines
  out = out.replace(/\n{3,}/g, '\n\n').trim();
  return out;
}

function sanitizeHref(raw: string | undefined, baseUrl: string): string | null {
  if (!raw) return null;
  try {
    const resolved = new URL(raw, baseUrl);
    if (resolved.protocol === 'http:' || resolved.protocol === 'https:') {
      return resolved.toString();
    }
    return null;
  } catch {
    return null;
  }
}

// ---------------------------------------------------------------------------
// Server Bootstrap
// ---------------------------------------------------------------------------
async function startServer() {
  const app = express();
  app.set('trust proxy', 1);

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    next();
  });

  app.use(express.json({ limit: '22mb' }));

  // 1. Safe server status check (never leaks secrets)
  app.get('/api/status', (_req, res) => {
    const configured = Boolean(getOpenRouterKey());
    res.json({
      aiConfigured: configured,
      provider: 'OpenRouter',
      endpoint: '/api/openrouter',
      capabilities: {
        text: configured,
        vision: configured,
        audioTranscribe: configured,
        translate: configured,
        ttsDownload: configured,
        browserSpeech: true,
      },
      models: {
        text: MODEL_REGISTRY.text.primary,
        vision: MODEL_REGISTRY.vision.primary,
        audio_transcribe: MODEL_REGISTRY.audio_transcribe.primary,
        tts: MODEL_REGISTRY.tts.primary,
      },
    });
  });

  // 2. Unified single server-side AI endpoint for ALL 14 SONNIXX modules
  app.post('/api/openrouter', rateLimitMiddleware, async (req: Request, res: Response) => {
    try {
      const {
        task = 'text',
        systemPrompt = '',
        prompt = '',
        images = [],
        audio,
        voice = 'alloy',
        temperature = 0.2,
        maxTokens = 1600,
      } = req.body || {};

      if (!['text', 'vision', 'audio_transcribe', 'translate', 'tts'].includes(task)) {
        res.status(400).json({ error: 'Unsupported AI task requested.', code: 'INVALID_TASK' });
        return;
      }

      const taskType = task as TaskType;
      const spec = MODEL_REGISTRY[taskType];

      if (typeof prompt !== 'string' || (!prompt.trim() && (!Array.isArray(images) || images.length === 0) && !audio)) {
        res.status(400).json({ error: 'Please provide text, an image, or an audio clip.', code: 'EMPTY_INPUT' });
        return;
      }

      if (prompt.length > MAX_TEXT_CHARS) {
        res.status(400).json({
          error: `Text input exceeds the ${MAX_TEXT_CHARS.toLocaleString()} character limit.`,
          code: 'INPUT_TOO_LARGE',
        });
        return;
      }

      const clampedTemp = typeof temperature === 'number' ? Math.max(0, Math.min(1, temperature)) : 0.2;
      const clampedMaxTokens = typeof maxTokens === 'number' ? Math.max(64, Math.min(4096, Math.floor(maxTokens))) : 1600;

      // Handle TTS downloadable audio synthesis via OpenRouter audio-output model
      if (taskType === 'tts') {
        const cleanVoice = ['alloy', 'echo', 'fable', 'onyx', 'nova', 'shimmer', 'ash', 'ballad', 'coral', 'sage', 'verse'].includes(
          String(voice)
        )
          ? String(voice)
          : 'alloy';
        const spokenText = prompt
          .replace(/!\[([^\]]*)\]\([^)]*\)/g, '$1')
          .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
          .replace(/[#*_~`|^\[\]{}<>\\•●◆▪▸►→←↑↓✓✔✗✘✕★☆✦✧✨]/g, ' ')
          .replace(/\p{Extended_Pictographic}/gu, ' ')
          .replace(/[\uFE0F\u200D]/g, '')
          .replace(/\s{2,}/g, ' ')
          .trim()
          .slice(0, 3500);
        try {
          const ttsJson = await callOpenRouter(
            {
              model: spec.primary,
              modalities: ['text', 'audio'],
              audio: { voice: cleanVoice, format: 'wav' },
              messages: [
                {
                  role: 'system',
                  content:
                    'Read only the spoken words clearly with natural accessibility pacing. Never pronounce hashtags, asterisks, markdown symbols, underscores, brackets, or bullets. Do not add commentary or intro text.',
                },
                { role: 'user', content: spokenText },
              ],
            },
            50_000
          );
          const choices = ttsJson.choices as Array<{
            message?: { audio?: { data?: string; format?: string }; content?: string };
          }>;
          const audioData = choices?.[0]?.message?.audio?.data;
          if (!audioData) {
            res.json({
              supported: false,
              text: '',
              error: 'Audio export is not available from the active OpenRouter model. Use Read Aloud for instant playback.',
            });
            return;
          }
          res.json({
            supported: true,
            audioBase64: audioData,
            mimeType: 'audio/wav',
            model: spec.primary,
          });
          return;
        } catch (ttsErr) {
          const errStatus = (ttsErr as { status?: number }).status || 502;
          if (errStatus === 503) {
            res.status(503).json({ error: (ttsErr as Error).message, code: 'KEY_MISSING' });
            return;
          }
          res.json({
            supported: false,
            error: (ttsErr as Error).message || 'Audio file export is unavailable on this model. Browser Read Aloud remains available.',
          });
          return;
        }
      }

      // Build multimodal content parts
      const contentParts: Array<Record<string, unknown>> = [];
      if (prompt.trim()) {
        contentParts.push({ type: 'text', text: prompt.trim() });
      }

      if (taskType === 'vision') {
        if (!Array.isArray(images) || images.length === 0) {
          res.status(400).json({ error: 'Please upload or capture an image first.', code: 'MISSING_IMAGE' });
          return;
        }
        if (images.length > 4) {
          res.status(400).json({ error: 'You can analyze up to 4 images per request.', code: 'TOO_MANY_IMAGES' });
          return;
        }
        for (const img of images) {
          if (typeof img !== 'string' || !img.startsWith('data:image/')) {
            res.status(400).json({ error: 'Invalid image format. Use PNG, JPEG, WebP, or GIF.', code: 'INVALID_IMAGE' });
            return;
          }
          const mimeMatch = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
          if (!mimeMatch || !ALLOWED_IMAGE_MIME.has(mimeMatch[1].toLowerCase())) {
            res.status(400).json({ error: 'Unsupported image MIME type.', code: 'INVALID_IMAGE_MIME' });
            return;
          }
          if (estimateBase64Bytes(mimeMatch[2]) > MAX_IMAGE_BYTES) {
            res.status(400).json({ error: 'Each image must be smaller than 12 MB.', code: 'IMAGE_TOO_LARGE' });
            return;
          }
          contentParts.push({
            type: 'image_url',
            image_url: { url: img },
          });
        }
      }

      if (taskType === 'audio_transcribe') {
        if (!audio || typeof audio !== 'object' || typeof audio.data !== 'string') {
          res.status(400).json({ error: 'Please provide an audio file or recording.', code: 'MISSING_AUDIO' });
          return;
        }
        const rawBase64 = audio.data.replace(/^data:[^;]+;base64,/, '');
        if (estimateBase64Bytes(rawBase64) > MAX_AUDIO_BYTES) {
          res.status(400).json({ error: 'Audio file must be smaller than 15 MB.', code: 'AUDIO_TOO_LARGE' });
          return;
        }
        const format = mapAudioFormat(String(audio.format || audio.mimeType || 'wav'));
        if (!ALLOWED_AUDIO_FORMATS.has(format)) {
          res.status(400).json({ error: 'Unsupported audio format.', code: 'INVALID_AUDIO_FORMAT' });
          return;
        }
        contentParts.push({
          type: 'input_audio',
          input_audio: {
            data: rawBase64,
            format: format === 'mpeg' ? 'mp3' : format,
          },
        });
      }

      const styleGuide =
        taskType === 'translate' || taskType === 'audio_transcribe'
          ? 'FORMATTING RULE: Do not use Markdown symbols such as #, *, **, _, or backticks. Use clean plain text and round bullets (•) if lists are needed.'
          : 'FORMATTING RULE: Never use Markdown symbols such as #, ##, ###, *, **, _, __, or backticks. Use clear plain-text headings with helpful emojis (like 📌, ✨, 💡, 📝) and round bullet points (•) for every list.';

      const combinedSystemPrompt = [
        typeof systemPrompt === 'string' ? systemPrompt.trim() : '',
        styleGuide,
      ]
        .filter(Boolean)
        .join('\n\n')
        .slice(0, 4500);

      const messages: Array<Record<string, unknown>> = [
        { role: 'system', content: combinedSystemPrompt },
        {
          role: 'user',
          content: contentParts.length === 1 && contentParts[0].type === 'text' ? contentParts[0].text : contentParts,
        },
      ];

      const attempt = async (modelId: string) =>
        callOpenRouter({
          model: modelId,
          messages,
          temperature: clampedTemp,
          max_tokens: clampedMaxTokens,
        });

      let usedModel = spec.primary;
      let resultJson: Record<string, unknown>;
      try {
        resultJson = await attempt(spec.primary);
      } catch (primaryErr) {
        const pStatus = (primaryErr as { status?: number }).status || 500;
        if (pStatus === 503 || pStatus === 401 || pStatus === 429) {
          throw primaryErr;
        }
        usedModel = spec.fallback;
        resultJson = await attempt(spec.fallback);
      }

      const rawOutput = extractAssistantText(resultJson);
      const output = formatCleanDisplayText(rawOutput, taskType);
      if (!output) {
        res.status(502).json({ error: 'The AI model returned an empty response. Please try again.', code: 'EMPTY_RESPONSE' });
        return;
      }

      res.json({
        text: output,
        model: usedModel,
        task: taskType,
      });
    } catch (error) {
      const status = (error as { status?: number }).status || 500;
      const code = (error as { code?: string }).code || 'INTERNAL_ERROR';
      const message = error instanceof Error ? error.message : 'Unable to complete AI request.';
      res.status(status).json({ error: message, code });
    }
  });

  // 3. Secure Webpage Reader & Accessibility Structural Scanner (SSRF-protected)
  app.post('/api/web-fetch', rateLimitMiddleware, async (req: Request, res: Response) => {
    try {
      const { url, includeHtml = false } = req.body || {};
      if (typeof url !== 'string' || !url.trim()) {
        res.status(400).json({ error: 'Please enter a valid webpage URL.', code: 'INVALID_URL' });
        return;
      }

      const { finalUrl, html } = await safeFetchHtml(url);
      const $ = cheerio.load(html);

      // Remove executable / non-content tags before extracting readable content
      $('script, style, noscript, svg, template, iframe').remove();

      const pageTitle = $('title').first().text().replace(/\s+/g, ' ').trim() || finalUrl;
      const htmlLang = ($('html').attr('lang') || '').trim();

      const headings: Array<{ level: number; text: string }> = [];
      $('h1, h2, h3, h4, h5, h6').each((_, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (text) {
          const level = Number(el.tagName.replace('h', '')) || 2;
          headings.push({ level, text: text.slice(0, 220) });
        }
      });

      const links: Array<{ text: string; href: string }> = [];
      const seenLinks = new Set<string>();
      $('a[href]').each((_, el) => {
        const href = sanitizeHref($(el).attr('href'), finalUrl);
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        if (href && !seenLinks.has(href) && links.length < 60) {
          seenLinks.add(href);
          links.push({ text: text.slice(0, 140) || href, href });
        }
      });

      const images: Array<{ src: string | null; alt: string; hasAlt: boolean }> = [];
      $('img').each((_, el) => {
        if (images.length >= 60) return;
        const rawAlt = $(el).attr('alt');
        const hasAlt = typeof rawAlt === 'string' && rawAlt.trim().length > 0;
        images.push({
          src: sanitizeHref($(el).attr('src'), finalUrl),
          alt: (rawAlt || '').trim().slice(0, 200),
          hasAlt,
        });
      });

      const textBlocks: string[] = [];
      const mainContainer = $('main, article, [role="main"]').first();
      const targetRoot = mainContainer.length ? mainContainer : $('body');
      targetRoot.find('h1, h2, h3, h4, p, li, blockquote').each((_, el) => {
        const t = $(el).text().replace(/\s+/g, ' ').trim();
        if (t && t.length > 2) textBlocks.push(t);
      });
      const mainText = (textBlocks.join('\n\n') || $('body').text().replace(/\s+/g, ' ').trim()).slice(0, 35_000);

      // Structural accessibility checks (honest automated checks — never claiming full WCAG compliance)
      const issues: Array<{
        id: string;
        severity: 'critical' | 'serious' | 'moderate' | 'minor';
        wcag: string;
        element: string;
        explanation: string;
        suggestion: string;
      }> = [];

      if (!htmlLang) {
        issues.push({
          id: 'html-has-lang',
          severity: 'serious',
          wcag: '3.1.1 Language of Page (A)',
          element: '<html>',
          explanation: 'The root document element does not specify a lang attribute.',
          suggestion: 'Add a valid language code such as <html lang="en"> so reading tools pronounce content accurately.',
        });
      }

      if (!pageTitle || pageTitle === finalUrl) {
        issues.push({
          id: 'document-title',
          severity: 'moderate',
          wcag: '2.4.2 Page Titled (A)',
          element: '<title>',
          explanation: 'The page is missing a descriptive <title> element.',
          suggestion: 'Add a concise, descriptive page title inside <head>.',
        });
      }

      let missingAltCount = 0;
      $('img').each((_, el) => {
        const alt = $(el).attr('alt');
        const ariaHidden = $(el).attr('aria-hidden');
        const role = $(el).attr('role');
        if (alt === undefined && ariaHidden !== 'true' && role !== 'presentation') {
          missingAltCount++;
          if (missingAltCount <= 8) {
            issues.push({
              id: `img-alt-${missingAltCount}`,
              severity: 'critical',
              wcag: '1.1.1 Non-text Content (A)',
              element: `<img src="${String($(el).attr('src') || 'image').slice(0, 80)}">`,
              explanation: 'Image is missing an alt attribute.',
              suggestion: 'Provide meaningful alt text describing the image, or alt="" if purely decorative.',
            });
          }
        }
      });

      // Heading hierarchy check
      let prevLevel = 0;
      for (const h of headings) {
        if (prevLevel > 0 && h.level > prevLevel + 1) {
          issues.push({
            id: `heading-order-${h.level}`,
            severity: 'moderate',
            wcag: '1.3.1 Info and Relationships (A)',
            element: `<h${h.level}>${h.text.slice(0, 60)}</h${h.level}>`,
            explanation: `Heading level skipped from H${prevLevel} to H${h.level}.`,
            suggestion: `Use <h${prevLevel + 1}> to preserve a logical reading outline.`,
          });
        }
        prevLevel = h.level;
      }

      // Form labels check
      let unlabeledCount = 0;
      $('input, select, textarea').each((_, el) => {
        const type = ($(el).attr('type') || 'text').toLowerCase();
        if (['hidden', 'submit', 'button', 'reset', 'image'].includes(type)) return;
        const id = $(el).attr('id');
        const hasFor = id ? $(`label[for="${id.replace(/"/g, '')}"]`).length > 0 : false;
        const hasWrap = $(el).closest('label').length > 0;
        const hasAria = Boolean($(el).attr('aria-label') || $(el).attr('aria-labelledby') || $(el).attr('title'));
        if (!hasFor && !hasWrap && !hasAria) {
          unlabeledCount++;
          if (unlabeledCount <= 6) {
            issues.push({
              id: `label-${unlabeledCount}`,
              severity: 'critical',
              wcag: '1.3.1 / 4.1.2 Form Labels (A)',
              element: `<${el.tagName} type="${type}" name="${String($(el).attr('name') || '').slice(0, 40)}">`,
              explanation: 'Form control lacks a programmatically associated label.',
              suggestion: 'Associate a <label for="id"> element or provide an explicit aria-label.',
            });
          }
        }
      });

      // Empty links & buttons
      let emptyInteractive = 0;
      $('a, button').each((_, el) => {
        const text = $(el).text().replace(/\s+/g, ' ').trim();
        const aria = ($(el).attr('aria-label') || $(el).attr('title') || '').trim();
        const imgAlt = ($(el).find('img[alt]').first().attr('alt') || '').trim();
        if (!text && !aria && !imgAlt) {
          emptyInteractive++;
          if (emptyInteractive <= 6) {
            issues.push({
              id: `interactive-name-${emptyInteractive}`,
              severity: 'serious',
              wcag: '2.4.4 / 4.1.2 Link & Button Name (A)',
              element: `<${el.tagName}>`,
              explanation: `Interactive <${el.tagName}> has no visible text or accessible name.`,
              suggestion: 'Add concise visible text or an aria-label describing its action.',
            });
          }
        }
      });

      // Strip event handler attributes from optional HTML snapshot for safe client-side axe-core inspection
      let safeHtmlSnippet: string | undefined;
      if (includeHtml) {
        $('*').each((_, el) => {
          const attribs = (el as { attribs?: Record<string, string> }).attribs || {};
          for (const key of Object.keys(attribs)) {
            if (key.toLowerCase().startsWith('on')) {
              $(el).removeAttr(key);
            }
          }
        });
        safeHtmlSnippet = ($('body').html() || '').slice(0, 120_000);
      }

      res.json({
        url: finalUrl,
        title: pageTitle,
        lang: htmlLang || null,
        headings: headings.slice(0, 50),
        links,
        images,
        text: mainText,
        stats: {
          headingCount: headings.length,
          linkCount: links.length,
          imageCount: images.length,
          missingAltCount,
          unlabeledFormCount: unlabeledCount,
          emptyInteractiveCount: emptyInteractive,
        },
        issues,
        safeHtmlSnippet,
      });
    } catch (error) {
      const msg = error instanceof Error ? error.message : 'Unable to fetch that webpage.';
      res.status(400).json({ error: msg, code: 'FETCH_FAILED' });
    }
  });

  // Frontend Vite middleware (dev) or static build (prod)
  if (!IS_PROD) {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req, res) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`SONNIXX server listening on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start SONNIXX server:', err);
  process.exit(1);
});
