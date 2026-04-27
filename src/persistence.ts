const SETTINGS_KEY = 'calm-collapse:settings';
const PROGRESS_KEY = 'calm-collapse:progress';

export interface PersistedSettings {
  soundEnabled: boolean;
  reducedMotion: boolean;
  autoAdvance: boolean;
  showEventFeed: boolean;
  showDebugPanel: boolean;
}

export interface PersistedProgress {
  completedLevelIds: string[];
  currentLevelId: string | null;
}

const tryParse = <T>(json: string | null, fallback: T): T => {
  if (!json) return fallback;
  try {
    return JSON.parse(json) as T;
  } catch {
    return fallback;
  }
};

const storage = typeof window !== 'undefined' ? window.localStorage : null;

const read = (key: string): string | null => {
  try {
    return storage?.getItem(key) ?? null;
  } catch {
    return null;
  }
};

const write = (key: string, value: string): void => {
  try {
    storage?.setItem(key, value);
  } catch {
    // quota exceeded — silently ignore
  }
};

export const loadSettings = (
  defaults: PersistedSettings,
): PersistedSettings => {
  const stored = tryParse<Partial<PersistedSettings>>(read(SETTINGS_KEY), {});
  return {
    soundEnabled: stored.soundEnabled ?? defaults.soundEnabled,
    reducedMotion: stored.reducedMotion ?? defaults.reducedMotion,
    autoAdvance: stored.autoAdvance ?? defaults.autoAdvance,
    showEventFeed: stored.showEventFeed ?? defaults.showEventFeed,
    showDebugPanel: stored.showDebugPanel ?? defaults.showDebugPanel,
  };
};

export const saveSettings = (settings: PersistedSettings): void => {
  write(SETTINGS_KEY, JSON.stringify(settings));
};

const PROGRESS_DEFAULTS: PersistedProgress = {
  completedLevelIds: [],
  currentLevelId: null,
};

export const loadProgress = (): PersistedProgress => {
  const raw = tryParse<Partial<PersistedProgress>>(read(PROGRESS_KEY), {});
  return {
    completedLevelIds: Array.isArray(raw.completedLevelIds)
      ? raw.completedLevelIds.filter(
          (id): id is string => typeof id === 'string',
        )
      : [],
    currentLevelId:
      typeof raw.currentLevelId === 'string' ? raw.currentLevelId : null,
  };
};

export const saveProgress = (progress: PersistedProgress): void => {
  write(PROGRESS_KEY, JSON.stringify(progress));
};

export const clearProgress = (): void => {
  try {
    storage?.removeItem(SETTINGS_KEY);
    storage?.removeItem(PROGRESS_KEY);
  } catch {
    // ignore
  }
};
