export type AppTab = 'calculator' | 'math-lab' | 'ai-solver' | 'fun-zone' | 'rewards' | 'workspace' | 'settings';

export type CalcMode = 'standard' | 'scientific';

export type MathLabToolId = 'graphing' | 'equations' | 'matrices' | 'fractions' | 'statistics' | 'units';

export type ThemeId = 'obsidian' | 'daylight' | 'gold' | 'matrix' | 'casio';

export type AIProviderId = 'gemini' | 'openai' | 'openrouter';

export type PlatformEditionId =
  | 'web'
  | 'google-play'
  | 'apple-store'
  | 'itch'
  | 'microsoft-store'
  | 'console-switch'
  | 'console-xbox'
  | 'console-ps';

export interface CalcResult {
  id: string;
  expression: string;
  previewStart: string;
  previewEnd: string;
  totalDigits: number;
  isTruncated: boolean;
  isExact: boolean;
  isScientificTower: boolean;
  exponentEstimate: number;
  elapsedMs: number;
  method: string;
  note?: string;
  timestamp: number;
  hasFullText: boolean;
  fullTextLength: number;
  byteSize: number;
}

export interface HistoryEntry {
  id: string;
  expression: string;
  previewStart: string;
  totalDigits: number;
  elapsedMs: number;
  method: string;
  exponentEstimate: number;
  timestamp: number;
  pinned?: boolean;
}

export type ResultSubTab = 'digits' | 'analysis' | 'bases';

export interface DigitAnalysis {
  counts: number[]; // index 0..9
  percentages: number[]; // 0..100
  totalDigits: number;
  leadingDigit: number;
  trailingZeros: number;
  digitSum: number;
  digitalRoot: number;
  evenCount: number;
  oddCount: number;
  mostFrequentDigit: number;
  leastFrequentDigit: number;
  benfordExpectedPct: number[]; // index 0 (0) .. 9
}

export interface DigitSearchMatch {
  position: number; // 1-based digit index
  rawIndex: number;
  before: string;
  match: string;
  after: string;
}

export interface DigitSearchResult {
  query: string;
  totalFound: number;
  capped: boolean;
  matches: DigitSearchMatch[];
}

export interface BaseConversions {
  ok: boolean;
  reason?: string;
  negative?: boolean;
  decimal?: string;
  binary?: string;
  octal?: string;
  hex?: string;
  base64?: string;
  bitLength?: number;
}

export interface WorkerProgressMessage {
  type: 'progress';
  jobId: string;
  phase: string;
  percent?: number;
  testedCount?: number;
}

export interface WorkerCalcDoneMessage {
  type: 'calc-done';
  jobId: string;
  result: CalcResult;
  fullText: string;
}

export interface WorkerPrimeDoneMessage {
  type: 'prime-done';
  jobId: string;
  prime: string;
  digits: number;
  tested: number;
  elapsedMs: number;
}

export interface WorkerPiSearchDoneMessage {
  type: 'pi-search-done';
  jobId: string;
  totalPiDigits: number;
  elapsedMs: number;
  matches: PiMatch[];
}

export interface WorkerErrorMessage {
  type: 'error';
  jobId: string;
  message: string;
}

export type WorkerResponseMessage =
  | WorkerProgressMessage
  | WorkerCalcDoneMessage
  | WorkerPrimeDoneMessage
  | WorkerPiSearchDoneMessage
  | WorkerErrorMessage;

export interface PiMatch {
  label: string;
  query: string;
  position: number; // 1-based position in fractional digits of Pi (first '1' after '3.' is 1)
  snippetBefore: string;
  snippetAfter: string;
}

export interface ThemeConfig {
  id: ThemeId;
  name: string;
  subtitle: string;
  isPro: boolean;
  swatchBg: string;
  swatchSurface: string;
  swatchAccent: string;
}

export interface AIProviderConfig {
  id: AIProviderId;
  name: string;
  defaultModel: string;
  models: string[];
  keyUrl: string;
  keyUrlLabel: string;
  placeholder: string;
  hint: string;
}

export interface BYOKSettings {
  activeProvider: AIProviderId;
  keys: Record<AIProviderId, string>;
  models: Record<AIProviderId, string>;
}

export interface PlatformEditionConfig {
  id: PlatformEditionId;
  name: string;
  shortName: string;
  storeName: string;
  category: 'web' | 'mobile' | 'desktop' | 'console';
  allowsExternalUPI: boolean;
  allowsItchKeyUnlock: boolean;
  bridgeLabel: string;
  bridgeHint: string;
  policyNote: string;
  priceLabel: string;
  isConsole: boolean;
  gamepadPrompts?: {
    confirm: string;
    back: string;
    tabPrev: string;
    tabNext: string;
  };
}

export interface AISolverOutput {
  formula: string;
  explanation: string;
  steps: string[];
  summary: string;
  provider: string;
  model: string;
}

export type WallpaperId =
  | 'solid'
  | 'dots'
  | 'graph'
  | 'math-doodles'
  | 'aurora'
  | 'starfield'
  | 'blueprint'
  | 'emerald-lattice'
  | 'warm-paper'
  | 'custom';

export type AppIconId = 'classic' | 'gold-emblem' | 'neon-prism' | 'retro-lcd' | 'emerald-crest' | 'apex-cube';

export type KeyShapeId = 'rounded' | 'pill' | 'sharp' | 'glass';

export type FontStyleId = 'modern' | 'editorial' | 'terminal' | 'soft';

export type KeyDensityId = 'compact' | 'comfortable' | 'xl';

export type SoundPackId = 'soft' | 'mechanical' | 'casio' | 'bubble' | 'silent';

export interface PersonalizationSettings {
  wallpaper: WallpaperId;
  customWallpaperDataUrl: string;
  wallpaperDim: number; // 0..85 (%)
  surfaceBlur: number; // 0..20 (px)
  iconId: AppIconId;
  keyShape: KeyShapeId;
  accentOverride: string; // '' = theme default, or #rrggbb
  fontStyle: FontStyleId;
  keyDensity: KeyDensityId;
  soundPack: SoundPackId;
  displayName: string;
  statusBio: string;
}

export interface ServerPublicConfig {
  apexNovaAiUrl: string;
  founderEmailHint: string;
  founderCodeFromEnv: boolean;
  founderClaimed: boolean;
  upiId: string;
  upiFromEnv: boolean;
  announcement: string;
  serverAI: {
    available: boolean;
    provider: 'gemini' | 'openai' | 'openrouter' | 'none';
    label: string;
  };
  secretsStatus: {
    hasGeminiKey: boolean;
    hasOpenAIKey: boolean;
    hasOpenRouterKey: boolean;
    hasGuestKey: boolean;
    hasFounderCode: boolean;
    hasFounderEmail: boolean;
    hasUpiId: boolean;
  };
}

export interface FounderStatus {
  email: string;
  upiId: string;
  totalGuestAiRequests: number;
  activeFounderSessions: number;
  announcement: string;
  promoCodes: Array<{ code: string; note: string; createdAt: number; used: boolean }>;
  secrets: Array<{ name: string; set: boolean; purpose: string }>;
}

export interface AIChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  suggestedFormulas?: string[];
  provider?: string;
  timestamp: number;
}

export type AISolverMode = 'translate' | 'chat' | 'explain';

export interface AppSettings {
  theme: ThemeId;
  proUnlocked: boolean;
  demoProMode: boolean;
  itchLicenseKey: string;
  utrReference: string;
  angleMode: 'RAD' | 'DEG';
  calcMode?: CalcMode;
  memoryValue?: string;
  precision: number;
  muted: boolean;
  haptics: boolean;
  editionOverride: PlatformEditionId | 'auto';
  byok: BYOKSettings;
  personalization: PersonalizationSettings;
}

export type WaitGameId = 'brick-breaker' | '2048';
export type FunZoneToolId = 'cosmic-scale' | 'prime-hunter' | 'birthday-pi' | 'math-arcade';

export interface CosmicQuantity {
  id: string;
  label: string;
  description: string;
  exponent: number; // log10 value
  display: string;
}
