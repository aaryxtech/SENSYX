import React, { useEffect, useState } from 'react';
import { RotateCcw, Trash2, CheckCircle2 } from 'lucide-react';
import {
  ModuleShell,
  Panel,
  PrimaryButton,
  SecondaryButton,
  type NavigateFn,
} from '../components/ModuleUI';
import { useAccessibility } from '../context/AccessibilityContext';
import { LANGUAGES, type ContrastMode } from '../types/sonnixx';
import {
  deleteLocalFile,
  getLocalStorageStats,
  listLocalFiles,
  loadHistory,
  type StoredLocalFile,
} from '../lib/storage';
import { formatBytes } from '../lib/files';

export const ControlsModule: React.FC<{ onNavigate: NavigateFn }> = ({ onNavigate }) => {
  const { prefs, updatePrefs, resetPrefs, clearEverything, serverStatus } = useAccessibility();
  const [files, setFiles] = useState<StoredLocalFile[]>([]);
  const [historyCount, setHistoryCount] = useState(0);
  const [storageInfo, setStorageInfo] = useState({ keysCount: 0, approxBytes: 0 });
  const [clearedMsg, setClearedMsg] = useState('');

  const refreshLocalStats = async () => {
    setFiles(await listLocalFiles());
    setHistoryCount(loadHistory().length);
    setStorageInfo(getLocalStorageStats());
  };

  useEffect(() => {
    refreshLocalStats();
  }, [prefs]);

  const handleClearAll = async () => {
    await clearEverything();
    setClearedMsg('All local preferences, history, and IndexedDB files have been cleared.');
    await refreshLocalStats();
    setTimeout(() => setClearedMsg(''), 3500);
  };

  return (
    <ModuleShell
      title="Accessibility Controls & Settings"
      subtitle="Customize font sizes, contrast modes, colors, motion, spacing, captions, reading fonts, and manage locally stored data. Changes apply instantly and persist on refresh."
      categoryLabel="Visual & Hearing Accessibility"
      category="both"
      onBack={() => onNavigate('home')}
    >
      <div className="space-y-6">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Visual & Typography */}
          <Panel className="space-y-5">
            <h2 className="snx-heading-font text-lg font-bold">Display & visual preferences</h2>

            <div className="space-y-2">
              <span className="text-sm font-semibold block">Contrast & colour theme</span>
              <div className="grid grid-cols-2 gap-2.5">
                {(
                  [
                    ['cream', 'SONNIXX Cream'],
                    ['high', 'High Contrast Light'],
                    ['dark', 'Dark Mode'],
                    ['yellow-black', 'Yellow on Black'],
                  ] as Array<[ContrastMode, string]>
                ).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => updatePrefs({ contrastMode: mode })}
                    className="rounded-lg border px-3 py-2.5 text-sm font-semibold cursor-pointer text-left"
                    style={{
                      backgroundColor: prefs.contrastMode === mode ? 'var(--snx-accent)' : 'var(--snx-bg)',
                      borderColor: prefs.contrastMode === mode ? 'var(--snx-accent)' : 'var(--snx-border)',
                      color: prefs.contrastMode === mode ? '#fff' : 'var(--snx-text)',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <label className="block text-sm font-semibold space-y-1">
              <span>Global font size ({Math.round(prefs.fontScale * 100)}%)</span>
              <input
                type="range"
                min={0.85}
                max={1.45}
                step={0.05}
                value={prefs.fontScale}
                onChange={(e) => updatePrefs({ fontScale: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>

            <label className="block text-sm font-semibold space-y-1">
              <span>Letter spacing ({prefs.letterSpacing.toFixed(2)}em)</span>
              <input
                type="range"
                min={0}
                max={0.12}
                step={0.01}
                value={prefs.letterSpacing}
                onChange={(e) => updatePrefs({ letterSpacing: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>

            <label className="block text-sm font-semibold space-y-1">
              <span>Line height ({prefs.lineHeight.toFixed(1)})</span>
              <input
                type="range"
                min={1.3}
                max={2.0}
                step={0.1}
                value={prefs.lineHeight}
                onChange={(e) => updatePrefs({ lineHeight: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>

            <div className="space-y-2">
              <span className="text-sm font-semibold block">Accent colour</span>
              <div className="flex flex-wrap gap-2.5">
                {['#ef6437', '#2563eb', '#15803d', '#9333ea', '#b45309', '#141413'].map((hex) => (
                  <button
                    key={hex}
                    type="button"
                    onClick={() => updatePrefs({ accentColor: hex })}
                    aria-label={`Set accent color ${hex}`}
                    className="w-8 h-8 rounded-full border-2 cursor-pointer"
                    style={{
                      backgroundColor: hex,
                      borderColor: prefs.accentColor === hex ? '#141413' : 'transparent',
                      boxShadow: prefs.accentColor === hex ? '0 0 0 2px #fff inset' : 'none',
                    }}
                  />
                ))}
              </div>
            </div>

            <div className="space-y-2 pt-2">
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.reducedMotion}
                  onChange={(e) => updatePrefs({ reducedMotion: e.target.checked })}
                  className="accent-[#ef6437]"
                />
                Reduce animations and motion
              </label>
              <label className="flex items-center gap-2.5 text-sm cursor-pointer">
                <input
                  type="checkbox"
                  checked={prefs.strongFocus}
                  onChange={(e) => updatePrefs({ strongFocus: e.target.checked })}
                  className="accent-[#ef6437]"
                />
                Enhanced keyboard focus indicators
              </label>
            </div>
          </Panel>

          {/* Caption, Reading & Language */}
          <Panel className="space-y-5">
            <h2 className="snx-heading-font text-lg font-bold">Captions, reading & speech</h2>

            <label className="block text-sm font-semibold space-y-1">
              <span>Caption text size ({prefs.captionSize}px)</span>
              <input
                type="range"
                min={14}
                max={40}
                value={prefs.captionSize}
                onChange={(e) => updatePrefs({ captionSize: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>

            <div
              className="rounded-lg p-3.5 text-center"
              style={{
                backgroundColor: prefs.captionBg,
                color: prefs.captionFg,
                fontSize: `${Math.min(28, prefs.captionSize)}px`,
              }}
            >
              Live caption preview
            </div>

            <div className="flex flex-wrap gap-2">
              {[
                { bg: '#141413', fg: '#ffffff', label: 'Dark captions' },
                { bg: '#000000', fg: '#ffe600', label: 'Yellow/Black' },
                { bg: '#ffffff', fg: '#141413', label: 'Light captions' },
              ].map((p) => (
                <SecondaryButton
                  key={p.label}
                  onClick={() => updatePrefs({ captionBg: p.bg, captionFg: p.fg })}
                  className="text-xs py-1.5"
                >
                  {p.label}
                </SecondaryButton>
              ))}
            </div>

            <label className="block text-sm font-semibold space-y-1.5">
              Preferred language
              <select
                value={prefs.preferredLanguage}
                onChange={(e) => updatePrefs({ preferredLanguage: e.target.value })}
                className="w-full rounded-lg border px-3 py-2 text-sm font-normal"
                style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)', color: 'var(--snx-text)' }}
              >
                {LANGUAGES.map((l) => (
                  <option key={l.code} value={l.code}>
                    {l.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-sm font-semibold space-y-1">
              <span>Default speech speed ({prefs.speechRate.toFixed(1)}x)</span>
              <input
                type="range"
                min={0.5}
                max={2}
                step={0.1}
                value={prefs.speechRate}
                onChange={(e) => updatePrefs({ speechRate: Number(e.target.value) })}
                className="w-full accent-[#ef6437]"
              />
            </label>

            <div className="pt-2 border-t flex flex-wrap gap-2" style={{ borderColor: 'var(--snx-divider)' }}>
              <SecondaryButton onClick={resetPrefs}>
                <RotateCcw className="w-4 h-4" />
                Reset visual defaults
              </SecondaryButton>
            </div>

            <div className="rounded-lg border p-3.5 text-xs space-y-1" style={{ backgroundColor: 'var(--snx-bg)', borderColor: 'var(--snx-border)' }}>
              <div className="font-semibold">Server AI engine</div>
              <div style={{ color: 'var(--snx-text-soft)' }}>
                Provider: OpenRouter (server-side proxy <code className="font-mono">/api/openrouter</code>)
              </div>
              <div style={{ color: 'var(--snx-text-soft)' }}>
                Status:{' '}
                {serverStatus?.aiConfigured ? (
                  <span className="text-green-700 font-semibold">Configured</span>
                ) : (
                  <span className="text-amber-700 font-semibold">OPENROUTER_API_KEY not set</span>
                )}
              </div>
            </div>
          </Panel>
        </div>

        {/* LocalStorage & IndexedDB Privacy Panel */}
        <Panel className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="snx-heading-font text-lg font-bold">Local storage & privacy</h2>
              <p className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                No accounts, login, or cloud databases. Preferences stay in localStorage ({formatBytes(storageInfo.approxBytes)}, {historyCount} history items) and larger files stay in IndexedDB ({files.length} files).
              </p>
            </div>
            <PrimaryButton onClick={handleClearAll}>
              <Trash2 className="w-4 h-4" />
              Clear all local data
            </PrimaryButton>
          </div>

          {clearedMsg && (
            <div className="flex items-center gap-2 text-sm text-green-700">
              <CheckCircle2 className="w-4 h-4" />
              {clearedMsg}
            </div>
          )}

          {files.length > 0 && (
            <ul className="divide-y rounded-lg border" style={{ borderColor: 'var(--snx-border)' }}>
              {files.slice(0, 12).map((f) => (
                <li key={f.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                  <div className="min-w-0">
                    <div className="font-medium truncate">{f.name}</div>
                    <div className="text-xs" style={{ color: 'var(--snx-text-muted)' }}>
                      {f.moduleId} · {formatBytes(f.size)}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await deleteLocalFile(f.id);
                      refreshLocalStats();
                    }}
                    className="text-xs underline cursor-pointer shrink-0"
                  >
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </Panel>
      </div>
    </ModuleShell>
  );
};
