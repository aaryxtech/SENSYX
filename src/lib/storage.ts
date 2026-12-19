import {
  DEFAULT_PREFERENCES,
  type AccessibilityPreferences,
  type HistoryEntry,
  type QuickMessageCard,
  type SoundAlertEvent,
} from '../types/sonnixx';

const KEYS = {
  prefs: 'sonnixx_prefs_v1',
  history: 'sonnixx_history_v1',
  quickCards: 'sonnixx_quick_cards_v1',
  alerts: 'sonnixx_alert_events_v1',
  alertPrefs: 'sonnixx_alert_prefs_v1',
};

export const DEFAULT_QUICK_CARDS: QuickMessageCard[] = [
  { id: 'qc-1', label: 'Please repeat', text: 'Could you please repeat that a little slower?' },
  { id: 'qc-2', label: 'Type it out', text: 'I use captions. Could you write that down or speak clearly toward the screen?' },
  { id: 'qc-3', label: 'Yes, understood', text: 'Yes, I understood. Thank you!' },
  { id: 'qc-4', label: 'One moment', text: 'One moment please, I am reading and preparing my reply.' },
  { id: 'qc-5', label: 'Need directions', text: 'Could you help point me toward the entrance or desk?' },
  { id: 'qc-6', label: 'Thank you', text: 'Thank you very much for your patience and help.' },
];

export interface AlertPreferences {
  sensitivity: number; // 0.04 - 0.35 RMS threshold
  flashScreen: boolean;
  vibrate: boolean;
  enabledTypes: {
    highPitch: boolean; // alarms / bells / whistles
    suddenLoud: boolean; // knocks / claps / horns
    sustainedTone: boolean; // ringtones / beeps
    voiceActivity: boolean; // nearby speaking
  };
}

export const DEFAULT_ALERT_PREFS: AlertPreferences = {
  sensitivity: 0.11,
  flashScreen: true,
  vibrate: true,
  enabledTypes: {
    highPitch: true,
    suddenLoud: true,
    sustainedTone: true,
    voiceActivity: true,
  },
};

function safeReadJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function safeWriteJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function loadPreferences(): AccessibilityPreferences {
  const stored = safeReadJson<Partial<AccessibilityPreferences>>(KEYS.prefs, {});
  return { ...DEFAULT_PREFERENCES, ...stored };
}

export function savePreferences(prefs: AccessibilityPreferences): void {
  safeWriteJson(KEYS.prefs, prefs);
}

export function loadHistory(): HistoryEntry[] {
  return safeReadJson<HistoryEntry[]>(KEYS.history, []);
}

export function addHistoryEntry(entry: Omit<HistoryEntry, 'id' | 'createdAt'>): HistoryEntry[] {
  const current = loadHistory();
  const next: HistoryEntry[] = [
    {
      ...entry,
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      createdAt: new Date().toISOString(),
    },
    ...current,
  ].slice(0, 40);
  safeWriteJson(KEYS.history, next);
  return next;
}

export function loadQuickCards(): QuickMessageCard[] {
  const stored = safeReadJson<QuickMessageCard[]>(KEYS.quickCards, []);
  return stored.length > 0 ? stored : DEFAULT_QUICK_CARDS;
}

export function saveQuickCards(cards: QuickMessageCard[]): void {
  safeWriteJson(KEYS.quickCards, cards);
}

export function loadAlertEvents(): SoundAlertEvent[] {
  return safeReadJson<SoundAlertEvent[]>(KEYS.alerts, []);
}

export function saveAlertEvents(events: SoundAlertEvent[]): void {
  safeWriteJson(KEYS.alerts, events.slice(0, 60));
}

export function loadAlertPrefs(): AlertPreferences {
  const stored = safeReadJson<Partial<AlertPreferences>>(KEYS.alertPrefs, {});
  return {
    ...DEFAULT_ALERT_PREFS,
    ...stored,
    enabledTypes: {
      ...DEFAULT_ALERT_PREFS.enabledTypes,
      ...(stored.enabledTypes || {}),
    },
  };
}

export function saveAlertPrefs(prefs: AlertPreferences): void {
  safeWriteJson(KEYS.alertPrefs, prefs);
}

// ---------------------------------------------------------------------------
// IndexedDB Store for Larger Local Files (PDFs, images, audio, notes)
// ---------------------------------------------------------------------------
const IDB_NAME = 'sonnixx_local_vault';
const IDB_VERSION = 1;
const STORE_NAME = 'files';

export interface StoredLocalFile {
  id: string;
  moduleId: string;
  name: string;
  mimeType: string;
  size: number;
  textPreview?: string;
  dataUrl?: string;
  createdAt: string;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(IDB_NAME, IDB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export async function saveLocalFile(item: Omit<StoredLocalFile, 'id' | 'createdAt'>): Promise<StoredLocalFile> {
  const record: StoredLocalFile = {
    ...item,
    id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    createdAt: new Date().toISOString(),
  };
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(record);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Gracefully skip if IndexedDB is blocked in private mode
  }
  return record;
}

export async function listLocalFiles(): Promise<StoredLocalFile[]> {
  try {
    const db = await openDb();
    const rows = await new Promise<StoredLocalFile[]>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const req = tx.objectStore(STORE_NAME).getAll();
      req.onsuccess = () => resolve((req.result as StoredLocalFile[]) || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  } catch {
    return [];
  }
}

export async function deleteLocalFile(id: string): Promise<void> {
  try {
    const db = await openDb();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  } catch {
    // Ignore errors
  }
}

export async function clearAllLocalData(): Promise<void> {
  try {
    Object.values(KEYS).forEach((k) => window.localStorage.removeItem(k));
  } catch {
    // ignore
  }
  try {
    await new Promise<void>((resolve) => {
      const req = indexedDB.deleteDatabase(IDB_NAME);
      req.onsuccess = () => resolve();
      req.onerror = () => resolve();
      req.onblocked = () => resolve();
    });
  } catch {
    // ignore
  }
}

export function getLocalStorageStats(): { keysCount: number; approxBytes: number } {
  let approxBytes = 0;
  let keysCount = 0;
  try {
    for (const key of Object.values(KEYS)) {
      const val = window.localStorage.getItem(key);
      if (val !== null) {
        keysCount++;
        approxBytes += val.length * 2;
      }
    }
  } catch {
    // ignore
  }
  return { keysCount, approxBytes };
}
