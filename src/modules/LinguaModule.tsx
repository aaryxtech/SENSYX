import React, { useRef, useState } from 'react';
import { ArrowLeftRight, Mic, Upload, Square, BookOpen } from 'lucide-react';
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
import { runAITask } from '../lib/ai';
import { extractTextFromDocument, fileToResizedImageDataUrl } from '../lib/files';
import { createSpeechRecognition, isSpeechRecognitionSupported, speakText, stopSpeaking } from '../lib/speech';
import { addHistoryEntry } from '../lib/storage';

export const LinguaModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const docRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const [sourceLang, setSourceLang] = useState('auto');
  const [targetLang, setTargetLang] = useState('es-ES');
  const [inputText, setInputText] = useState('');
  const [outputText, setOutputText] = useState('');
  const [vocabHelp, setVocabHelp] = useState('');
  const [bilingual, setBilingual] = useState(false);
  const [simplified, setSimplified] = useState(false);
  const [listening, setListening] = useState(false);
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  const targetLabel = LANGUAGES.find((l) => l.code === targetLang)?.label || targetLang;
  const sourceLabel = sourceLang === 'auto' ? 'Auto-detect' : LANGUAGES.find((l) => l.code === sourceLang)?.label || sourceLang;

  const translateText = async (override?: string) => {
    const content = (override ?? inputText).trim();
    if (!content) {
      setError('Enter text, upload a document/image, or speak a phrase to translate.');
      return;
    }
    setLoading(true);
    setError('');
    setVocabHelp('');
    try {
      const instructions = [
        `Translate the following text from ${sourceLabel} into ${targetLabel}.`,
        simplified ? 'Use simplified, easy-to-read language suitable for accessibility.' : 'Preserve original tone, meaning, and formatting.',
        bilingual
          ? 'Present it as bilingual line-by-line pairs: Original line followed by Translation line.'
          : 'Return only the translated text.',
      ].join(' ');

      const res = await runAITask({
        task: 'translate',
        systemPrompt: 'You are SONNIXX Lingua, a multilingual accessibility translator. Be accurate, respectful, and preserve structure.',
        prompt: `${instructions}\n\n${content}`,
      });
      setOutputText(res.text);
      addHistoryEntry({
        moduleId: 'lingua',
        title: `Translation → ${targetLabel}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleVocab = async () => {
    const content = inputText.trim() || outputText.trim();
    if (!content) return;
    setLoading(true);
    setError('');
    try {
      const res = await runAITask({
        task: 'text',
        systemPrompt: 'Provide concise vocabulary explanations in plain English and the target language.',
        prompt: `List up to 6 key or difficult words/phrases from this text and explain each simply for a learner translating into ${targetLabel}:\n\n${content.slice(0, 4000)}`,
      });
      setVocabHelp(res.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Vocabulary assistance failed.');
    } finally {
      setLoading(false);
    }
  };

  const handleDocUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const doc = await extractTextFromDocument(file);
      const clipped = doc.text.slice(0, 16000);
      setInputText(clipped);
      await translateText(clipped);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not read document.');
    } finally {
      if (docRef.current) docRef.current.value = '';
    }
  };

  const handleImageUpload = async (file?: File | null) => {
    if (!file) return;
    setLoading(true);
    setError('');
    try {
      const dataUrl = await fileToResizedImageDataUrl(file);
      const res = await runAITask({
        task: 'vision',
        systemPrompt: 'Extract all visible text from the image and translate it accurately.',
        prompt: `First extract the readable text in this image, then translate it into ${targetLabel}. Label both sections clearly.`,
        images: [dataUrl],
      });
      setOutputText(res.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image translation failed.');
    } finally {
      setLoading(false);
      if (imgRef.current) imgRef.current.value = '';
    }
  };

  const captureSpeech = async () => {
    setError('');
    if (!isSpeechRecognitionSupported()) {
      setError('Speech input is not supported in this browser.');
      return;
    }
    try {
      const s = await navigator.mediaDevices.getUserMedia({ audio: true });
      s.getTracks().forEach((t) => t.stop());
    } catch {
      setError('Microphone permission denied.');
      return;
    }
    const rec = createSpeechRecognition();
    if (!rec) return;
    rec.continuous = false;
    rec.interimResults = false;
    rec.lang = sourceLang === 'auto' ? prefs.preferredLanguage : sourceLang;
    rec.onresult = (ev) => {
      const text = ev.results[0]?.[0]?.transcript || '';
      if (text) {
        setInputText(text);
        translateText(text);
      }
    };
    rec.onerror = () => setListening(false);
    rec.onend = () => setListening(false);
    setListening(true);
    rec.start();
  };

  const swapLangs = () => {
    if (sourceLang === 'auto') return;
    const prevSource = sourceLang;
    setSourceLang(targetLang);
    setTargetLang(prevSource);
    setInputText(outputText);
    setOutputText(inputText);
  };

  return (
    <ModuleShell
      title="Lingua"
      subtitle="Translate text, speech, documents (PDF/DOC/TXT), and image text with bilingual display, simplified phrasing, vocabulary notes, and multilingual read aloud."
      categoryLabel="Visual & Hearing Accessibility"
      category="both"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-5">
          {/* Language bar */}
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={sourceLang}
              onChange={(e) => setSourceLang(e.target.value)}
              aria-label="Source language"
              className="rounded-lg border px-3 py-2 text-sm flex-1 min-w-[150px]"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            >
              <option value="auto">Auto-detect source</option>
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>

            <SecondaryButton onClick={swapLangs} disabled={sourceLang === 'auto'} aria-label="Swap languages">
              <ArrowLeftRight className="w-4 h-4" />
            </SecondaryButton>

            <select
              value={targetLang}
              onChange={(e) => setTargetLang(e.target.value)}
              aria-label="Target language"
              className="rounded-lg border px-3 py-2 text-sm flex-1 min-w-[150px]"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-4 text-sm">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={bilingual}
                onChange={(e) => setBilingual(e.target.checked)}
                className="accent-[#ef6437]"
              />
              Bilingual side-by-side display
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={simplified}
                onChange={(e) => setSimplified(e.target.checked)}
                className="accent-[#ef6437]"
              />
              Simplified wording
            </label>
          </div>

          <div className="flex flex-wrap gap-2">
            <SecondaryButton onClick={captureSpeech} disabled={listening || loading}>
              {listening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
              {listening ? 'Listening...' : 'Speak & translate'}
            </SecondaryButton>

            <input ref={docRef} type="file" accept=".pdf,.docx,.txt,.md" className="sr-only" onChange={(e) => handleDocUpload(e.target.files?.[0])} />
            <SecondaryButton onClick={() => docRef.current?.click()} disabled={loading}>
              <Upload className="w-4 h-4" />
              Translate document
            </SecondaryButton>

            <input ref={imgRef} type="file" accept="image/*" className="sr-only" onChange={(e) => handleImageUpload(e.target.files?.[0])} />
            <SecondaryButton onClick={() => imgRef.current?.click()} disabled={loading}>
              <Upload className="w-4 h-4" />
              Translate image text
            </SecondaryButton>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="space-y-2">
              <label htmlFor="lingua-src" className="text-sm font-semibold block">Source text</label>
              <textarea
                id="lingua-src"
                rows={8}
                value={inputText}
                onChange={(e) => setInputText(e.target.value)}
                placeholder="Type or paste text to translate..."
                className="w-full rounded-xl border p-4 text-sm leading-relaxed"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              />
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-sm font-semibold">Translation ({targetLabel})</span>
                {outputText && (
                  <OutputActions
                    text={outputText}
                    filename="sonnixx-translation.txt"
                    onSpeak={() =>
                      speakText({
                        text: outputText,
                        lang: targetLang,
                        rate: prefs.speechRate,
                        onStart: () => setIsSpeaking(true),
                        onEnd: () => setIsSpeaking(false),
                        onError: (msg) => setError(msg),
                      })
                    }
                    onStop={() => {
                      stopSpeaking();
                      setIsSpeaking(false);
                    }}
                    isSpeaking={isSpeaking}
                  />
                )}
              </div>
              <div
                className="w-full min-h-[206px] max-h-96 overflow-y-auto rounded-xl border p-4 text-sm whitespace-pre-wrap leading-relaxed"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                {loading ? 'Translating via OpenRouter...' : outputText || <span style={{ color: 'var(--snx-text-muted)' }}>Translation will appear here.</span>}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={() => translateText()} loading={loading} disabled={!inputText.trim()}>
              Translate
            </PrimaryButton>
            <SecondaryButton onClick={handleVocab} disabled={(!inputText.trim() && !outputText.trim()) || loading}>
              <BookOpen className="w-4 h-4" />
              Vocabulary help
            </SecondaryButton>
            {(inputText || outputText || vocabHelp) && (
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setInputText('');
                  setOutputText('');
                  setVocabHelp('');
                  setError('');
                }}
              >
                Clear
              </SecondaryButton>
            )}
          </div>
        </Panel>

        {vocabHelp && (
          <Panel className="space-y-2">
            <h2 className="snx-heading-font text-lg font-bold">Vocabulary assistance</h2>
            <div className="rounded-lg border p-4 text-sm whitespace-pre-wrap leading-relaxed" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              {vocabHelp}
            </div>
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
