import React, { useMemo, useRef, useState } from 'react';
import {
  Upload,
  Volume2,
  Square,
  Sparkles,
  FileText,
  Focus,
  ChevronLeft,
  ChevronRight,
  Pause,
  Play,
} from 'lucide-react';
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
import { extractTextFromDocument } from '../lib/files';
import {
  pauseSpeaking,
  resumeSpeaking,
  speakText,
  splitIntoSentences,
  stopSpeaking,
} from '../lib/speech';
import { runAITask } from '../lib/ai';
import { addHistoryEntry, saveLocalFile } from '../lib/storage';

export const ReadModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, updatePrefs, serverStatus } = useAccessibility();
  const fileRef = useRef<HTMLInputElement>(null);
  const readingActiveRef = useRef(false);

  const [docTitle, setDocTitle] = useState('');
  const [rawText, setRawText] = useState('');
  const [pageCount, setPageCount] = useState<number | null>(null);
  const [focusMode, setFocusMode] = useState(false);
  const [activeSentence, setActiveSentence] = useState<number>(-1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [fontScaleLocal, setFontScaleLocal] = useState(1.05);
  const [loadingDoc, setLoadingDoc] = useState(false);
  const [loadingAI, setLoadingAI] = useState<'simplify' | 'summary' | null>(null);
  const [aiResult, setAiResult] = useState('');
  const [error, setError] = useState('');

  const sentences = useMemo(() => splitIntoSentences(rawText), [rawText]);

  const handleFile = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setLoadingDoc(true);
    handleStop();
    try {
      const doc = await extractTextFromDocument(file);
      setDocTitle(doc.title);
      setRawText(doc.text);
      setPageCount(doc.pageCount);
      setAiResult('');
      await saveLocalFile({
        moduleId: 'read',
        name: file.name,
        mimeType: file.type || 'text/plain',
        size: file.size,
        textPreview: doc.text.slice(0, 600),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to read this document.');
    } finally {
      setLoadingDoc(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const readFromIndex = (startIndex: number) => {
    if (startIndex < 0 || startIndex >= sentences.length) {
      readingActiveRef.current = false;
      setIsSpeaking(false);
      setIsPaused(false);
      setActiveSentence(-1);
      return;
    }
    readingActiveRef.current = true;
    setActiveSentence(startIndex);
    setIsSpeaking(true);
    setIsPaused(false);
    speakText({
      text: sentences[startIndex],
      lang: prefs.preferredLanguage,
      rate: prefs.speechRate,
      onEnd: () => {
        if (readingActiveRef.current) {
          readFromIndex(startIndex + 1);
        }
      },
      onError: (msg) => {
        setError(msg);
        readingActiveRef.current = false;
        setIsSpeaking(false);
      },
    });
  };

  const handleStop = () => {
    readingActiveRef.current = false;
    stopSpeaking();
    setIsSpeaking(false);
    setIsPaused(false);
    setActiveSentence(-1);
  };

  const handlePauseToggle = () => {
    if (!isSpeaking) return;
    if (isPaused) {
      resumeSpeaking();
      setIsPaused(false);
    } else {
      pauseSpeaking();
      setIsPaused(true);
    }
  };

  const runAIHelper = async (mode: 'simplify' | 'summary') => {
    if (!rawText.trim()) {
      setError('Upload a document or paste text first.');
      return;
    }
    setLoadingAI(mode);
    setError('');
    try {
      const snippet = rawText.slice(0, 18000);
      const res = await runAITask({
        task: 'text',
        systemPrompt:
          'You are SONNIXX Read, an accessible reading assistant. Preserve key facts accurately and use clear, easy-to-scan formatting.',
        prompt:
          mode === 'simplify'
            ? `Rewrite the following text in simpler, shorter sentences for easier reading without losing important meaning:\n\n${snippet}`
            : `Provide a clear summary of the following document with a 2-sentence overview followed by concise bullet points:\n\n${snippet}`,
      });
      setAiResult(res.text);
      addHistoryEntry({
        moduleId: 'read',
        title: `${mode === 'simplify' ? 'Simplified' : 'Summary'}: ${docTitle || 'Document'}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process text.');
    } finally {
      setLoadingAI(null);
    }
  };

  const fontFamilyClass =
    prefs.readingFont === 'serif'
      ? 'font-serif'
      : prefs.readingFont === 'mono'
        ? 'font-mono'
        : 'font-sans';

  return (
    <ModuleShell
      title="Read"
      subtitle="Upload PDF, Word (.docx), or text documents for focus reading, sentence-by-sentence highlighting with Read Aloud, custom fonts, simplification, and summaries."
      categoryLabel="Visual Accessibility"
      category="visual"
      onBack={() => {
        handleStop();
        onNavigate('home');
      }}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2.5">
              <input
                ref={fileRef}
                type="file"
                accept=".pdf,.docx,.txt,.md,.csv,.json,.html,.htm,application/pdf"
                className="sr-only"
                onChange={(e) => handleFile(e.target.files?.[0])}
              />
              <PrimaryButton onClick={() => fileRef.current?.click()} loading={loadingDoc}>
                <Upload className="w-4 h-4" />
                Upload PDF / DOC / TXT
              </PrimaryButton>
              <SecondaryButton onClick={() => setFocusMode((v) => !v)}>
                <Focus className="w-4 h-4" />
                {focusMode ? 'Exit focus mode' : 'Focus reading'}
              </SecondaryButton>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton onClick={() => runAIHelper('simplify')} disabled={!rawText.trim() || loadingAI !== null}>
                <Sparkles className="w-4 h-4" />
                {loadingAI === 'simplify' ? 'Simplifying...' : 'Simplify'}
              </SecondaryButton>
              <SecondaryButton onClick={() => runAIHelper('summary')} disabled={!rawText.trim() || loadingAI !== null}>
                <FileText className="w-4 h-4" />
                {loadingAI === 'summary' ? 'Summarizing...' : 'Summarize'}
              </SecondaryButton>
            </div>
          </div>

          {/* Reading controls */}
          <div className="flex flex-wrap items-center justify-between gap-4 pt-3 border-t" style={{ borderColor: 'var(--snx-divider)' }}>
            <div className="flex flex-wrap items-center gap-2">
              {!isSpeaking ? (
                <SecondaryButton onClick={() => readFromIndex(activeSentence >= 0 ? activeSentence : 0)} disabled={sentences.length === 0}>
                  <Volume2 className="w-4 h-4" />
                  Read aloud
                </SecondaryButton>
              ) : (
                <>
                  <SecondaryButton onClick={handlePauseToggle}>
                    {isPaused ? <Play className="w-4 h-4" /> : <Pause className="w-4 h-4" />}
                    {isPaused ? 'Resume' : 'Pause'}
                  </SecondaryButton>
                  <SecondaryButton onClick={handleStop}>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </SecondaryButton>
                </>
              )}
              <SecondaryButton
                onClick={() => setActiveSentence((i) => Math.max(0, i - 1))}
                disabled={sentences.length === 0}
                aria-label="Previous sentence"
              >
                <ChevronLeft className="w-4 h-4" />
              </SecondaryButton>
              <SecondaryButton
                onClick={() => setActiveSentence((i) => Math.min(sentences.length - 1, i + 1))}
                disabled={sentences.length === 0}
                aria-label="Next sentence"
              >
                <ChevronRight className="w-4 h-4" />
              </SecondaryButton>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-medium">
              <label className="flex items-center gap-2">
                Font
                <select
                  value={prefs.readingFont}
                  onChange={(e) => updatePrefs({ readingFont: e.target.value as 'sans' | 'serif' | 'mono' })}
                  className="rounded border px-2 py-1 text-xs"
                  style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
                >
                  <option value="sans">Sans</option>
                  <option value="serif">Serif</option>
                  <option value="mono">Mono</option>
                </select>
              </label>
              <label className="flex items-center gap-2">
                Text size
                <input
                  type="range"
                  min={0.9}
                  max={1.8}
                  step={0.05}
                  value={fontScaleLocal}
                  onChange={(e) => setFontScaleLocal(Number(e.target.value))}
                  className="w-20 accent-[#ef6437]"
                />
              </label>
              <label className="flex items-center gap-2">
                Speed ({prefs.speechRate.toFixed(1)}x)
                <input
                  type="range"
                  min={0.6}
                  max={1.8}
                  step={0.1}
                  value={prefs.speechRate}
                  onChange={(e) => updatePrefs({ speechRate: Number(e.target.value) })}
                  className="w-20 accent-[#ef6437]"
                />
              </label>
            </div>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          {docTitle && (
            <p className="text-xs font-medium" style={{ color: 'var(--snx-text-muted)' }}>
              Loaded: <strong style={{ color: 'var(--snx-text)' }}>{docTitle}</strong>
              {pageCount ? ` · ${pageCount} page${pageCount > 1 ? 's' : ''}` : ''} · {sentences.length} sentences
            </p>
          )}

          {/* Editable paste area if empty or toggleable */}
          {sentences.length === 0 ? (
            <textarea
              value={rawText}
              onChange={(e) => {
                setRawText(e.target.value);
                if (!docTitle) setDocTitle('Pasted text');
              }}
              rows={8}
              placeholder="Paste any text here, or click “Upload PDF / DOC / TXT” above to extract and read a document..."
              className={`w-full rounded-xl border p-4 text-sm leading-relaxed ${fontFamilyClass}`}
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            />
          ) : (
            <div className="space-y-3">
              <div
                className={`rounded-xl border p-5 sm:p-7 max-h-[460px] overflow-y-auto leading-relaxed ${fontFamilyClass} ${
                  focusMode ? 'max-w-2xl mx-auto shadow-md' : ''
                }`}
                style={{
                  backgroundColor: 'var(--snx-bg)',
                  borderColor: 'var(--snx-border)',
                  fontSize: `${fontScaleLocal}rem`,
                  lineHeight: focusMode ? 1.85 : 1.65,
                }}
              >
                {sentences.map((s, idx) => {
                  const isCurrent = idx === activeSentence;
                  return (
                    <span
                      key={idx}
                      onClick={() => readFromIndex(idx)}
                      title="Click to read from this sentence"
                      className={`inline cursor-pointer rounded px-0.5 transition-all ${
                        focusMode && activeSentence >= 0 && !isCurrent ? 'opacity-30' : 'opacity-100'
                      }`}
                      style={
                        isCurrent
                          ? {
                              backgroundColor: 'rgba(239, 100, 55, 0.24)',
                              boxShadow: 'inset 0 -2px 0 #ef6437',
                            }
                          : undefined
                      }
                    >
                      {s}{' '}
                    </span>
                  );
                })}
              </div>
              <div className="flex justify-end">
                <SecondaryButton
                  onClick={() => {
                    handleStop();
                    setRawText('');
                    setDocTitle('');
                    setPageCount(null);
                    setAiResult('');
                    setError('');
                  }}
                >
                  Clear document
                </SecondaryButton>
              </div>
            </div>
          )}
        </Panel>

        {aiResult && (
          <Panel className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="snx-heading-font text-lg font-bold">AI Reading Companion</h2>
              <OutputActions text={aiResult} filename="sonnixx-read-output.txt" />
            </div>
            <div
              className="rounded-lg border p-4 text-sm whitespace-pre-wrap leading-relaxed"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              {aiResult}
            </div>
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
