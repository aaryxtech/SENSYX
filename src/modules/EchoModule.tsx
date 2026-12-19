import React, { useEffect, useRef, useState } from 'react';
import { Mic, Pause, Play, Square, Upload, Trash2, Users } from 'lucide-react';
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
  type SpeechRecognitionLike,
} from '../lib/speech';
import { blobToBase64Audio } from '../lib/files';
import { runAITask } from '../lib/ai';
import { addHistoryEntry } from '../lib/storage';

interface CaptionLine {
  id: string;
  speaker: string;
  text: string;
  timestamp: string;
}

export const EchoModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, updatePrefs, serverStatus } = useAccessibility();
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const isPausedRef = useRef(false);
  const activeSpeakerRef = useRef('Speaker 1');

  const [language, setLanguage] = useState(prefs.preferredLanguage);
  const [speaker, setSpeaker] = useState('Speaker 1');
  const [status, setStatus] = useState<'idle' | 'listening' | 'paused'>('idle');
  const [interimText, setInterimText] = useState('');
  const [lines, setLines] = useState<CaptionLine[]>([]);
  const [fileTranscript, setFileTranscript] = useState('');
  const [loadingFile, setLoadingFile] = useState(false);
  const [error, setError] = useState('');
  const [speechSupported] = useState(() => isSpeechRecognitionSupported());

  useEffect(() => {
    activeSpeakerRef.current = speaker;
  }, [speaker]);

  useEffect(() => {
    return () => {
      try {
        recognitionRef.current?.stop();
      } catch {
        // ignore
      }
    };
  }, []);

  const appendLine = (text: string, spk?: string) => {
    const clean = text.trim();
    if (!clean) return;
    setLines((prev) => [
      ...prev,
      {
        id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        speaker: spk || activeSpeakerRef.current,
        text: clean,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' }),
      },
    ]);
  };

  const startLiveCaptions = async () => {
    setError('');
    if (!speechSupported) {
      setError(
        'Live streaming captions require browser SpeechRecognition (available in Chrome, Edge, or Safari). You can still upload an audio file below for OpenRouter transcription.'
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      stream.getTracks().forEach((t) => t.stop());
    } catch {
      setError('Microphone permission was denied. Please allow microphone access to start live captions.');
      return;
    }

    const rec = createSpeechRecognition();
    if (!rec) return;
    rec.continuous = true;
    rec.interimResults = true;
    rec.lang = language;
    isPausedRef.current = false;

    rec.onresult = (ev) => {
      if (isPausedRef.current) return;
      let interim = '';
      for (let i = ev.resultIndex; i < ev.results.length; i++) {
        const res = ev.results[i];
        const transcript = res[0]?.transcript || '';
        if (res.isFinal) {
          appendLine(transcript);
        } else {
          interim += transcript;
        }
      }
      setInterimText(interim);
    };

    rec.onerror = (ev) => {
      if (ev.error === 'not-allowed') {
        setError('Microphone permission denied.');
        setStatus('idle');
      } else if (ev.error !== 'no-speech' && ev.error !== 'aborted') {
        setError(`Speech recognition error: ${ev.error}`);
      }
    };

    rec.onend = () => {
      setInterimText('');
      if (!isPausedRef.current) {
        setStatus('idle');
      }
    };

    recognitionRef.current = rec;
    try {
      rec.start();
      setStatus('listening');
    } catch {
      setError('Could not start speech recognition. Please try again.');
    }
  };

  const togglePause = () => {
    if (!recognitionRef.current) return;
    if (status === 'listening') {
      isPausedRef.current = true;
      recognitionRef.current.stop();
      setStatus('paused');
    } else if (status === 'paused') {
      startLiveCaptions();
    }
  };

  const stopLiveCaptions = () => {
    isPausedRef.current = false;
    try {
      recognitionRef.current?.stop();
    } catch {
      // ignore
    }
    recognitionRef.current = null;
    setInterimText('');
    setStatus('idle');
    if (lines.length > 0) {
      addHistoryEntry({
        moduleId: 'echo',
        title: `Echo transcript (${lines.length} lines)`,
        preview: lines.map((l) => l.text).join(' ').slice(0, 120),
      });
    }
  };

  const handleAudioUpload = async (file?: File | null) => {
    if (!file) return;
    setError('');
    setLoadingFile(true);
    try {
      const encoded = await blobToBase64Audio(file);
      const res = await runAITask({
        task: 'audio_transcribe',
        systemPrompt:
          'Transcribe the audio accurately. Include punctuation, paragraph breaks, and label distinct speakers as [Speaker 1], [Speaker 2], etc. if multiple voices are clearly audible.',
        prompt: `Transcribe this audio in ${language}. If the speech is in another language, transcribe it accurately and include a brief English note if helpful.`,
        audio: encoded,
      });
      setFileTranscript(res.text);
      addHistoryEntry({
        moduleId: 'echo',
        title: `Audio transcript: ${file.name}`,
        preview: res.text.slice(0, 120),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Audio transcription failed.');
    } finally {
      setLoadingFile(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  const fullLiveTranscript = lines.map((l) => `[${l.timestamp}] ${l.speaker}: ${l.text}`).join('\n');

  return (
    <ModuleShell
      title="Echo"
      subtitle="Real-time microphone captions with pause/resume, speaker labels, customizable display contrast, transcript export, and uploaded audio transcription."
      categoryLabel="Hearing Accessibility"
      category="hearing"
      onBack={() => onNavigate('home')}
      aiNote
      aiConfigured={serverStatus?.aiConfigured ?? true}
    >
      <div className="space-y-6">
        <Panel className="space-y-5">
          {/* Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5">
              {status === 'idle' ? (
                <PrimaryButton onClick={startLiveCaptions}>
                  <Mic className="w-4 h-4" />
                  Start live captions
                </PrimaryButton>
              ) : (
                <>
                  <SecondaryButton onClick={togglePause}>
                    {status === 'listening' ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                    {status === 'listening' ? 'Pause' : 'Resume'}
                  </SecondaryButton>
                  <PrimaryButton onClick={stopLiveCaptions}>
                    <Square className="w-3.5 h-3.5 fill-current" />
                    Stop
                  </PrimaryButton>
                </>
              )}

              {status === 'listening' && (
                <span className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-red-600/10 text-red-700 border border-red-600/30">
                  <span className="w-2 h-2 rounded-full bg-red-600 animate-pulse" />
                  Listening live
                </span>
              )}
              {status === 'paused' && (
                <span className="inline-flex items-center gap-2 text-xs font-semibold px-3 py-1.5 rounded-full bg-amber-500/15 text-amber-800 border border-amber-500/30">
                  Paused
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium flex items-center gap-2">
                Language
                <select
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  disabled={status === 'listening'}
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
              </label>

              <label className="text-xs font-medium flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5" />
                Speaker
                <select
                  value={speaker}
                  onChange={(e) => setSpeaker(e.target.value)}
                  className="rounded-lg border px-2.5 py-1.5 text-sm"
                  style={{
                    backgroundColor: 'var(--snx-bg)',
                    borderColor: 'var(--snx-border)',
                    color: 'var(--snx-text)',
                  }}
                >
                  <option>Speaker 1</option>
                  <option>Speaker 2</option>
                  <option>Speaker 3</option>
                  <option>Presenter</option>
                </select>
              </label>
            </div>
          </div>

          {/* Caption Customisation */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-3 border-t" style={{ borderColor: 'var(--snx-divider)' }}>
            <label className="text-xs font-medium space-y-1">
              <span>Caption size ({prefs.captionSize}px)</span>
              <input
                type="range"
                min={14}
                max={40}
                value={prefs.captionSize}
                onChange={(e) => updatePrefs({ captionSize: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>
            <label className="text-xs font-medium flex flex-col gap-1">
              Caption background
              <div className="flex gap-2">
                {[
                  { bg: '#141413', fg: '#ffffff', label: 'Dark' },
                  { bg: '#000000', fg: '#ffe600', label: 'Yellow/Black' },
                  { bg: '#ffffff', fg: '#141413', label: 'Light' },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => updatePrefs({ captionBg: preset.bg, captionFg: preset.fg })}
                    className="text-xs px-2.5 py-1 rounded border cursor-pointer"
                    style={{
                      backgroundColor: preset.bg,
                      color: preset.fg,
                      borderColor: prefs.captionBg === preset.bg ? 'var(--snx-accent)' : 'var(--snx-border)',
                    }}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </label>
            <div className="flex items-end justify-end">
              {(lines.length > 0 || fileTranscript) && (
                <div className="flex flex-wrap gap-2">
                  {lines.length > 0 && (
                    <OutputActions text={fullLiveTranscript} filename="sonnixx-echo-transcript.txt" />
                  )}
                  <SecondaryButton
                    onClick={() => {
                      setLines([]);
                      setInterimText('');
                      setFileTranscript('');
                      setError('');
                    }}
                  >
                    <Trash2 className="w-4 h-4" />
                    Clear
                  </SecondaryButton>
                </div>
              )}
            </div>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          {/* Live Caption Window */}
          <div
            aria-live="polite"
            className="rounded-xl p-5 sm:p-6 min-h-[240px] max-h-[420px] overflow-y-auto space-y-3"
            style={{
              backgroundColor: prefs.captionBg,
              color: prefs.captionFg,
              fontSize: `${prefs.captionSize}px`,
              lineHeight: 1.45,
            }}
          >
            {lines.length === 0 && !interimText ? (
              <p className="opacity-70 text-base">
                {speechSupported
                  ? 'Press “Start live captions” and speak into your microphone. Live captions will appear here immediately.'
                  : 'Browser live speech recognition is unavailable in this browser. Use audio file upload below to transcribe recordings.'}
              </p>
            ) : (
              <>
                {lines.map((line) => (
                  <div key={line.id}>
                    <span className="text-[0.62em] font-semibold uppercase tracking-wide opacity-75 mr-2">
                      {line.speaker} · {line.timestamp}
                    </span>
                    <span>{line.text}</span>
                  </div>
                ))}
                {interimText && (
                  <div className="opacity-80 italic">
                    <span className="text-[0.62em] font-semibold uppercase tracking-wide mr-2">
                      {speaker} · listening
                    </span>
                    {interimText}
                  </div>
                )}
              </>
            )}
          </div>
        </Panel>

        {/* Audio File Transcription via OpenRouter */}
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="snx-heading-font text-lg font-bold">Transcribe an audio recording</h2>
              <p className="text-sm" style={{ color: 'var(--snx-text-muted)' }}>
                Upload WAV, MP3, M4A, WebM, or OGG (max 14 MB) for OpenRouter transcription.
              </p>
            </div>
            <div>
              <input
                ref={fileRef}
                type="file"
                accept="audio/*,.mp3,.wav,.m4a,.ogg,.webm,.flac"
                className="sr-only"
                onChange={(e) => handleAudioUpload(e.target.files?.[0])}
              />
              <SecondaryButton onClick={() => fileRef.current?.click()} disabled={loadingFile}>
                <Upload className="w-4 h-4" />
                {loadingFile ? 'Transcribing...' : 'Upload audio file'}
              </SecondaryButton>
            </div>
          </div>

          {fileTranscript && (
            <div className="space-y-3">
              <div className="flex flex-wrap justify-end gap-2">
                <OutputActions text={fileTranscript} filename="sonnixx-audio-transcript.txt" />
                <SecondaryButton
                  onClick={() => {
                    setFileTranscript('');
                    setError('');
                  }}
                >
                  <Trash2 className="w-4 h-4" />
                  Clear
                </SecondaryButton>
              </div>
              <div
                className="rounded-lg border p-4 text-sm whitespace-pre-wrap leading-relaxed max-h-80 overflow-y-auto"
                style={{
                  backgroundColor: 'var(--snx-bg)',
                  borderColor: 'var(--snx-border)',
                  color: 'var(--snx-text)',
                }}
              >
                {fileTranscript}
              </div>
            </div>
          )}
        </Panel>
      </div>
    </ModuleShell>
  );
};
