import type { AppSettings, HistoryEntry } from '../types';

const SETTINGS_KEY = 'infinitycalc_settings_v1';
const HISTORY_KEY = 'infinitycalc_history_v1';
const SCORES_KEY = 'infinitycalc_scores_v1';

export interface HighScores {
  brickBreaker: number;
  game2048: number;
  mathArcade: number;
}

export const DEFAULT_SETTINGS: AppSettings = {
  theme: 'obsidian',
  proUnlocked: false,
  demoProMode: false,
  itchLicenseKey: '',
  utrReference: '',
  angleMode: 'RAD',
  precision: 100,
  muted: false,
  haptics: true,
  editionOverride: 'auto',
  byok: {
    activeProvider: 'gemini',
    keys: {
      gemini: '',
      openai: '',
      openrouter: '',
    },
    models: {
      gemini: 'gemini-2.5-flash',
      openai: 'gpt-4o-mini',
      openrouter: 'openrouter/free',
    },
  },
  personalization: {
    wallpaper: 'solid',
    customWallpaperDataUrl: '',
    wallpaperDim: 45,
    surfaceBlur: 10,
    iconId: 'classic',
    keyShape: 'rounded',
    accentOverride: '',
    fontStyle: 'modern',
    keyDensity: 'comfortable',
    soundPack: 'soft',
    displayName: 'Guest',
    statusBio: 'Zero-timeout big-number explorer',
  },
};

export function loadSettings(): AppSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY);
    if (!raw) return structuredClone(DEFAULT_SETTINGS);
    const parsed = JSON.parse(raw) as Partial<AppSettings>;
    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
      byok: {
        ...DEFAULT_SETTINGS.byok,
        ...(parsed.byok ?? {}),
        keys: {
          ...DEFAULT_SETTINGS.byok.keys,
          ...(parsed.byok?.keys ?? {}),
        },
        models: {
          ...DEFAULT_SETTINGS.byok.models,
          ...(parsed.byok?.models ?? {}),
        },
      },
      personalization: {
        ...DEFAULT_SETTINGS.personalization,
        ...(parsed.personalization ?? {}),
      },
    };
  } catch {
    return structuredClone(DEFAULT_SETTINGS);
  }
}

export function saveSettings(settings: AppSettings): void {
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Storage quota or restricted context
  }
}

export function loadHistory(): HistoryEntry[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryEntry[];
    return Array.isArray(parsed) ? parsed.slice(0, 30) : [];
  } catch {
    return [];
  }
}

export function saveHistory(entries: HistoryEntry[]): void {
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(entries.slice(0, 30)));
  } catch {
    // Ignore storage errors
  }
}

export function loadHighScores(): HighScores {
  try {
    const raw = localStorage.getItem(SCORES_KEY);
    if (!raw) return { brickBreaker: 0, game2048: 0, mathArcade: 0 };
    const p = JSON.parse(raw) as Partial<HighScores>;
    return {
      brickBreaker: Number(p.brickBreaker) || 0,
      game2048: Number(p.game2048) || 0,
      mathArcade: Number(p.mathArcade) || 0,
    };
  } catch {
    return { brickBreaker: 0, game2048: 0, mathArcade: 0 };
  }
}

export function saveHighScore(game: keyof HighScores, score: number): HighScores {
  const current = loadHighScores();
  if (score > current[game]) {
    current[game] = score;
    try {
      localStorage.setItem(SCORES_KEY, JSON.stringify(current));
    } catch {
      // Ignore storage errors
    }
  }
  return current;
}
