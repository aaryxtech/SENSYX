import type { IncomingMessage, ServerResponse } from 'node:http';

type TaskType = 'text' | 'vision' | 'audio_transcribe' | 'translate' | 'tts';

interface VercelReq extends IncomingMessage {
  body?: unknown;
}

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => VercelRes;
}

const MODEL_REGISTRY: Record<TaskType, { primary: string; fallback: string }> = {
  text: {
    primary: process.env.OPENROUTER_TEXT_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
  },
  translate: {
    primary: process.env.OPENROUTER_TEXT_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
  },
  vision: {
    primary: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-mini',
  },
  audio_transcribe: {
    primary: process.env.OPENROUTER_AUDIO_MODEL || 'google/gemini-2.5-flash',
    fallback: 'openai/gpt-4o-audio-preview',
  },
  tts: {
    primary: process.env.OPENROUTER_TTS_MODEL || 'openai/gpt-audio-mini',
    fallback: 'openai/gpt-4o-audio-preview',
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

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  if (typeof (res as VercelRes).status === 'function' && typeof (res as VercelRes).json === 'function') {
    (res as VercelRes).status(status).json(payload);
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

async function readBody(req: VercelReq): Promise<Record<string, unknown>> {
  if (req.body && typeof req.body === 'object') {
    return req.body as Record<string, unknown>;
  }
  if (typeof req.body === 'string' && req.body.trim()) {
    return JSON.parse(req.body) as Record<string, unknown>;
  }
  const chunks: Buffer[] = [];
  for await (const chunk of req) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString('utf-8').trim();
  return raw ? (JSON.parse(raw) as Record<string, unknown>) : {};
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
  out = out.replace(/```[a-zA-Z0-9_-]*\n?([\s\S]*?)```/g, '$1');
  out = out.replace(/^[ \t]*#{1,6}[ \t]*(.+)$/gm, (_match, title: string) => {
    const cleanTitle = title.replace(/[*_`#]+/g, '').trim();
    if (task === 'translate' || task === 'audio_transcribe') return cleanTitle;
    return /^\p{Extended_Pictographic}/u.test(cleanTitle) ? cleanTitle : `📌 ${cleanTitle}`;
  });
  out = out.replace(/^[ \t]*[*+\-][ \t]+/gm, '• ');
  out = out.replace(/^[ \t]*([-*_]){3,}[ \t]*$/gm, '');
  out = out.replace(/[*_`~]/g, '');
  out = out.replace(/(^|\s)#+/g, '$1');
  out = out.replace(/\n{3,}/g, '\n\n').trim();
  return out;
}

async function callOpenRouter(body: Record<string, unknown>, timeoutMs = 45_000) {
  const apiKey = (process.env.OPENROUTER_API_KEY || '').trim();
  if (!apiKey) {
    const err = new Error(
      'OpenRouter API key is not configured on the server. Add OPENROUTER_API_KEY in Vercel Environment Variables and redeploy.'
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

export default async function handler(req: VercelReq, res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method !== 'POST') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  try {
    const body = await readBody(req);
    const {
      task = 'text',
      systemPrompt = '',
      prompt = '',
      images = [],
      audio,
      voice = 'alloy',
      temperature = 0.2,
      maxTokens = 1600,
    } = body as {
      task?: string;
      systemPrompt?: string;
      prompt?: string;
      images?: string[];
      audio?: { data?: string; format?: string; mimeType?: string };
      voice?: string;
      temperature?: number;
      maxTokens?: number;
    };

    if (!['text', 'vision', 'audio_transcribe', 'translate', 'tts'].includes(String(task))) {
      sendJson(res, 400, { error: 'Unsupported AI task requested.', code: 'INVALID_TASK' });
      return;
    }

    const taskType = task as TaskType;
    const spec = MODEL_REGISTRY[taskType];

    if (typeof prompt !== 'string' || (!prompt.trim() && (!Array.isArray(images) || images.length === 0) && !audio)) {
      sendJson(res, 400, { error: 'Please provide text, an image, or an audio clip.', code: 'EMPTY_INPUT' });
      return;
    }

    if (prompt.length > MAX_TEXT_CHARS) {
      sendJson(res, 400, {
        error: `Text input exceeds the ${MAX_TEXT_CHARS.toLocaleString()} character limit.`,
        code: 'INPUT_TOO_LARGE',
      });
      return;
    }

    const clampedTemp = typeof temperature === 'number' ? Math.max(0, Math.min(1, temperature)) : 0.2;
    const clampedMaxTokens = typeof maxTokens === 'number' ? Math.max(64, Math.min(4096, Math.floor(maxTokens))) : 1600;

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
          message?: { audio?: { data?: string } };
        }>;
        const audioData = choices?.[0]?.message?.audio?.data;
        if (!audioData) {
          sendJson(res, 200, {
            supported: false,
            text: '',
            error: 'Audio export is not available from the active OpenRouter model. Use Read Aloud for instant playback.',
          });
          return;
        }
        sendJson(res, 200, {
          supported: true,
          audioBase64: audioData,
          mimeType: 'audio/wav',
          model: spec.primary,
        });
        return;
      } catch (ttsErr) {
        const errStatus = (ttsErr as { status?: number }).status || 502;
        if (errStatus === 503) {
          sendJson(res, 503, { error: (ttsErr as Error).message, code: 'KEY_MISSING' });
          return;
        }
        sendJson(res, 200, {
          supported: false,
          error: (ttsErr as Error).message || 'Audio file export is unavailable on this model. Browser Read Aloud remains available.',
        });
        return;
      }
    }

    const contentParts: Array<Record<string, unknown>> = [];
    if (prompt.trim()) {
      contentParts.push({ type: 'text', text: prompt.trim() });
    }

    if (taskType === 'vision') {
      if (!Array.isArray(images) || images.length === 0) {
        sendJson(res, 400, { error: 'Please upload or capture an image first.', code: 'MISSING_IMAGE' });
        return;
      }
      if (images.length > 4) {
        sendJson(res, 400, { error: 'You can analyze up to 4 images per request.', code: 'TOO_MANY_IMAGES' });
        return;
      }
      for (const img of images) {
        if (typeof img !== 'string' || !img.startsWith('data:image/')) {
          sendJson(res, 400, { error: 'Invalid image format. Use PNG, JPEG, WebP, or GIF.', code: 'INVALID_IMAGE' });
          return;
        }
        const mimeMatch = img.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
        if (!mimeMatch || !ALLOWED_IMAGE_MIME.has(mimeMatch[1].toLowerCase())) {
          sendJson(res, 400, { error: 'Unsupported image MIME type.', code: 'INVALID_IMAGE_MIME' });
          return;
        }
        if (estimateBase64Bytes(mimeMatch[2]) > MAX_IMAGE_BYTES) {
          sendJson(res, 400, { error: 'Each image must be smaller than 12 MB.', code: 'IMAGE_TOO_LARGE' });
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
        sendJson(res, 400, { error: 'Please provide an audio file or recording.', code: 'MISSING_AUDIO' });
        return;
      }
      const rawBase64 = audio.data.replace(/^data:[^;]+;base64,/, '');
      if (estimateBase64Bytes(rawBase64) > MAX_AUDIO_BYTES) {
        sendJson(res, 400, { error: 'Audio file must be smaller than 15 MB.', code: 'AUDIO_TOO_LARGE' });
        return;
      }
      const format = mapAudioFormat(String(audio.format || audio.mimeType || 'wav'));
      if (!ALLOWED_AUDIO_FORMATS.has(format)) {
        sendJson(res, 400, { error: 'Unsupported audio format.', code: 'INVALID_AUDIO_FORMAT' });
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
      sendJson(res, 502, { error: 'The AI model returned an empty response. Please try again.', code: 'EMPTY_RESPONSE' });
      return;
    }

    sendJson(res, 200, {
      text: output,
      model: usedModel,
      task: taskType,
    });
  } catch (error) {
    const status = (error as { status?: number }).status || 500;
    const code = (error as { code?: string }).code || 'INTERNAL_ERROR';
    const message = error instanceof Error ? error.message : 'Unable to complete AI request.';
    sendJson(res, status, { error: message, code });
  }
}
