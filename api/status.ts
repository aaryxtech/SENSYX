import type { IncomingMessage, ServerResponse } from 'node:http';

interface VercelRes extends ServerResponse {
  status: (code: number) => VercelRes;
  json: (data: unknown) => VercelRes;
}

function sendJson(res: ServerResponse, status: number, payload: unknown) {
  if (typeof (res as VercelRes).status === 'function' && typeof (res as VercelRes).json === 'function') {
    (res as VercelRes).status(status).json(payload);
    return;
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(payload));
}

export default function handler(req: IncomingMessage, res: ServerResponse) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');

  if (req.method !== 'GET') {
    sendJson(res, 405, { error: 'Method not allowed.' });
    return;
  }

  const configured = Boolean((process.env.OPENROUTER_API_KEY || '').trim());
  sendJson(res, 200, {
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
      text: process.env.OPENROUTER_TEXT_MODEL || 'google/gemini-2.5-flash',
      vision: process.env.OPENROUTER_VISION_MODEL || 'google/gemini-2.5-flash',
      audio_transcribe: process.env.OPENROUTER_AUDIO_MODEL || 'google/gemini-2.5-flash',
      tts: process.env.OPENROUTER_TTS_MODEL || 'openai/gpt-audio-mini',
    },
  });
}
