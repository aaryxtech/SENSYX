import React, { useEffect, useMemo, useState } from 'react';
import { Play, Pause, Square, Download, Sparkles } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  type NavigateFn,
} from '../components/ModuleUI';
import { useAccessibility } from '../context/AccessibilityContext';
import { LANGUAGES } from '../types/sonnixx';
import {
  downloadBase64File,
  getAvailableVoices,
  isSpeechSynthesisSupported,
  pauseSpeaking,
  resumeSpeaking,
  speakText,
  stopSpeaking,
} from '../lib/speech';
import { runAITask } from '../lib/ai';

export const SpeakModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, updatePrefs, serverStatus } = useAccessibility();

  const [text, setText] = useState('');
  const [lang, setLang] = useState(prefs.preferredLanguage);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [voiceURI, setVoiceURI] = useState('');
  const [exportVoice, setExportVoice] = useState('alloy');
  const [pitch, setPitch] = useState(1);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pronunciation, setPronunciation] = useState('');
  const [loadingPron, setLoadingPron] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  useEffect(() => {
    const load = () => {
      const list = getAvailableVoices();
      setVoices(list);
    };
    load();
    if (isSpeechSynthesisSupported()) {
      window.speechSynthesis.onvoiceschanged = load;
    }
    return () => {
      stopSpeaking();
    };
  }, []);

  const filteredVoices = useMemo(() => {
    const prefix = lang.split('-')[0].toLowerCase();
    const matching = voices.filter((v) => v.lang.toLowerCase().startsWith(prefix));
    return matching.length > 0 ? matching : voices;
  }, [voices, lang]);

  const handlePlay = () => {
    setError('');
    setInfo('');
    if (isPaused) {
      resumeSpeaking();
      setIsPaused(false);
      return;
    }
    speakText({
      text,
      lang,
      voiceURI,
      rate: prefs.speechRate,
      pitch,
      onStart: () => {
        setIsSpeaking(true);
        setIsPaused(false);
      },
      onEnd: () => {
        setIsSpeaking(false);
        setIsPaused(false);
      },
      onError: (msg) => setError(msg),
    });
  };

  const handlePause = () => {
    pauseSpeaking();
    setIsPaused(true);
  };

  const handleStop = () => {
    stopSpeaking();
    setIsSpeaking(false);
    setIsPaused(false);
  };

  const handleAudioExport = async () => {
    if (!text.trim()) {
      setError('Enter text before exporting audio.');
      return;
    }
    setExporting(true);
    setError('');
    setInfo('');
    try {
      const res = await runAITask({
        task: 'tts',
        prompt: text.trim().slice(0, 3500),
        voice: exportVoice,
      });
      if (!res.supported || !res.audioBase64) {
        setInfo(res.error || 'Downloadable audio export is unavailable from the active model. Use Play for instant browser Read Aloud.');
        return;
      }
      downloadBase64File('sonnixx-speech.wav', res.audioBase64, res.mimeType || 'audio/wav');
      setInfo('Audio file generated and downloaded.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to export audio.');
    } finally {
      setExporting(false);
    }
  };

  const handlePronunciation = async () => {
    if (!text.trim()) return;
    setLoadingPron(true);
    setError('');
    try {
      const res = await runAITask({
        task: 'text',
        systemPrompt: 'Provide a clear phonetic pronunciation guide (plain syllables + IPA where helpful) for tricky words.',
        prompt: `Give a clear pronunciation guide in ${lang} for:\n${text.slice(0, 800)}`,
      });
      setPronunciation(res.text);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not generate pronunciation guide.');
    } finally {
      setLoadingPron(false);
    }
  };

  return (
    <ModuleShell
      title="Speak"
      subtitle="Text-to-speech studio with voice and language selection, speed and pitch controls, play/pause/stop, pronunciation guidance, and optional audio file export."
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
        <Panel className="space-y-5">
          <div>
            <label htmlFor="speak-input" className="block text-sm font-semibold mb-2">
              Text to read aloud
            </label>
            <textarea
              id="speak-input"
              rows={7}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type or paste text to hear it spoken clearly..."
              className="w-full rounded-xl border p-4 text-base leading-relaxed"
              style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <label className="text-xs font-semibold space-y-1.5 block">
              Language
              <select
                value={lang}
                onChange={(e) => {
                  setLang(e.target.value);
                  setVoiceURI('');
                }}
                className="w-full rounded-lg border px-2.5 py-2 text-sm font-normal"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold space-y-1.5 block">
              System voice
              <select
                value={voiceURI}
                onChange={(e) => setVoiceURI(e.target.value)}
                className="w-full rounded-lg border px-2.5 py-2 text-sm font-normal"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                <option value="">Default browser voice</option>
                {filteredVoices.map((v) => (
                  <option key={v.voiceURI} value={v.voiceURI}>
                    {v.name} ({v.lang})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-semibold space-y-1.5 block">
              Speed ({prefs.speechRate.toFixed(1)}x)
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={prefs.speechRate}
                onChange={(e) => updatePrefs({ speechRate: Number(e.target.value) })}
                className="w-full accent-[#ef6437] mt-2"
              />
            </label>

            <label className="text-xs font-semibold space-y-1.5 block">
              Pitch ({pitch.toFixed(1)})
              <input
                type="range"
                min={0.6}
                max={1.6}
                step={0.1}
                value={pitch}
                onChange={(e) => setPitch(Number(e.target.value))}
                className="w-full accent-[#ef6437] mt-2"
              />
            </label>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />
          {info && (
            <p className="text-sm rounded-lg border px-4 py-2.5" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              {info}
            </p>
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-2">
            <PrimaryButton onClick={handlePlay} disabled={!text.trim()}>
              <Play className="w-4 h-4" />
              {isPaused ? 'Resume' : 'Play'}
            </PrimaryButton>
            {isSpeaking && !isPaused && (
              <SecondaryButton onClick={handlePause}>
                <Pause className="w-4 h-4" />
                Pause
              </SecondaryButton>
            )}
            {isSpeaking && (
              <SecondaryButton onClick={handleStop}>
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop
              </SecondaryButton>
            )}
            <SecondaryButton onClick={handlePronunciation} disabled={!text.trim() || loadingPron}>
              <Sparkles className="w-4 h-4" />
              {loadingPron ? 'Checking...' : 'Pronunciation help'}
            </SecondaryButton>
            {(text || pronunciation || info) && (
              <SecondaryButton
                onClick={() => {
                  handleStop();
                  setText('');
                  setPronunciation('');
                  setInfo('');
                  setError('');
                }}
              >
                Clear
              </SecondaryButton>
            )}

            <div className="flex items-center gap-2 sm:ml-auto">
              <select
                value={exportVoice}
                onChange={(e) => setExportVoice(e.target.value)}
                aria-label="Export audio voice"
                className="rounded-lg border px-2 py-2 text-xs"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                <option value="alloy">Export: Alloy</option>
                <option value="nova">Export: Nova</option>
                <option value="sage">Export: Sage</option>
                <option value="echo">Export: Echo</option>
              </select>
              <SecondaryButton onClick={handleAudioExport} disabled={!text.trim() || exporting}>
                <Download className="w-4 h-4" />
                {exporting ? 'Exporting...' : 'Export WAV'}
              </SecondaryButton>
            </div>
          </div>
        </Panel>

        {pronunciation && (
          <Panel className="space-y-2">
            <h2 className="snx-heading-font text-lg font-bold">Pronunciation guide</h2>
            <div className="rounded-lg border p-4 text-sm whitespace-pre-wrap leading-relaxed" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              {pronunciation}
            </div>
          </Panel>
        )}
      </div>
    </ModuleShell>
  );
};
