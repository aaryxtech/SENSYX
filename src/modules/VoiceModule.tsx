import React, { useEffect, useRef, useState } from 'react';
import { Mic, Square, Send, Volume2, RotateCcw } from 'lucide-react';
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
  createSpeechRecognition,
  isSpeechRecognitionSupported,
  speakText,
  stopSpeaking,
  type SpeechRecognitionLike,
} from '../lib/speech';
import { runAITask } from '../lib/ai';
import { addHistoryEntry } from '../lib/storage';

export const VoiceModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, serverStatus } = useAccessibility();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  const [language, setLanguage] = useState(prefs.preferredLanguage);
  const [recording, setRecording] = useState(false);
  const [transcript, setTranscript] = useState('');
  const [response, setResponse] = useState('');
  const [loading, setLoading] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState('');
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
      stopSpeaking();
    };
  }, []);

  const startRecording = async () => {
    setError('');
    if (!speechSupported) {
      setError('Speech recognition is not supported in this browser. Type your message directly below instead.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setError('Microphone permission denied. Please grant access to start optional voice input.');
      return;
    }

    const rec = createSpeechRecognition();
    if (!rec) return;
    rec.continuous = false;
    rec.interimResults = true;
    rec.lang = language;

    let baseText = transcript ? `${transcript.trim()} ` : '';
    rec.onresult = (ev) => {
      let chunk = '';
      for (let i = 0; i < ev.results.length; i++) {
        chunk += ev.results[i][0]?.transcript || '';
      }
      setTranscript(`${baseText}${chunk}`.trim());
    };
    rec.onerror = (ev) => {
      if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setError(`Speech input error: ${ev.error}`);
      }
      setRecording(false);
    };
    rec.onend = () => setRecording(false);

    recognitionRef.current = rec;
    try {
      rec.start();
      setRecording(true);
    } catch {
      setError('Unable to start microphone input.');
    }
  };

  const stopRecording = () => {
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    setRecording(false);
  };

  const handleSubmit = async (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!transcript.trim()) {
      setError('Speak or type something before submitting.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      const res = await runAITask({
        task: 'text',
        systemPrompt:
          'You are SONNIXX Voice, an optional speech-to-text communication and lookup tool. Respond concisely, clearly, and politely in plain language.',
        prompt: transcript.trim(),
      });
      setResponse(res.text);
      addHistoryEntry({
        moduleId: 'voice',
        title: `Voice query: ${transcript.slice(0, 36)}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process query.');
    } finally {
      setLoading(false);
    }
  };

  const playResponse = () => {
    speakText({
      text: response,
      lang: language,
      rate: prefs.speechRate,
      onStart: () => setIsSpeaking(true),
      onEnd: () => setIsSpeaking(false),
      onError: (msg) => setError(msg),
    });
  };

  return (
    <ModuleShell
      title="Voice"
      subtitle="Optional push-to-talk speech input, editable transcript review, voice search, and spoken playback. Never listens automatically in the background."
      categoryLabel="Hearing Accessibility"
      category="hearing"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5">
              {!recording ? (
                <PrimaryButton onClick={startRecording}>
                  <Mic className="w-4 h-4" />
                  Start voice input
                </PrimaryButton>
              ) : (
                <PrimaryButton onClick={stopRecording}>
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop recording
                </PrimaryButton>
              )}
              {recording && (
                <span className="inline-flex items-center gap-2 text-xs font-semibold text-red-700">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  Recording...
                </span>
              )}
            </div>

            <select
              value={language}
              onChange={(e) => setLanguage(e.target.value)}
              disabled={recording}
              aria-label="Speech input language"
              className="rounded-lg border px-2.5 py-1.5 text-sm"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              {LANGUAGES.map((l) => (
                <option key={l.code} value={l.code}>
                  {l.label}
                </option>
              ))}
            </select>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          <form onSubmit={handleSubmit} className="space-y-3">
            <label htmlFor="voice-transcript" className="block text-sm font-semibold">
              Recognised speech (edit before submitting)
            </label>
            <textarea
              id="voice-transcript"
              rows={6}
              value={transcript}
              onChange={(e) => setTranscript(e.target.value)}
              placeholder="Click “Start voice input” or type here directly..."
              className="w-full rounded-xl border p-4 text-sm leading-relaxed"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            />
            <div className="flex flex-wrap items-center gap-2">
              <PrimaryButton type="submit" loading={loading} disabled={!transcript.trim()}>
                <Send className="w-4 h-4" />
                Submit query
              </PrimaryButton>
              <SecondaryButton
                onClick={() =>
                  speakText({
                    text: transcript,
                    lang: language,
                    rate: prefs.speechRate,
                    onError: (msg) => setError(msg),
                  })
                }
                disabled={!transcript.trim()}
              >
                <Volume2 className="w-4 h-4" />
                Speak my text
              </SecondaryButton>
              <SecondaryButton
                onClick={() => {
                  stopSpeaking();
                  setIsSpeaking(false);
                  setTranscript('');
                  setResponse('');
                  setError('');
                }}
                disabled={!transcript && !response}
              >
                Clear
              </SecondaryButton>
            </div>
          </form>
        </Panel>

        <Panel className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="snx-heading-font text-lg font-bold">Response</h2>
            {response && (
              <div className="flex flex-wrap gap-2">
                <OutputActions
                  text={response}
                  filename="sonnixx-voice-response.txt"
                  onSpeak={playResponse}
                  onStop={() => {
                    stopSpeaking();
                    setIsSpeaking(false);
                  }}
                  isSpeaking={isSpeaking}
                />
                <SecondaryButton onClick={playResponse}>
                  <RotateCcw className="w-4 h-4" />
                  Repeat
                </SecondaryButton>
              </div>
            )}
          </div>

          {loading ? (
            <div className="flex-1 min-h-48 flex items-center justify-center text-sm" style={{ color: 'var(--snx-text-muted)' }}>
              Generating response via OpenRouter...
            </div>
          ) : response ? (
            <div
              className="flex-1 rounded-xl border p-4 text-base whitespace-pre-wrap leading-relaxed"
              style={{
                backgroundColor: 'var(--snx-bg)',
                borderColor: 'var(--snx-border)',
                color: 'var(--snx-text)',
              }}
            >
              {response}
            </div>
          ) : (
            <div className="flex-1 min-h-48 flex items-center justify-center text-center p-6 rounded-xl border border-dashed text-sm" style={{ borderColor: 'var(--snx-border)', color: 'var(--snx-text-muted)' }}>
              Your response will appear here as clear readable text, with optional spoken playback.
            </div>
          )}
        </Panel>
      </div>
    </ModuleShell>
  );
};
