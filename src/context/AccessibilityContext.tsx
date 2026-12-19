import React, { createContext, useContext, useEffect, useState, useCallback } from 'react';
import {
  DEFAULT_PREFERENCES,
  type AccessibilityPreferences,
  type ServerStatus,
} from '../types/sonnixx';
import { clearAllLocalData, loadPreferences, savePreferences } from '../lib/storage';
import { fetchServerStatus } from '../lib/ai';

interface AccessibilityContextValue {
  prefs: AccessibilityPreferences;
  updatePrefs: (patch: Partial<AccessibilityPreferences>) => void;
  resetPrefs: () => void;
  clearEverything: () => Promise<void>;
  serverStatus: ServerStatus | null;
  refreshStatus: () => Promise<void>;
}

const AccessibilityContext = createContext<AccessibilityContextValue | null>(null);

export const AccessibilityProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [prefs, setPrefs] = useState<AccessibilityPreferences>(() => loadPreferences());
  const [serverStatus, setServerStatus] = useState<ServerStatus | null>(null);

  // Apply live accessibility preferences directly to <html> CSS variables
  useEffect(() => {
    const root = document.documentElement;
    root.style.setProperty('--snx-font-scale', String(prefs.fontScale));
    root.style.setProperty('--snx-letter-spacing', `${prefs.letterSpacing}em`);
    root.style.setProperty('--snx-line-height', String(prefs.lineHeight));
    root.style.setProperty('--snx-accent', prefs.accentColor);
    root.style.setProperty('--snx-caption-size', `${prefs.captionSize}px`);
    root.style.setProperty('--snx-caption-bg', prefs.captionBg);
    root.style.setProperty('--snx-caption-fg', prefs.captionFg);
    root.setAttribute('data-contrast', prefs.contrastMode);
    root.setAttribute('data-reduced-motion', String(prefs.reducedMotion));
    root.setAttribute('data-focus-strong', String(prefs.strongFocus));
    savePreferences(prefs);
  }, [prefs]);

  const refreshStatus = useCallback(async () => {
    try {
      const status = await fetchServerStatus();
      setServerStatus(status);
    } catch {
      setServerStatus(null);
    }
  }, []);

  useEffect(() => {
    refreshStatus();
  }, [refreshStatus]);

  const updatePrefs = useCallback((patch: Partial<AccessibilityPreferences>) => {
    setPrefs((prev) => ({ ...prev, ...patch }));
  }, []);

  const resetPrefs = useCallback(() => {
    setPrefs(DEFAULT_PREFERENCES);
  }, []);

  const clearEverything = useCallback(async () => {
    await clearAllLocalData();
    setPrefs(DEFAULT_PREFERENCES);
  }, []);

  return (
    <AccessibilityContext.Provider
      value={{
        prefs,
        updatePrefs,
        resetPrefs,
        clearEverything,
        serverStatus,
        refreshStatus,
      }}
    >
      {children}
    </AccessibilityContext.Provider>
  );
};

export function useAccessibility(): AccessibilityContextValue {
  const ctx = useContext(AccessibilityContext);
  if (!ctx) throw new Error('useAccessibility must be used inside AccessibilityProvider');
  return ctx;
}
