import React, { useState } from 'react';
import { Globe, ExternalLink, Sparkles, FileText, Languages, Link2, Heading } from 'lucide-react';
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
import { fetchWebpage, runAITask, type WebFetchResult } from '../lib/ai';
import { speakText, stopSpeaking } from '../lib/speech';

export const WebModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();

  const [url, setUrl] = useState('');
  const [page, setPage] = useState<WebFetchResult | null>(null);
  const [activeTab, setActiveTab] = useState<'text' | 'headings' | 'links' | 'images'>('text');
  const [targetLang, setTargetLang] = useState('es-ES');
  const [aiText, setAiText] = useState('');
  const [loadingPage, setLoadingPage] = useState(false);
  const [loadingAI, setLoadingAI] = useState<string | null>(null);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');

  const handleLoad = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;
    setLoadingPage(true);
    setError('');
    setAiText('');
    try {
      const data = await fetchWebpage(url.trim(), false);
      setPage(data);
      setActiveTab('text');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to fetch webpage.');
    } finally {
      setLoadingPage(false);
    }
  };

  const runPageAI = async (mode: 'summary' | 'simplify' | 'translate') => {
    if (!page?.text) return;
    setLoadingAI(mode);
    setError('');
    try {
      const langLabel = LANGUAGES.find((l) => l.code === targetLang)?.label || targetLang;
      const prompt =
        mode === 'summary'
          ? `Summarize this webpage clearly with a brief overview and key bullet points:\n\nTitle: ${page.title}\n\n${page.text.slice(0, 15000)}`
          : mode === 'simplify'
            ? `Rewrite the main content of this webpage in plain, accessible language with short paragraphs:\n\n${page.text.slice(0, 15000)}`
            : `Translate the main readable text of this webpage into ${langLabel}, preserving headings and paragraphs:\n\n${page.text.slice(0, 12000)}`;
      const res = await runAITask({
        task: mode === 'translate' ? 'translate' : 'text',
        systemPrompt: 'You are SONNIXX Web, an accessible webpage reader.',
        prompt,
      });
      setAiText(res.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'AI processing failed.');
    } finally {
      setLoadingAI(null);
    }
  };

  return (
    <ModuleShell
      title="Web"
      subtitle="Safely extract any public webpage into a clean reader view with heading and link navigation, summaries, simplification, translation, image alt overview, and read aloud."
      categoryLabel="Visual Accessibility"
      category="visual"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-4">
          <form onSubmit={handleLoad} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="url"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="https://en.wikipedia.org/wiki/Accessibility"
              aria-label="Webpage URL"
              className="flex-1 rounded-lg border px-4 py-2.5 text-sm"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
            <PrimaryButton type="submit" loading={loadingPage}>
              <Globe className="w-4 h-4" />
              Load webpage
            </PrimaryButton>
            {(url || page || aiText) && (
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setUrl('');
                  setPage(null);
                  setAiText('');
                  setError('');
                }}
              >
                Clear
              </SecondaryButton>
            )}
          </form>
          <p className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
            Only public http/https webpages are allowed. Private network and local addresses are blocked automatically for safety.
          </p>
          <ErrorBanner message={error} onDismiss={() => setError('')} />
        </Panel>

        {page && (
          <Panel className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3 pb-4 border-b" style={{ borderColor: 'var(--snx-divider)' }}>
              <div>
                <h2 className="snx-heading-font text-xl font-bold">{page.title}</h2>
                <a
                  href={page.url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs inline-flex items-center gap-1 underline mt-1"
                  style={{ color: 'var(--snx-text-muted)' }}
                >
                  {page.url}
                  <ExternalLink className="w-3 h-3" />
                </a>
              </div>
              <OutputActions
                text={aiText || page.text}
                filename="sonnixx-web-reader.txt"
                onSpeak={() =>
                  speakText({
                    text: (aiText || page.text).slice(0, 6000),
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

            {/* AI actions */}
            <div className="flex flex-wrap items-center gap-2">
              <SecondaryButton onClick={() => runPageAI('summary')} disabled={loadingAI !== null}>
                <FileText className="w-4 h-4" />
                {loadingAI === 'summary' ? 'Summarizing...' : 'Summarize'}
              </SecondaryButton>
              <SecondaryButton onClick={() => runPageAI('simplify')} disabled={loadingAI !== null}>
                <Sparkles className="w-4 h-4" />
                {loadingAI === 'simplify' ? 'Simplifying...' : 'Simplify'}
              </SecondaryButton>
              <div className="flex items-center gap-1.5">
                <select
                  value={targetLang}
                  onChange={(e) => setTargetLang(e.target.value)}
                  aria-label="Translation language"
                  className="rounded-lg border px-2.5 py-2 text-xs"
                  style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
                >
                  {LANGUAGES.map((l) => (
                    <option key={l.code} value={l.code}>
                      {l.label}
                    </option>
                  ))}
                </select>
                <SecondaryButton onClick={() => runPageAI('translate')} disabled={loadingAI !== null}>
                  <Languages className="w-4 h-4" />
                  {loadingAI === 'translate' ? 'Translating...' : 'Translate'}
                </SecondaryButton>
              </div>
            </div>

            {aiText && (
              <div className="rounded-xl border p-4 space-y-2" style={{ backgroundColor: 'rgba(239, 100, 55, 0.08)', borderColor: 'var(--snx-accent)' }}>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider">AI output</span>
                  <button type="button" onClick={() => setAiText('')} className="text-xs underline cursor-pointer">Dismiss</button>
                </div>
                <div className="text-sm whitespace-pre-wrap leading-relaxed">{aiText}</div>
              </div>
            )}

            {/* Navigation tabs */}
            <div className="flex flex-wrap gap-2 border-b pb-3" style={{ borderColor: 'var(--snx-divider)' }}>
              {(
                [
                  ['text', 'Readable text'],
                  ['headings', `Headings (${page.headings.length})`],
                  ['links', `Links (${page.links.length})`],
                  ['images', `Images (${page.images.length})`],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setActiveTab(id)}
                  className="px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer"
                  style={{
                    backgroundColor: activeTab === id ? 'var(--snx-accent)' : 'var(--snx-bg)',
                    borderColor: activeTab === id ? 'var(--snx-accent)' : 'var(--snx-border)',
                    color: activeTab === id ? '#fff' : 'var(--snx-text)',
                  }}
                >
                  {label}
                </button>
              ))}
            </div>

            <div className="max-h-[460px] overflow-y-auto rounded-xl border p-4" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              {activeTab === 'text' && (
                <div className="text-sm whitespace-pre-wrap leading-relaxed">{page.text || 'No readable text extracted.'}</div>
              )}
              {activeTab === 'headings' && (
                <ul className="space-y-2 text-sm">
                  {page.headings.length === 0 ? (
                    <li style={{ color: 'var(--snx-text-muted)' }}>No headings found.</li>
                  ) : (
                    page.headings.map((h, i) => (
                      <li key={i} className="flex items-center gap-2" style={{ paddingLeft: `${(h.level - 1) * 16}px` }}>
                        <Heading className="w-3.5 h-3.5 opacity-60 shrink-0" />
                        <span className="text-[11px] font-bold uppercase opacity-60">H{h.level}</span>
                        <span>{h.text}</span>
                      </li>
                    ))
                  )}
                </ul>
              )}
              {activeTab === 'links' && (
                <ul className="space-y-2 text-sm">
                  {page.links.length === 0 ? (
                    <li style={{ color: 'var(--snx-text-muted)' }}>No links extracted.</li>
                  ) : (
                    page.links.map((l, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <Link2 className="w-4 h-4 shrink-0 mt-0.5 opacity-60" />
                        <a href={l.href} target="_blank" rel="noopener noreferrer" className="underline break-all">
                          {l.text}
                        </a>
                      </li>
                    ))
                  )}
                </ul>
              )}
              {activeTab === 'images' && (
                <ul className="space-y-2.5 text-sm">
                  {page.images.length === 0 ? (
                    <li style={{ color: 'var(--snx-text-muted)' }}>No images found on this page.</li>
                  ) : (
                    page.images.map((img, i) => (
                      <li key={i} className="rounded border p-2.5 text-xs space-y-1" style={{ borderColor: 'var(--snx-border)' }}>
                        <div>
                          <strong>Alt text:</strong>{' '}
                          {img.hasAlt ? img.alt : <span className="text-red-600 font-semibold">Missing alt description</span>}
                        </div>
                        {img.src && (
                          <div className="truncate opacity-75">{img.src}</div>
                        )}
                      </li>
                    ))
                  )}
                </ul>
              )}
            </div>
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
