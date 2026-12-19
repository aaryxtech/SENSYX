import React, { useRef, useState } from 'react';
import { Upload, Sparkles, BookOpen, FileText, Focus, Image as ImageIcon } from 'lucide-react';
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
import { extractTextFromDocument, fileToResizedImageDataUrl } from '../lib/files';
import { runAITask } from '../lib/ai';
import { speakText, stopSpeaking } from '../lib/speech';
import { addHistoryEntry } from '../lib/storage';

type LearnTask = 'simplify' | 'summary' | 'notes' | 'vocab';

export const LearnModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const docRef = useRef<HTMLInputElement>(null);
  const imgRef = useRef<HTMLInputElement>(null);

  const [material, setMaterial] = useState('');
  const [imagePreview, setImagePreview] = useState('');
  const [result, setResult] = useState('');
  const [focusView, setFocusView] = useState(false);
  const [loading, setLoading] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  const handleDocUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    try {
      const doc = await extractTextFromDocument(file);
      setMaterial(doc.text.slice(0, 18000));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to extract document text.');
    } finally {
      if (docRef.current) docRef.current.value = '';
    }
  };

  const handleImageExplain = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setLoading('image');
    try {
      const dataUrl = await fileToResizedImageDataUrl(file);
      setImagePreview(dataUrl);
      const res = await runAITask({
        task: 'vision',
        systemPrompt: 'Explain diagrams, textbook figures, slides, or educational images clearly for students with visual or hearing accessibility needs.',
        prompt: 'Explain this learning image step-by-step: what concept it illustrates, visible labels, and key takeaways in simple bullet points.',
        images: [dataUrl],
      });
      setResult(res.text);
      addHistoryEntry({ moduleId: 'learn', title: `Learn diagram: ${file.name}`, preview: res.text.slice(0, 120) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Image explanation failed.');
    } finally {
      setLoading(null);
      if (imgRef.current) imgRef.current.value = '';
    }
  };

  const runStudyTool = async (task: LearnTask) => {
    if (!material.trim()) {
      setError('Upload a study document or paste lesson text first.');
      return;
    }
    setLoading(task);
    setError('');
    const prompts: Record<LearnTask, string> = {
      simplify: `Explain this lesson content in simple, beginner-friendly language using short sentences and clear headings:\n\n${material.slice(0, 16000)}`,
      summary: `Create a structured lesson summary with Key Idea, 5 concise takeaway bullets, and a 1-sentence recap:\n\n${material.slice(0, 16000)}`,
      notes: `Convert this material into clean, accessible study notes with numbered emoji headings and round bullet points (•), with no hashtags or asterisks:\n\n${material.slice(0, 16000)}`,
      vocab: `Identify up to 8 important terms in this lesson and give a clear plain-language definition and example sentence for each:\n\n${material.slice(0, 16000)}`,
    };
    try {
      const res = await runAITask({
        task: 'text',
        systemPrompt: 'You are SONNIXX Learn, an accessible study companion for visual and hearing accessibility.',
        prompt: prompts[task],
      });
      setResult(res.text);
      addHistoryEntry({ moduleId: 'learn', title: `Learn ${task}`, preview: res.text.slice(0, 120) });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Study tool failed.');
    } finally {
      setLoading(null);
    }
  };

  return (
    <ModuleShell
      title="Learn"
      subtitle="Upload lessons or diagrams to simplify difficult explanations, convert content into accessible notes, extract vocabulary, summarize, and read aloud."
      categoryLabel="Visual & Hearing Accessibility"
      category="both"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="flex flex-wrap gap-2">
            <input ref={docRef} type="file" accept=".pdf,.docx,.txt,.md" className="sr-only" onChange={(e) => handleDocUpload(e.target.files?.[0])} />
            <SecondaryButton onClick={() => docRef.current?.click()}>
              <Upload className="w-4 h-4" />
              Upload PDF / DOC / TXT
            </SecondaryButton>

            <input ref={imgRef} type="file" accept="image/*" className="sr-only" onChange={(e) => handleImageExplain(e.target.files?.[0])} />
            <SecondaryButton onClick={() => imgRef.current?.click()} disabled={loading !== null}>
              <ImageIcon className="w-4 h-4" />
              Explain diagram / image
            </SecondaryButton>

            <SecondaryButton onClick={() => setFocusView((v) => !v)}>
              <Focus className="w-4 h-4" />
              {focusView ? 'Standard layout' : 'Focus reading'}
            </SecondaryButton>
          </div>

          {imagePreview && (
            <div className="flex items-center gap-3 rounded-lg border p-2.5" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              <img src={imagePreview} alt="Uploaded study diagram" className="w-16 h-16 object-cover rounded border" />
              <div className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>Diagram loaded for explanation</div>
              <button
                type="button"
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setImagePreview('');
                  setResult('');
                  setError('');
                }}
                className="ml-auto text-xs underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          )}

          <textarea
            rows={7}
            value={material}
            onChange={(e) => setMaterial(e.target.value)}
            placeholder="Paste textbook paragraphs, lecture transcripts, or article text here..."
            className="w-full rounded-xl border p-4 text-sm leading-relaxed"
            style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
          />

          <div className="flex flex-wrap gap-2">
            <PrimaryButton onClick={() => runStudyTool('simplify')} loading={loading === 'simplify'} disabled={!material.trim() || loading !== null}>
              <Sparkles className="w-4 h-4" />
              Simplify lesson
            </PrimaryButton>
            <SecondaryButton onClick={() => runStudyTool('summary')} disabled={!material.trim() || loading !== null}>
              <FileText className="w-4 h-4" />
              {loading === 'summary' ? 'Summarizing...' : 'Summary'}
            </SecondaryButton>
            <SecondaryButton onClick={() => runStudyTool('notes')} disabled={!material.trim() || loading !== null}>
              <BookOpen className="w-4 h-4" />
              {loading === 'notes' ? 'Formatting...' : 'Accessible notes'}
            </SecondaryButton>
            <SecondaryButton onClick={() => runStudyTool('vocab')} disabled={!material.trim() || loading !== null}>
              {loading === 'vocab' ? 'Building...' : 'Vocabulary list'}
            </SecondaryButton>
            {(material || imagePreview || result) && (
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setMaterial('');
                  setImagePreview('');
                  setResult('');
                  setError('');
                }}
              >
                Clear
              </SecondaryButton>
            )}
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </Panel>

        {(result || loading === 'image') && (
          <Panel className={`space-y-4 ${focusView ? 'max-w-2xl mx-auto' : ''}`}>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="snx-heading-font text-lg font-bold">Accessible learning output</h2>
              {result && (
                <OutputActions
                  text={result}
                  filename="sonnixx-learn-notes.txt"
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
              )}
            </div>
            <div
              className={`rounded-xl border p-5 whitespace-pre-wrap leading-relaxed ${focusView ? 'text-lg leading-[1.85]' : 'text-sm'}`}
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
            >
              {loading === 'image' ? 'Analyzing diagram via OpenRouter...' : result}
            </div>
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
