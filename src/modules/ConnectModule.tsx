import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Volume2, Plus, Trash2, Maximize2, Minimize2, Languages, Send } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  type NavigateFn,
} from '../components/ModuleUI';
import { useAccessibility } from '../context/AccessibilityContext';
import { LANGUAGES, type QuickMessageCard } from '../types/sonnixx';
import {
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech';
import { runAITask } from '../lib/ai';
import { loadQuickCards, saveQuickCards } from '../lib/storage';

interface Turn {
  id: string;
  sender: 'A' | 'B';
  text: string;
  translation?: string;
  time: string;
}

export const ConnectModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const recRef = useRef<SpeechRecognitionLike | null>(null);

  const [turns, setTurns] = useState<Turn[]>([]);
  const [replyText, setReplyText] = useState('');
  const [listening, setListening] = useState(false);
  const [livePreview, setLivePreview] = useState('');
  const [largeDisplay, setLargeDisplay] = useState(false);
  const [translateTarget, setTranslateTarget] = useState('');
  const [translatingId, setTranslatingId] = useState<string | null>(null);
  const [cards, setCards] = useState<QuickMessageCard[]>(() => loadQuickCards());
  const [newLabel, setNewLabel] = useState('');
  const [newText, setNewText] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    saveQuickCards(cards);
  }, [cards]);

  useEffect(() => {
    return () => {
      try {
        recRef.current?.stop();
      } catch {
        // ignore
      }
      stopSpeaking();
    };
  }, []);

  const addTurn = (sender: 'A' | 'B', text: string) => {
    const clean = text.trim();
    if (!clean) return;
    setTurns((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender,
        text: clean,
        time: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      },
    ]);
  };

  const toggleListenPersonA = async () => {
    setError('');
    if (listening) {
      recRef.current?.stop();
      setListening(false);
      return;
    }
    if (!isSpeechRecognitionSupported()) {
      setError('Live speech capture is not supported in this browser. Person A can type or speak on a supported browser (Chrome/Edge/Safari).');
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
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = prefs.preferredLanguage;
    rec.onresult = (ev) => {
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        if (res.isFinal) addTurn('A', res[0]?.transcript || '');
        else interim += res[0]?.transcript || '';
      }
      setLivePreview(interim);
    };
    rec.onerror = (ev) => {
      if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setError(`Microphone error: ${ev.error}`);
      }
      setListening(false);
    };
    rec.onend = () => {
      setLivePreview('');
      setListening(false);
    };
    recRef.current = rec;
    rec.start();
    setListening(true);
  };

  const sendReply = (speakIt: boolean, overrideText?: string) => {
    const text = (overrideText ?? replyText).trim();
    if (!text) return;
    addTurn('B', text);
    if (!overrideText) setReplyText('');
    if (speakIt) {
      speakText({
        text,
        lang: prefs.preferredLanguage,
        rate: prefs.speechRate,
        onError: (msg) => setError(msg),
      });
    }
  };

  const translateTurn = async (turn: Turn) => {
    if (!translateTarget) {
      setError('Select a target translation language first.');
      return;
    }
    setTranslatingId(turn.id);
    setError('');
    try {
      const langLabel = LANGUAGES.find((l) => l.code === translateTarget)?.label || translateTarget;
      const res = await runAITask({
        task: 'translate',
        systemPrompt: 'Translate the message naturally and concisely. Return only the translated sentence.',
        prompt: `Translate to ${langLabel}:\n${turn.text}`,
      });
      setTurns((prev) => prev.map((t) => (t.id === turn.id ? { ...t, translation: res.text } : t)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Translation failed.');
    } finally {
      setTranslatingId(null);
    }
  };

  const addQuickCard = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLabel.trim() || !newText.trim()) return;
    setCards((prev) => [
      ...prev,
      { id: `qc-${Date.now()}`, label: newLabel.trim(), text: newText.trim() },
    ]);
    setNewLabel('');
    setNewText('');
  };

  return (
    <ModuleShell
      title="Connect"
      subtitle="Two-way face-to-face communication board: capture spoken words as live text for Person A, reply by typing or quick cards with optional speech playback for Person B."
      categoryLabel="Hearing Accessibility"
      category="hearing"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton onClick={toggleListenPersonA}>
                {listening ? <Square className="w-3.5 h-3.5 fill-current" /> : <Mic className="w-4 h-4" />}
                {listening ? 'Stop listening (Person A)' : 'Listen (Person A speaks)'}
              </PrimaryButton>
              <SecondaryButton onClick={() => setLargeDisplay((v) => !v)}>
                {largeDisplay ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                {largeDisplay ? 'Standard text' : 'Large display'}
              </SecondaryButton>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <Languages className="w-4 h-4" />
              <select
                value={translateTarget}
                onChange={(e) => setTranslateTarget(e.target.value)}
                aria-label="Conversation translation language"
                className="rounded-lg border px-2.5 py-1.5 text-sm"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                <option value="">Translate turns: Off</option>
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          {/* Conversation board */}
          <div
            aria-live="polite"
            className="rounded-xl border p-4 sm:p-5 min-h-[260px] max-h-[420px] overflow-y-auto space-y-3"
            style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
          >
            {turns.length === 0 && !livePreview ? (
              <p className="text-sm text-center py-12" style={{ color: 'var(--snx-text-muted)' }}>
                Start listening for Person A, type a reply below, or tap any quick message card.
              </p>
            ) : (
              <>
                {turns.map((turn) => (
                  <div
                    key={turn.id}
                    className={`rounded-xl border p-3.5 max-w-[90%] ${turn.sender === 'B' ? 'ml-auto' : 'mr-auto'}`}
                    style={{
                      backgroundColor: turn.sender === 'B' ? 'rgba(239, 100, 55, 0.12)' : 'var(--snx-surface)',
                      borderColor: turn.sender === 'B' ? 'var(--snx-accent)' : 'var(--snx-border)',
                    }}
                  >
                    <div className="flex items-center justify-between gap-3 mb-1">
                      <span className="text-xs font-semibold" style={{ color: 'var(--snx-text-muted)' }}>
                        {turn.sender === 'A' ? 'Person A (spoken)' : 'Person B (reply)'} · {turn.time}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => speakText({ text: turn.text, lang: prefs.preferredLanguage, rate: prefs.speechRate })}
                          className="p-1 rounded hover:bg-black/10 cursor-pointer"
                          aria-label="Speak message"
                        >
                          <Volume2 className="w-3.5 h-3.5" />
                        </button>
                        {translateTarget && (
                          <button
                            type="button"
                            onClick={() => translateTurn(turn)}
                            disabled={translatingId === turn.id}
                            className="text-[11px] underline cursor-pointer"
                          >
                            {translatingId === turn.id ? '...' : 'Translate'}
                          </button>
                        )}
                      </div>
                    </div>
                    <p className={largeDisplay ? 'text-2xl sm:text-3xl font-semibold leading-snug' : 'text-base leading-relaxed'}>
                      {turn.text}
                    </p>
                    {turn.translation && (
                      <p className="mt-2 pt-2 border-t text-sm italic" style={{ borderColor: 'var(--snx-divider)', color: 'var(--snx-text-soft)' }}>
                        {turn.translation}
                      </p>
                    )}
                  </div>
                ))}
                {livePreview && (
                  <div className="rounded-xl border border-dashed p-3 mr-auto max-w-[90%] italic opacity-80" style={{ borderColor: 'var(--snx-border)' }}>
                    <span className="text-xs font-semibold block mb-1">Person A (listening...)</span>
                    <span className={largeDisplay ? 'text-2xl' : 'text-base'}>{livePreview}</span>
                  </div>
                )}
              </>
            )}
          </div>

          {/* Person B typed reply */}
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={replyText}
              onChange={(e) => setReplyText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  sendReply(false);
                }
              }}
              placeholder="Person B: type your response here..."
              aria-label="Type your response"
              className="flex-1 rounded-lg border px-4 py-2.5 text-sm"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
            <div className="flex gap-2">
              <SecondaryButton onClick={() => sendReply(false)} disabled={!replyText.trim()}>
                <Send className="w-4 h-4" />
                Display
              </SecondaryButton>
              <PrimaryButton onClick={() => sendReply(true)} disabled={!replyText.trim()}>
                <Volume2 className="w-4 h-4" />
                Display & speak
              </PrimaryButton>
            </div>
          </div>

          {turns.length > 0 && (
            <div className="flex justify-end">
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setTurns([]);
                  setLivePreview('');
                  setReplyText('');
                  setError('');
                }}
              >
                Clear conversation
              </SecondaryButton>
            </div>
          )}
        </Panel>

        {/* Customizable Quick Message Cards */}
        <Panel className="space-y-4">
          <h2 className="snx-heading-font text-lg font-bold">Quick message cards</h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {cards.map((card) => (
              <div
                key={card.id}
                className="rounded-xl border p-3.5 flex flex-col justify-between gap-2"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-sm font-bold">{card.label}</span>
                    <button
                      type="button"
                      onClick={() => setCards((prev) => prev.filter((c) => c.id !== card.id))}
                      aria-label={`Remove ${card.label}`}
                      className="p-1 opacity-60 hover:opacity-100 cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                  <p className="text-xs mt-1 leading-relaxed" style={{ color: 'var(--snx-text-soft)' }}>
                    {card.text}
                  </p>
                </div>
                <div className="flex gap-2 pt-1">
                  <SecondaryButton className="flex-1 py-1 text-xs" onClick={() => sendReply(false, card.text)}>
                    Show
                  </SecondaryButton>
                  <PrimaryButton className="flex-1 py-1 text-xs" onClick={() => sendReply(true, card.text)}>
                    Speak
                  </PrimaryButton>
                </div>
              </div>
            ))}
          </div>

          <form onSubmit={addQuickCard} className="grid grid-cols-1 sm:grid-cols-[180px_1fr_auto] gap-2.5 pt-3 border-t" style={{ borderColor: 'var(--snx-divider)' }}>
            <input
              type="text"
              value={newLabel}
              onChange={(e) => setNewLabel(e.target.value)}
              placeholder="Card title"
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Message phrase to display or speak..."
              className="rounded-lg border px-3 py-2 text-sm"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
            <SecondaryButton type="submit" disabled={!newLabel.trim() || !newText.trim()}>
              <Plus className="w-4 h-4" />
              Add card
            </SecondaryButton>
          </form>
        </Panel>
      </div>
    </ModuleShell>
  );
};
