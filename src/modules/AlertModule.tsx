import React, { useEffect, useRef, useState } from 'react';
import { Bell, Mic, Square, Trash2, Volume2 } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  ErrorBanner,
  type NavigateFn,
} from '../components/ModuleUI';
import {
  loadAlertEvents,
  loadAlertPrefs,
  saveAlertEvents,
  saveAlertPrefs,
  type AlertPreferences,
} from '../lib/storage';
import type { SoundAlertEvent } from '../types/sonnixx';

export const AlertModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const ctxRef = useRef<AudioContext | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const rafRef = useRef<number | null>(null);
  const lastEventRef = useRef<number>(0);

  const [monitoring, setMonitoring] = useState(false);
  const [liveLevel, setLiveLevel] = useState(0);
  const [dominantFreq, setDominantFreq] = useState(0);
  const [activeFlash, setActiveFlash] = useState<SoundAlertEvent | null>(null);
  const [events, setEvents] = useState<SoundAlertEvent[]>(() => loadAlertEvents());
  const [alertPrefs, setAlertPrefs] = useState<AlertPreferences>(() => loadAlertPrefs());
  const [error, setError] = useState('');

  useEffect(() => {
    saveAlertEvents(events);
  }, [events]);

  useEffect(() => {
    saveAlertPrefs(alertPrefs);
  }, [alertPrefs]);

  useEffect(() => {
    return () => {
      stopMonitoring();
    };
  }, []);

  const stopMonitoring = () => {
    if (rafRef.current) cancelAnimationFrame(rafRef.current);
    rafRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    if (ctxRef.current) {
      ctxRef.current.close().catch(() => {});
      ctxRef.current = null;
    }
    setMonitoring(false);
    setLiveLevel(0);
  };

  const triggerEvent = (type: string, levelDb: number, frequencyHz: number, message: string) => {
    const now = Date.now();
    if (now - lastEventRef.current < 2600) return;
    lastEventRef.current = now;

    const evt: SoundAlertEvent = {
      id: `${now}-${Math.random().toString(36).slice(2, 6)}`,
      type,
      levelDb,
      frequencyHz,
      message,
      timestamp: new Date().toLocaleTimeString(),
    };
    setEvents((prev) => [evt, ...prev].slice(0, 60));
    setActiveFlash(evt);
    if (alertPrefs.vibrate && typeof navigator.vibrate === 'function') {
      navigator.vibrate([120, 60, 120]);
    }
    setTimeout(() => {
      setActiveFlash((curr) => (curr?.id === evt.id ? null : curr));
    }, 3200);
  };

  const startMonitoring = async () => {
    setError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      const audioCtx = new AudioCtx();
      ctxRef.current = audioCtx;
      const source = audioCtx.createMediaStreamSource(stream);
      const analyser = audioCtx.createAnalyser();
      analyser.fftSize = 1024;
      analyser.smoothingTimeConstant = 0.6;
      source.connect(analyser);

      const timeData = new Float32Array(analyser.fftSize);
      const freqData = new Uint8Array(analyser.frequencyBinCount);
      setMonitoring(true);

      const tick = () => {
        analyser.getFloatTimeDomainData(timeData);
        analyser.getByteFrequencyData(freqData);

        let sumSq = 0;
        for (let i = 0; i < timeData.length; i++) sumSq += timeData[i] * timeData[i];
        const rms = Math.sqrt(sumSq / timeData.length);
        const db = rms > 0.0001 ? Math.round(20 * Math.log10(rms)) : -80;

        let maxBin = 0;
        let maxVal = 0;
        for (let i = 1; i < freqData.length; i++) {
          if (freqData[i] > maxVal) {
            maxVal = freqData[i];
            maxBin = i;
          }
        }
        const freqHz = Math.round((maxBin * audioCtx.sampleRate) / analyser.fftSize);
        setLiveLevel(Math.min(100, Math.round(rms * 360)));
        setDominantFreq(freqHz);

        if (rms >= alertPrefs.sensitivity) {
          if (alertPrefs.enabledTypes.highPitch && freqHz >= 1800 && maxVal > 140) {
            triggerEvent('High-pitch tone', db, freqHz, 'High-frequency tone detected (bell, chime, or beep).');
          } else if (alertPrefs.enabledTypes.suddenLoud && rms >= alertPrefs.sensitivity * 1.85) {
            triggerEvent('Loud sound', db, freqHz, 'Strong sudden sound detected nearby (knock, clap, or horn).');
          } else if (alertPrefs.enabledTypes.sustainedTone && freqHz >= 650 && freqHz < 1800 && maxVal > 155) {
            triggerEvent('Tone / alert', db, freqHz, 'Mid-high tonal alert detected (ringtone or timer beep).');
          } else if (alertPrefs.enabledTypes.voiceActivity && freqHz >= 120 && freqHz <= 650) {
            triggerEvent('Speech / ambient', db, freqHz, 'Voice-range sound activity detected.');
          }
        }
        rafRef.current = requestAnimationFrame(tick);
      };
      tick();
    } catch {
      setError('Microphone permission denied or unavailable. Please allow microphone access to detect sounds.');
    }
  };

  return (
    <ModuleShell
      title="Alert"
      subtitle="Visual sound notifications powered by live microphone frequency and loudness analysis, with customizable alert sensitivity and event history."
      categoryLabel="Hearing Accessibility"
      category="hearing"
      onBack={() => {
        stopMonitoring();
        onNavigate('home');
      }}
    >
      <p className="mb-5 text-xs rounded-lg border px-3.5 py-2.5" style={{ backgroundColor: 'var(--snx-surface)', borderColor: 'var(--snx-border)', color: 'var(--snx-text-muted)' }}>
        Note: Sound classification uses real-time browser frequency/loudness analysis for visual awareness only and does not guarantee emergency siren or smoke-alarm detection.
      </p>

      {activeFlash && alertPrefs.flashScreen && (
        <div
          role="alert"
          aria-live="assertive"
          className="mb-6 rounded-xl border-2 p-5 flex items-center gap-4 animate-pulse"
          style={{ borderColor: '#ef6437', backgroundColor: 'rgba(239, 100, 55, 0.16)' }}
        >
          <Bell className="w-8 h-8 shrink-0" style={{ color: '#ef6437' }} />
          <div>
            <div className="snx-heading-font text-lg font-extrabold">{activeFlash.type}</div>
            <div className="text-sm">{activeFlash.message} ({activeFlash.frequencyHz} Hz · {activeFlash.levelDb} dBFS)</div>
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Panel className="space-y-5">
          <div className="flex flex-wrap items-center gap-3">
            {!monitoring ? (
              <PrimaryButton onClick={startMonitoring}>
                <Mic className="w-4 h-4" />
                Start sound listener
              </PrimaryButton>
            ) : (
              <PrimaryButton onClick={stopMonitoring}>
                <Square className="w-3.5 h-3.5 fill-current" />
                Stop listening
              </PrimaryButton>
            )}
            <span className="text-xs font-semibold" style={{ color: monitoring ? '#16a34a' : 'var(--snx-text-muted)' }}>
              {monitoring ? 'Microphone active (local processing only)' : 'Microphone inactive'}
            </span>
          </div>

          <ErrorBanner message={error} onDismiss={() => setError('')} />

          {/* Live visual meter */}
          <div className="rounded-xl border p-4 space-y-3" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="inline-flex items-center gap-1.5">
                <Volume2 className="w-4 h-4" />
                Live audio energy
              </span>
              <span>{monitoring ? `${dominantFreq} Hz` : 'Idle'}</span>
            </div>
            <div className="h-4 rounded-full overflow-hidden bg-black/10">
              <div
                className="h-full transition-all duration-75"
                style={{
                  width: `${liveLevel}%`,
                  backgroundColor: liveLevel > 65 ? '#ef4444' : liveLevel > 35 ? '#f59e0b' : 'var(--snx-accent)',
                }}
              />
            </div>
          </div>

          {/* Notification preferences */}
          <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--snx-divider)' }}>
            <label className="block text-xs font-semibold space-y-1">
              <span>Detection sensitivity threshold ({alertPrefs.sensitivity.toFixed(2)})</span>
              <input
                type="range"
                min={0.04}
                max={0.32}
                step={0.01}
                value={alertPrefs.sensitivity}
                onChange={(e) => setAlertPrefs((p) => ({ ...p, sensitivity: Number(e.target.value) }))}
                className="w-full accent-[#ef6437]"
              />
              <span className="text-[11px] font-normal block" style={{ color: 'var(--snx-text-muted)' }}>
                Lower values catch quieter sounds; higher values react only to louder sounds.
              </span>
            </label>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm">
              {(
                [
                  ['highPitch', 'High-pitch tones'],
                  ['suddenLoud', 'Sudden loud sounds'],
                  ['sustainedTone', 'Mid-high beeps'],
                  ['voiceActivity', 'Voice activity'],
                ] as const
              ).map(([key, label]) => (
                <label key={key} className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={alertPrefs.enabledTypes[key]}
                    onChange={(e) =>
                      setAlertPrefs((p) => ({
                        ...p,
                        enabledTypes: { ...p.enabledTypes, [key]: e.target.checked },
                      }))
                    }
                    className="accent-[#ef6437]"
                  />
                  {label}
                </label>
              ))}
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertPrefs.flashScreen}
                  onChange={(e) => setAlertPrefs((p) => ({ ...p, flashScreen: e.target.checked }))}
                  className="accent-[#ef6437]"
                />
                Visual banner flash
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={alertPrefs.vibrate}
                  onChange={(e) => setAlertPrefs((p) => ({ ...p, vibrate: e.target.checked }))}
                  className="accent-[#ef6437]"
                />
                Vibration alert (mobile)
              </label>
            </div>
          </div>
        </Panel>

        <Panel className="space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="snx-heading-font text-lg font-bold">Sound event history</h2>
            {events.length > 0 && (
              <SecondaryButton onClick={() => setEvents([])} className="py-1 px-2.5 text-xs">
                <Trash2 className="w-3.5 h-3.5" />
                Clear
              </SecondaryButton>
            )}
          </div>

          <div className="max-h-[420px] overflow-y-auto space-y-2.5">
            {events.length === 0 ? (
              <p className="text-sm rounded-lg border border-dashed p-6 text-center" style={{ borderColor: 'var(--snx-border)', color: 'var(--snx-text-muted)' }}>
                No sound events recorded yet. Start the sound listener to log visual notifications here.
              </p>
            ) : (
              events.map((evt) => (
                <div
                  key={evt.id}
                  className="rounded-lg border p-3 text-sm"
                  style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span>{evt.type}</span>
                    <span className="text-xs font-normal" style={{ color: 'var(--snx-text-muted)' }}>{evt.timestamp}</span>
                  </div>
                  <p className="text-xs mt-1" style={{ color: 'var(--snx-text-soft)' }}>
                    {evt.message} ({evt.frequencyHz} Hz · {evt.levelDb} dBFS)
                  </p>
                </div>
              ))
            )}
          </div>
        </Panel>
      </div>
    </ModuleShell>
  );
};
