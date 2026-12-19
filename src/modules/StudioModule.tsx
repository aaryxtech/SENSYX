import React, { useMemo, useRef, useState } from 'react';
import { Upload, Sparkles, Volume2, Square, Trash2 } from 'lucide-react';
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
import { LANGUAGES } from '../types/sonnixx';
import {
  blobToBase64Audio,
  captureVideoFrameAsDataUrl,
  extractTextFromDocument,
  fileToResizedImageDataUrl,
  formatBytes,
} from '../lib/files';
import { runAITask } from '../lib/ai';
import { speakText, stopSpeaking } from '../lib/speech';
import { addHistoryEntry } from '../lib/storage';

type ContentKind = 'none' | 'image' | 'pdf' | 'doc' | 'text' | 'audio' | 'video';

interface TransformOption {
  id: string;
  label: string;
}

export const StudioModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const fileRef = useRef<HTMLInputElement>(null);

  const [kind, setKind] = useState<ContentKind>('none');
  const [fileName, setFileName] = useState('');
  const [fileSize, setFileSize] = useState(0);
  const [imageDataUrl, setImageDataUrl] = useState('');
  const [docText, setDocText] = useState('');
  const [audioPayload, setAudioPayload] = useState<{ data: string; format: string; mimeType: string } | null>(null);
  const [targetLang, setTargetLang] = useState('es-ES');
  const [result, setResult] = useState('');
  const [loading, setLoading] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  const targetLabel = LANGUAGES.find((l) => l.code === targetLang)?.label || targetLang;

  const transforms = useMemo<TransformOption[]>(() => {
    switch (kind) {
      case 'image':
        return [
          { id: 'img-describe', label: 'Image → Description' },
          { id: 'img-ocr', label: 'Image → Extracted Text' },
          { id: 'img-speech', label: 'Image → Speech' },
          { id: 'img-translate', label: 'Extracted Text → Translation' },
        ];
      case 'pdf':
      case 'doc':
      case 'text':
        return [
          { id: 'doc-summary', label: 'Document → Summary' },
          { id: 'doc-simplify', label: 'Document → Simplified Text' },
          { id: 'doc-speech', label: 'Document → Speech' },
          { id: 'doc-translate', label: 'Document → Translation' },
        ];
      case 'audio':
        return [
          { id: 'audio-transcript', label: 'Audio → Transcript' },
          { id: 'audio-translate', label: 'Speech → Translation' },
        ];
      case 'video':
        return [
          { id: 'video-frame-desc', label: 'Video Frame → Description' },
          { id: 'video-frame-ocr', label: 'Video Frame → Visible Text' },
        ];
      default:
        return [];
    }
  }, [kind]);

  const clearWorkspace = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setKind('none');
    setFileName('');
    setFileSize(0);
    setImageDataUrl('');
    setDocText('');
    setAudioPayload(null);
    setResult('');
    setError('');
    if (fileRef.current) fileRef.current.value = '';
  };

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    clearWorkspace();
    setFileName(file.name);
    setFileSize(file.size);
    const mime = file.type.toLowerCase();
    const ext = file.name.toLowerCase().split('.').pop() || '';
    try {
      if (mime.startsWith('image/')) {
        const dataUrl = await fileToResizedImageDataUrl(file);
        setImageDataUrl(dataUrl);
        setKind('image');
      } else if (mime === 'application/pdf' || ext === 'pdf') {
        const doc = await extractTextFromDocument(file);
        setDocText(doc.text);
        setKind('pdf');
      } else if (ext === 'docx' || mime.startsWith('text/') || ['txt', 'md', 'csv', 'json', 'html'].includes(ext)) {
        const doc = await extractTextFromDocument(file);
        setDocText(doc.text);
        setKind('doc');
      } else if (mime.startsWith('audio/') || ['mp3', 'wav', 'm4a', 'ogg', 'webm', 'flac'].includes(ext)) {
        const encoded = await blobToBase64Audio(file);
        setAudioPayload(encoded);
        setKind('audio');
      } else if (mime.startsWith('video/') || ['mp4', 'mov', 'webm'].includes(ext)) {
        const frame = await captureVideoFrameAsDataUrl(file);
        setImageDataUrl(frame);
        setKind('video');
      } else {
        throw new Error('Unsupported file type. Upload an image, PDF, DOCX, TXT, audio, or video file.');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load file.');
      setKind('none');
    }
  };

  const runTransform = async (id: string) => {
    setLoading(id);
    setError('');
    try {
      let textOut = '';
      if (id === 'img-describe' || id === 'video-frame-desc') {
        const res = await runAITask({
          task: 'vision',
          prompt: 'Provide a clear, detailed accessibility description of this image/frame.',
          images: [imageDataUrl],
        });
        textOut = res.text;
      } else if (id === 'img-ocr' || id === 'video-frame-ocr') {
        const res = await runAITask({
          task: 'vision',
          prompt: 'Extract all visible readable text accurately from this image/frame.',
          images: [imageDataUrl],
        });
        textOut = res.text;
      } else if (id === 'img-speech') {
        const res = await runAITask({
          task: 'vision',
          prompt: 'Write a concise, natural spoken description (2-4 sentences) of this image suitable for Read Aloud.',
          images: [imageDataUrl],
        });
        textOut = res.text;
        speakText({
          text: res.text,
          lang: prefs.preferredLanguage,
          rate: prefs.speechRate,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      } else if (id === 'img-translate') {
        const res = await runAITask({
          task: 'vision',
          prompt: `Extract any text from this image and translate it into ${targetLabel}.`,
          images: [imageDataUrl],
        });
        textOut = res.text;
      } else if (id === 'doc-summary') {
        const res = await runAITask({
          task: 'text',
          prompt: `Summarize this document clearly with a brief overview and key bullet points:\n\n${docText.slice(0, 18000)}`,
        });
        textOut = res.text;
      } else if (id === 'doc-simplify') {
        const res = await runAITask({
          task: 'text',
          prompt: `Simplify this document into plain, easy-to-read language:\n\n${docText.slice(0, 18000)}`,
        });
        textOut = res.text;
      } else if (id === 'doc-speech') {
        textOut = docText.slice(0, 6000);
        speakText({
          text: textOut,
          lang: prefs.preferredLanguage,
          rate: prefs.speechRate,
          onStart: () => setIsSpeaking(true),
          onEnd: () => setIsSpeaking(false),
        });
      } else if (id === 'doc-translate') {
        const res = await runAITask({
          task: 'translate',
          prompt: `Translate the following text into ${targetLabel}:\n\n${docText.slice(0, 14000)}`,
        });
        textOut = res.text;
      } else if (id === 'audio-transcript' && audioPayload) {
        const res = await runAITask({
          task: 'audio_transcribe',
          prompt: 'Transcribe this audio accurately with speaker labels if multiple speakers are present.',
          audio: audioPayload,
        });
        textOut = res.text;
      } else if (id === 'audio-translate' && audioPayload) {
        const res = await runAITask({
          task: 'audio_transcribe',
          prompt: `Transcribe this audio and then translate the transcript into ${targetLabel}.`,
          audio: audioPayload,
        });
        textOut = res.text;
      }

      setResult(textOut);
      addHistoryEntry({
        moduleId: 'studio',
        title: `Studio: ${id}`,
        preview: textOut.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Transformation failed.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <ModuleShell
      title="Universal Studio"
      subtitle="One unified workspace for images, screenshots, PDFs, text documents, audio recordings, and video frames. Only transformations genuinely supported for your uploaded content are displayed."
      categoryLabel="Visual & Hearing Accessibility"
      category="both"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-5">
          <input
            ref={fileRef}
            type="file"
            accept="image/*,.pdf,.docx,.txt,.md,.csv,.json,.html,audio/*,video/*"
            className="sr-only"
            onChange={(e) => handleFile(e.target.files?.[0])}
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <PrimaryButton onClick={() => fileRef.current?.click()}>
              <Upload className="w-4 h-4" />
              Upload any supported file
            </PrimaryButton>

            <div className="flex items-center gap-2 text-xs">
              <span>Target language</span>
              <select
                value={targetLang}
                onChange={(e) => setTargetLang(e.target.value)}
                className="rounded-lg border px-2.5 py-1.5 text-sm"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {kind === 'none' && (
            <div className="space-y-3">
              <textarea
                rows={4}
                value={docText}
                onChange={(e) => {
                  setDocText(e.target.value);
                  if (e.target.value.trim()) {
                    setKind('text');
                    setFileName('Pasted text');
                  }
                }}
                placeholder="Or paste raw text directly here to unlock text transformations..."
                className="w-full rounded-xl border p-4 text-sm"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              />
            </div>
          )}

          {kind !== 'none' && (
            <div className="rounded-xl border p-4 space-y-4" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="text-sm">
                  <strong>{fileName}</strong>{' '}
                  <span className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                    ({kind.toUpperCase()}{fileSize ? ` · ${formatBytes(fileSize)}` : ''})
                  </span>
                </div>
                <SecondaryButton onClick={clearWorkspace} className="py-1 px-2.5 text-xs">
                  <Trash2 className="w-3.5 h-3.5" />
                  Clear
                </SecondaryButton>
              </div>

              {imageDataUrl && (
                <img src={imageDataUrl} alt="Uploaded preview" className="max-h-56 rounded-lg border object-contain" />
              )}

              {kind === 'video' && (
                <p className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                  Note: For video files, Universal Studio captures a frame directly in your browser for visual description and visible text extraction. To transcribe a video&apos;s soundtrack, upload the extracted audio file (.mp3, .wav, .m4a).
                </p>
              )}

              <div className="flex flex-wrap gap-2">
                {transforms.map((t) => (
                  <PrimaryButton
                    key={t.id}
                    onClick={() => runTransform(t.id)}
                    loading={loading === t.id}
                    disabled={loading !== null && loading !== t.id}
                    className="text-xs py-2 px-3"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {t.label}
                  </PrimaryButton>
                ))}
              </div>
            </div>
          )}

          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </Panel>

        {result && (
          <Panel className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="snx-heading-font text-lg font-bold">Transformation output</h2>
              <OutputActions
                text={result}
                filename="sonnixx-studio-output.txt"
                onSpeak={() =>
                  speakText({
                    text: result,
                    lang: prefs.preferredLanguage,
                    rate: prefs.speechRate,
                    onStart: () => setIsSpeaking(true),
                    onEnd: () => setIsSpeaking(false),
                  })
                }
                onStop={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
                isSpeaking={isSpeaking}
              />
            </div>
            <div
              className="rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed max-h-[460px] overflow-y-auto"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
            >
              {result}
            </div>
            {isSpeaking && (
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                }}
              >
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop audio playback
              </SecondaryButton>
            )}
            {!isSpeaking && (
              <span className="sr-only">
                <Volume2 className="w-4 h-4" />
              </span>
            )}
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
