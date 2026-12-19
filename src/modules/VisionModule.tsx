import React, { useRef, useState } from 'react';
import { Upload, Trash2, Send, Image as ImageIcon } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  OutputActions,
  type NavigateFn,
} from '../components/ModuleUI';
import { useAccessibility } from '../context/AccessibilityContext';
import { runAITask } from '../lib/ai';
import { fileToResizedImageDataUrl, formatBytes } from '../lib/files';
import { speakText, stopSpeaking } from '../lib/speech';
import { addHistoryEntry, saveLocalFile } from '../lib/storage';

type VisionMode =
  | 'describe'
  | 'ocr'
  | 'understand'
  | 'document'
  | 'objects'
  | 'summarize'
  | 'screenshot';

const VISION_MODES: Array<{ id: VisionMode; label: string; prompt: string }> = [
  {
    id: 'describe',
    label: 'Describe',
    prompt:
      'Provide a clear, vivid, objective accessibility description of this image for a user with low vision. Start with a 1-sentence summary, then describe key visual details, layout, and colors.',
  },
  {
    id: 'ocr',
    label: 'Extract text (OCR)',
    prompt:
      'Extract ALL readable text from this image accurately, preserving line breaks, headings, and lists. If no readable text appears, state that clearly.',
  },
  {
    id: 'understand',
    label: 'Explain contents',
    prompt:
      'Explain what this image shows, the context, any relationships between elements, charts or diagrams, and the main takeaway in plain language.',
  },
  {
    id: 'document',
    label: 'Recognize document',
    prompt:
      'Identify the document type (receipt, letter, form, menu, slide, sign, etc.), extract all key fields and text cleanly, and summarize required actions or important numbers.',
  },
  {
    id: 'objects',
    label: 'Identify objects',
    prompt:
      'List the visible objects, labels, icons, and notable elements in this image with brief spatial placement (e.g., top-left, center, foreground).',
  },
  {
    id: 'summarize',
    label: 'Summarize',
    prompt:
      'Give a concise 2-4 bullet summary of the essential information shown in this image.',
  },
  {
    id: 'screenshot',
    label: 'Explain screenshot',
    prompt:
      'Explain this screenshot step-by-step: what application or webpage it appears to be, visible sections, controls, error messages, and readable text.',
  },
];

export const VisionModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const fileRef = useRef<HTMLInputElement>(null);
  const abortRef = useRef<AbortController | null>(null);

  const [imageUrl, setImageUrl] = useState<string>('');
  const [imageMeta, setImageMeta] = useState<{ name: string; size: number } | null>(null);
  const [mode, setMode] = useState<VisionMode>('describe');
  const [question, setQuestion] = useState('');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [isSpeaking, setIsSpeaking] = useState(false);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setResult('');
    try {
      const dataUrl = await fileToResizedImageDataUrl(file);
      setImageUrl(dataUrl);
      setImageMeta({ name: file.name, size: file.size });
      await saveLocalFile({
        moduleId: 'vision',
        name: file.name,
        mimeType: file.type,
        size: file.size,
        dataUrl,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load image.');
    }
  };

  const runAnalysis = async (customQuestion?: string) => {
    if (!imageUrl) {
      setError('Please upload an image first.');
      return;
    }
    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setLoading(true);
    setError('');
    try {
      const selected = VISION_MODES.find((m) => m.id === mode)!;
      const prompt = customQuestion?.trim()
        ? `Answer this question accurately based strictly on the uploaded image: ${customQuestion.trim()}`
        : selected.prompt;

      const res = await runAITask({
        task: 'vision',
        systemPrompt:
          'You are SONNIXX Vision, an accessibility image understanding assistant. Be accurate, clear, structured, and never fabricate details that are not visible.',
        prompt,
        images: [imageUrl],
        signal: controller.signal,
      });
      setResult(res.text);
      addHistoryEntry({
        moduleId: 'vision',
        title: customQuestion?.trim() ? `Vision Q&A: ${customQuestion.slice(0, 32)}` : `Vision ${selected.label}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      if ((err as Error).name !== 'AbortError') {
        setError(err instanceof Error ? err.message : 'Image analysis failed.');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleReadAloud = () => {
    speakText({
      text: result,
      lang: prefs.preferredLanguage,
      rate: prefs.speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => setError(msg),
    });
  };

  const handleStop = () => {
    stopSpeaking();
    setIsSpeaking(false);
  };

  const handleClear = () => {
    abortRef.current?.abort();
    handleStop();
    setImageUrl('');
    setImageMeta(null);
    setResult('');
    setQuestion('');
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  return (
    <ModuleShell
      title="Vision"
      subtitle="Upload any image, document photo, or screenshot to generate descriptions, extract text (OCR), identify objects, summarize, ask visual questions, or read aloud."
      categoryLabel="Visual Accessibility"
      category="visual"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Input panel */}
        <Panel className="space-y-5">
          <div>
            <label className="block text-sm font-semibold mb-2">1. Upload image</label>
            <input
              ref={fileRef}
              type="file"
              accept="image/png,image/jpeg,image/webp,image/gif"
              className="sr-only"
              onChange={(e) => handleFile(e.target.files?.[0])}
            />
            {!imageUrl ? (
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                className="w-full rounded-xl border-2 border-dashed py-12 px-4 flex flex-col items-center justify-center gap-2 text-center cursor-pointer transition-colors hover:opacity-85"
                style={{ borderColor: 'var(--snx-border)', backgroundColor: 'var(--snx-bg)' }}
              >
                <Upload className="w-8 h-8" style={{ color: 'var(--snx-accent)' }} />
                <span className="font-semibold text-sm">Click to select an image</span>
                <span className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                  PNG, JPEG, WebP, or GIF (max 10 MB)
                </span>
              </button>
            ) : (
              <div className="space-y-3">
                <div className="rounded-xl border overflow-hidden bg-black/5" style={{ borderColor: 'var(--snx-border)' }}>
                  <img
                    src={imageUrl}
                    alt={imageMeta?.name || 'Uploaded image preview'}
                    className="w-full max-h-72 object-contain mx-auto"
                  />
                </div>
                <div className="flex items-center justify-between text-xs gap-2" style={{ color: 'var(--snx-text-muted)' }}>
                  <span className="truncate">
                    {imageMeta?.name} ({imageMeta ? formatBytes(imageMeta.size) : ''})
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <SecondaryButton onClick={() => fileRef.current?.click()} className="py-1 px-2.5 text-xs">
                      Replace
                    </SecondaryButton>
                    <SecondaryButton onClick={handleClear} className="py-1 px-2.5 text-xs">
                      <Trash2 className="w-3.5 h-3.5" />
                      Clear
                    </SecondaryButton>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div>
            <p className="text-sm font-semibold mb-2">2. Choose analysis mode</p>
            <div className="flex flex-wrap gap-2">
              {VISION_MODES.map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => setMode(m.id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors"
                  style={{
                    backgroundColor: mode === m.id ? 'var(--snx-accent)' : 'var(--snx-bg)',
                    borderColor: mode === m.id ? 'var(--snx-accent)' : 'var(--snx-border)',
                    color: mode === m.id ? '#fff' : 'var(--snx-text)',
                  }}
                >
                  {m.label}
                </button>
              ))}
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={() => runAnalysis()} loading={loading} disabled={!imageUrl}>
              Analyze image
            </PrimaryButton>
            {loading && (
              <SecondaryButton onClick={() => abortRef.current?.abort()}>
                Cancel
              </SecondaryButton>
            )}
          </div>

          <div className="pt-4 border-t space-y-2" style={{ borderColor: 'var(--snx-divider)' }}>
            <label htmlFor="vision-vqa" className="block text-sm font-semibold">
              3. Ask a question about this image
            </label>
            <form
              className="flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (question.trim()) runAnalysis(question);
              }}
            >
              <input
                id="vision-vqa"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g., What is the total price on this receipt?"
                className="flex-1 min-w-0 rounded-lg border px-3 py-2 text-sm"
                style={{
                  backgroundColor: 'var(--snx-bg)',
                  borderColor: 'var(--snx-border)',
                  color: 'var(--snx-text)',
                }}
              />
              <SecondaryButton type="submit" disabled={!imageUrl || !question.trim() || loading}>
                <Send className="w-4 h-4" />
                Ask
              </SecondaryButton>
            </form>
          </div>
        </Panel>

        {/* Output panel */}
        <Panel className="flex flex-col gap-4">
          <div className="flex items-center justify-between gap-2">
            <h2 className="snx-heading-font text-lg font-bold">Result</h2>
            {result && (
              <OutputActions
                text={result}
                filename={`sonnixx-vision-${mode}.txt`}
                onSpeak={handleReadAloud}
                onStop={handleStop}
                isSpeaking={isSpeaking}
              />
            )}
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          {loading ? (
            <div className="flex-1 min-h-56 flex flex-col items-center justify-center text-sm gap-2" style={{ color: 'var(--snx-text-muted)' }}>
              <div className="w-8 h-8 rounded-full border-2 border-t-transparent animate-spin" style={{ borderColor: 'var(--snx-accent)', borderTopColor: 'transparent' }} />
              Processing image through OpenRouter vision...
            </div>
          ) : result ? (
            <div
              className="flex-1 rounded-lg border p-4 text-sm whitespace-pre-wrap leading-relaxed max-h-[520px] overflow-y-auto"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              {result}
            </div>
          ) : (
            <div className="flex-1 min-h-56 flex flex-col items-center justify-center text-center gap-2 p-6 rounded-lg border border-dashed" style={{ borderColor: 'var(--snx-border)', color: 'var(--snx-text-muted)' }}>
              <ImageIcon className="w-8 h-8 opacity-60" />
              <p className="text-sm">Upload an image and click &ldquo;Analyze image&rdquo; to see descriptions, OCR text, or answers here.</p>
            </div>
          )}
        </Panel>
      </div>
    </ModuleShell>
  );
};
