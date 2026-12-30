import {
  AI_PROVIDERS,
  APEXNOVA_AI_URL,
  APEXNOVA_APPS,
  APP_NAME,
  DEFAULT_FOUNDER_EMAIL,
  PRO_PRICE_INR,
  STUDIO_NAME,
  UPI_AMOUNT_INR,
} from './constants';
import Decimal from 'decimal.js';
import type {
  AIChatMessage,
  AIProviderId,
  AISolverMode,
  AISolverOutput,
  AppSettings,
  AppTab,
  CalcMode,
  CalcResult,
  FounderStatus,
  FunZoneToolId,
  HistoryEntry,
  MathLabToolId,
  PiMatch,
  PlatformEditionId,
  ResultSubTab,
  ServerPublicConfig,
  ThemeId,
  WaitGameId,
  WorkerResponseMessage,
} from './types';
import {
  loadHistory,
  loadSettings,
  saveHistory,
  saveSettings,
} from './utils/storage';
import {
  detectPlatformEdition,
  GamepadNavigator,
  getEditionConfig,
} from './utils/platform';
import {
  solveMathWordProblem,
  testBYOKConnection,
} from './utils/aiSolver';
import { translateOfflineMath } from './utils/offlineMathTranslator';
import { shareOrDownloadStatsCard } from './utils/shareCard';
import { pwa, type PWAState } from './utils/pwa';
import {
  escapeHtml,
  formatDigitCount,
  formatElapsedClock,
} from './utils/format';
import { sound } from './utils/audio';
import { applyPersonalization, renderAppIconHtml } from './utils/personalization';
import {
  chatViaServerAI,
  claimOrLoginFounder,
  declineRewardRequest,
  fetchFounderAnalytics,
  fetchFounderLedger,
  fetchFounderStatus,
  fetchRewardsCatalog,
  fetchRewardsEntitlements,
  fetchRewardsHistory,
  fetchServerConfig,
  founderAddSubscriber,
  founderCreatePromo,
  founderDeleteSubscriber,
  founderTestServerAI,
  founderUpdateAnnouncement,
  founderUpdateSubscriber,
  isFounderAuthenticated,
  logoutFounder,
  recordCheckoutSubscription,
  solveViaServerAI,
  startRewardRequest,
  type FounderAnalyticsPayload,
  type RevenueLedger,
} from './utils/serverApi';
import { icons } from './components/icons';
import { renderCalculatorView } from './components/calculatorView';
import { destroyFunZoneGames, renderFunZoneView } from './components/funZoneView';
import { renderAISolverView } from './components/aiSolverView';
import { renderSettingsView } from './components/settingsView';
import { renderFounderView } from './components/founderView';
import { openPersonalizeModal } from './components/personalizeView';
import {
  openAboutModal,
  openUpgradeModal,
  openWaitGameDrawer,
} from './components/modals';
import { openAccountModal } from './components/accountModal';
import { renderWorkspaceView } from './components/workspaceView';
import { renderMathLabView, type MathLabState } from './components/mathLabView';
import { renderRewardsView } from './components/rewardsView';
import { renderConsentBanner } from './components/consentBanner';
import {
  REWARD_CATALOG,
  type RewardCategory,
  type RewardDefinition,
  type RewardEntitlement,
  type RewardHistoryEntry,
} from './rewards/catalog';
import { trackAnalyticsEvent } from './utils/analytics';
import { clearWorkspaceToken, syncCalcToSql } from './utils/workspace';
import type { User } from 'firebase/auth';
import {
  deleteCloudAccountData,
  ensureUserProfile,
  loadCloudAccountData,
  saveCalculationToCloud,
  signInWithGoogle,
  signOutUser,
  subscribeAuth,
  syncPreferencesToCloud,
} from './firebase';

const TABS: Array<{ id: AppTab; label: string; icon: string }> = [
  { id: 'calculator', label: 'Calculator', icon: icons.calculator },
  { id: 'math-lab', label: 'Math Lab', icon: icons.lab },
  { id: 'ai-solver', label: 'AI Assistant', icon: icons.sparkles },
  { id: 'fun-zone', label: 'Fun Zone', icon: icons.gamepad },
  { id: 'rewards', label: 'Rewards', icon: icons.gift },
  { id: 'workspace', label: 'Workspace', icon: icons.workspace },
  { id: 'settings', label: 'Settings', icon: icons.settings },
];

const MOBILE_PRIMARY_TABS: Array<{ id: AppTab; label: string; icon: string }> = [
  { id: 'calculator', label: 'Calc', icon: icons.calculator },
  { id: 'math-lab', label: 'Math Lab', icon: icons.lab },
  { id: 'ai-solver', label: 'AI', icon: icons.sparkles },
  { id: 'rewards', label: 'Rewards', icon: icons.gift },
];

class InfinityCalcApp {
  private root: HTMLElement;
  private settings: AppSettings;
  private history: HistoryEntry[];
  private detectedEditionId: PlatformEditionId;
  private activeTab: AppTab = 'calculator';
  private pwaState: PWAState;

  // Calculator state
  private expression = '2^1000';
  private calcRunning = false;
  private calcJobId: string | null = null;
  private calcStartedAt = 0;
  private calcElapsedMs = 0;
  private calcPhase = '';
  private calcPercent = 0;
  private calcResult: CalcResult | null = null;
  private calcFullText = '';
  private ansValue = '';
  private calcMode: CalcMode = 'scientific';
  private memoryValue = '';
  private calcError: string | null = null;
  private resultSubTab: ResultSubTab = 'digits';
  private resultPage = 1;
  private searchQuery = '';
  private baseInput = '';

  // Math Lab state
  private mathLabState: MathLabState = {
    activeTool: 'graphing',
    isProOrFounder: false,
    graphMode: 'cartesian',
    fn1: 'sin(x)',
    fn2: '0.25*x^2 - 1',
    fn3: '',
    paramX: '4*sin(3*t)',
    paramY: '4*cos(2*t)',
    viewCenterX: 0,
    viewCenterY: 0,
    viewScale: 44,
  };

  // Rewards Centre state
  private rewardsCatalog: RewardDefinition[] = REWARD_CATALOG;
  private rewardsEntitlements: RewardEntitlement[] = [];
  private rewardsHistory: RewardHistoryEntry[] = [];
  private rewardsCategory: RewardCategory | 'all' = 'all';
  private rewardsProviderConfigured = false;
  private rewardsProviderName = 'Loading provider status...';
  private rewardsHonestyNote =
    'The supplied Google AdSense display script does not support rewarded web ads. Rewards require verified server-side callbacks.';
  private selectedReward: RewardDefinition | null = null;
  private rewardsBusy = false;
  private rewardsNotice: string | null = null;
  private rewardsError: string | null = null;
  private mobileMoreOpen = false;

  // Fun Zone state
  private funTool: FunZoneToolId = 'cosmic-scale';
  private cosmicExponent = 301;
  private cosmicLabel = '2^1000';
  private primeTargetDigits = 40;
  private primeStart = '';
  private primeRunning = false;
  private primeJobId: string | null = null;
  private primeStartedAt = 0;
  private primeElapsedMs = 0;
  private primePhase = '';
  private primeResult: { prime: string; digits: number; tested: number; elapsedMs: number } | null = null;
  private primeError: string | null = null;
  private piBirthDate = '2000-01-01';
  private piCustomDigits = '';
  private piDepth = 50000;
  private piRunning = false;
  private piJobId: string | null = null;
  private piStartedAt = 0;
  private piElapsedMs = 0;
  private piPhase = '';
  private piResult: { matches: PiMatch[]; totalPiDigits: number; elapsedMs: number } | null = null;
  private piError: string | null = null;

  // AI Solver & ApexNova AI Chat state
  private aiMode: AISolverMode = 'translate';
  private aiPrompt = '';
  private aiLoading = false;
  private aiOutput: AISolverOutput | null = null;
  private aiError: string | null = null;
  private aiChatMessages: AIChatMessage[] = [];
  private aiChatDraft = '';
  private aiChatLoading = false;
  private aiListening = false;

  // Server config & Founder Console state
  private serverConfig: ServerPublicConfig | null = null;
  private authUser: User | null = null;
  private lastCloudSyncText = 'Not synced yet';
  private showFounderConsole = false;
  private founderEmail = DEFAULT_FOUNDER_EMAIL;
  private founderLoading = false;
  private founderError: string | null = null;
  private founderMessage: string | null = null;
  private founderStatus: FounderStatus | null = null;
  private founderLedger: RevenueLedger | null = null;
  private founderAiTest: { ok: boolean; message: string } | null = null;
  private founderSearchQuery = '';
  private founderStatusFilter: 'all' | 'active' | 'pending' | 'revoked' = 'all';
  private founderSubTab: 'revenue' | 'analytics' = 'revenue';
  private founderAnalytics: FounderAnalyticsPayload | null = null;
  private founderAnalyticsRange: '7d' | '30d' | 'all' = '30d';

  // Settings drafts
  private byokShowKey = false;
  private byokDraftKey = '';
  private byokDraftModel = '';
  private byokTestStatus: { ok: boolean; message: string } | null = null;
  private byokTesting = false;

  // Worker, timers, overlays & gamepad
  private calcWorker: Worker | null = null;
  private funWorker: Worker | null = null;
  private tickTimer: number | null = null;
  private waitBannerShown = false;
  private drawerHandle: { updateStatus: () => void; close: () => void } | null = null;
  private gamepadNav = new GamepadNavigator();
  private gamepadName: string | null = null;
  private toastContainer!: HTMLElement;
  private waitBannerEl!: HTMLElement;
  private offlineBannerEl!: HTMLElement;
  private announcementBarEl!: HTMLElement;
  private mainEl!: HTMLElement;
  private headerEl!: HTMLElement;
  private bottomNavEl!: HTMLElement;
  private mobileMoreEl!: HTMLElement;
  private consentBannerEl!: HTMLElement;
  private consoleBarEl!: HTMLElement;

  constructor(root: HTMLElement) {
    this.root = root;
    pwa.init();
    this.pwaState = pwa.getState();
    pwa.subscribe((next) => {
      this.pwaState = next;
      this.renderChrome();
      if (this.activeTab === 'settings') this.render();
    });

    this.settings = loadSettings();
    this.calcMode = this.settings.calcMode || 'scientific';
    this.memoryValue = this.settings.memoryValue || '';
    this.history = loadHistory();
    this.detectedEditionId = detectPlatformEdition();
    sound.setMuted(this.settings.muted);
    sound.setHaptics(this.settings.haptics ?? true);
    sound.setSoundPack(this.settings.personalization.soundPack);
    this.syncByokDraft();
    this.applyTheme();
    this.buildShell();
    this.bindGlobalShortcuts();
    this.updateGamepadMode();
    this.startTimerLoop();
    this.render();
    trackAnalyticsEvent('page_view', { label: 'calculator' });
    void this.loadServerConfig();
    subscribeAuth((user) => {
      this.authUser = user;
      if (user && user.emailVerified) {
        void this.syncFromCloudOnSignIn(user);
      }
      this.renderChrome();
      if (this.activeTab === 'settings') this.render();
    });
    this.dismissLoader();
  }

  private async syncFromCloudOnSignIn(user: User) {
    try {
      await ensureUserProfile(user, this.settings);
      const cloud = await loadCloudAccountData(user);
      if (cloud.profile?.displayName) {
        this.settings.personalization.displayName = cloud.profile.displayName;
      }
      if (cloud.profile?.statusBio) {
        this.settings.personalization.statusBio = cloud.profile.statusBio;
      }
      if (cloud.preferences) {
        const pr = cloud.preferences;
        if (pr.theme) this.settings.theme = pr.theme;
        if (pr.angleMode) this.settings.angleMode = pr.angleMode;
        if (typeof pr.precision === 'number') this.settings.precision = pr.precision;
        if (typeof pr.muted === 'boolean') this.settings.muted = pr.muted;
        if (typeof pr.haptics === 'boolean') this.settings.haptics = pr.haptics;
        if (pr.wallpaper) this.settings.personalization.wallpaper = pr.wallpaper as AppSettings['personalization']['wallpaper'];
        if (typeof pr.wallpaperDim === 'number') this.settings.personalization.wallpaperDim = pr.wallpaperDim;
        if (typeof pr.surfaceBlur === 'number') this.settings.personalization.surfaceBlur = pr.surfaceBlur;
        if (pr.iconId) this.settings.personalization.iconId = pr.iconId as AppSettings['personalization']['iconId'];
        if (pr.keyShape) this.settings.personalization.keyShape = pr.keyShape as AppSettings['personalization']['keyShape'];
        if (typeof pr.accentOverride === 'string') this.settings.personalization.accentOverride = pr.accentOverride;
        if (pr.fontStyle) this.settings.personalization.fontStyle = pr.fontStyle as AppSettings['personalization']['fontStyle'];
        if (pr.keyDensity) this.settings.personalization.keyDensity = pr.keyDensity as AppSettings['personalization']['keyDensity'];
        if (pr.soundPack) this.settings.personalization.soundPack = pr.soundPack as AppSettings['personalization']['soundPack'];
        saveSettings(this.settings);
        this.applyTheme();
      }
      if (cloud.history.length > 0) {
        const byExpr = new Map<string, HistoryEntry>();
        for (const h of [...this.history, ...cloud.history]) {
          const prev = byExpr.get(h.expression);
          if (!prev || h.timestamp > prev.timestamp || (h.pinned && !prev.pinned)) {
            byExpr.set(h.expression, h);
          }
        }
        this.history = Array.from(byExpr.values())
          .sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.timestamp - a.timestamp)
          .slice(0, 30);
        saveHistory(this.history);
      }
      this.lastCloudSyncText = `Synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
      this.renderChrome();
      this.render();
    } catch {
      this.lastCloudSyncText = 'Sync paused (offline or permission denied)';
    }
  }

  private openAccount() {
    openAccountModal({
      getUser: () => this.authUser,
      getLastSyncText: () => this.lastCloudSyncText,
      onGoogleSignIn: async () => {
        const user = await signInWithGoogle();
        this.authUser = user;
        await this.syncFromCloudOnSignIn(user);
        this.renderChrome();
        this.render();
      },
      onSyncNow: async () => {
        if (!this.authUser) return;
        await ensureUserProfile(this.authUser, this.settings);
        await syncPreferencesToCloud(this.authUser, this.settings);
        for (const h of this.history.slice(0, 15)) {
          await saveCalculationToCloud(this.authUser, h);
        }
        this.lastCloudSyncText = `Synced ${new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
        this.render();
      },
      onSignOut: async () => {
        clearWorkspaceToken();
        await signOutUser();
        this.authUser = null;
        this.lastCloudSyncText = 'Guest Mode (local only)';
        this.renderChrome();
        this.render();
      },
      onDeleteCloudData: async () => {
        if (!this.authUser) return;
        await deleteCloudAccountData(this.authUser);
        this.lastCloudSyncText = 'Cloud data deleted';
        this.render();
      },
      onClose: () => {},
    });
  }

  private dismissLoader() {
    const loader = document.getElementById('app-loader');
    if (!loader) return;
    window.setTimeout(() => {
      loader.classList.add('is-hidden');
      window.setTimeout(() => loader.remove(), 460);
    }, 650);
  }

  private async loadServerConfig() {
    const cfg = await fetchServerConfig();
    if (cfg) {
      this.serverConfig = cfg;
      this.founderEmail = cfg.founderEmailHint || DEFAULT_FOUNDER_EMAIL;
      this.renderChrome();
      if (this.activeTab === 'ai-solver' || this.activeTab === 'settings' || this.showFounderConsole) {
        this.render();
      }
    }
  }

  private get activeEdition() {
    const id = this.settings.editionOverride === 'auto' ? this.detectedEditionId : this.settings.editionOverride;
    return getEditionConfig(id);
  }

  private get isFounder() {
    return isFounderAuthenticated();
  }

  private get isPro() {
    return this.settings.proUnlocked || this.settings.demoProMode || this.isFounder;
  }

  private syncByokDraft() {
    const prov = this.settings.byok.activeProvider;
    const cfg = AI_PROVIDERS.find((p) => p.id === prov) ?? AI_PROVIDERS[0];
    this.byokDraftKey = this.settings.byok.keys[prov] ?? '';
    this.byokDraftModel = this.settings.byok.models[prov] || cfg.defaultModel;
  }

  private applyTheme() {
    const effectiveTheme: ThemeId = this.isPro || !['gold', 'matrix', 'casio'].includes(this.settings.theme)
      ? this.settings.theme
      : 'obsidian';
    document.documentElement.setAttribute('data-theme', effectiveTheme);
    applyPersonalization(this.settings.personalization);
    sound.setSoundPack(this.settings.personalization.soundPack);
  }

  private persistSettings() {
    saveSettings(this.settings);
    this.applyTheme();
    this.updateGamepadMode();
    this.renderChrome();
  }

  private buildShell() {
    this.root.innerHTML = `
      <div data-app-frame class="min-h-screen flex flex-col">
        <div data-announcement-bar class="hidden border-b border-amber-400/25 bg-amber-500/15 text-amber-200 text-xs font-medium px-4 py-1.5 text-center"></div>
        <header data-header class="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-md"></header>
        <div data-console-bar class="hidden border-b border-[var(--border)] bg-[var(--surface)] text-[11px] font-mono px-4 py-1.5 text-[var(--text-muted)]"></div>
        <main data-main class="flex-1 w-full max-w-[1360px] mx-auto px-4 sm:px-6 pt-4 pb-24 md:pb-8"></main>
        <footer class="hidden md:flex flex-wrap items-center justify-between gap-3 max-w-[1360px] w-full mx-auto px-6 py-4 text-xs text-[var(--text-muted)] border-t border-[var(--border)]">
          <span>${APP_NAME} · Powered by ${STUDIO_NAME}</span>
          <div class="flex flex-wrap items-center gap-4">
            <a href="/website.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">Website ${icons.externalLink}</a>
            <a href="/guides.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">Guides ${icons.externalLink}</a>
            <a href="/about.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">About ${icons.externalLink}</a>
            <a href="/faq.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">FAQ ${icons.externalLink}</a>
            <a href="/contact.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">Contact ${icons.externalLink}</a>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">Privacy ${icons.externalLink}</a>
            <a href="/terms.html" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--text)] inline-flex items-center gap-1">Terms ${icons.externalLink}</a>
            ${APEXNOVA_APPS.map(
              (app) => `<a href="${escapeHtml(app.url)}" target="_blank" rel="noopener noreferrer" class="hover:text-[var(--accent)] inline-flex items-center gap-1">${escapeHtml(app.name)} ${icons.externalLink}</a>`,
            ).join('')}
            <button type="button" data-footer-founder class="hover:text-amber-300">Founder Console</button>
            <button type="button" data-footer-about class="hover:text-[var(--text)]">About</button>
            <button type="button" data-footer-arcade class="hover:text-[var(--text)]">Arcade</button>
          </div>
        </footer>
        <div data-offline-banner class="hidden fixed bottom-[72px] md:bottom-5 left-4 z-40 px-3 py-2 rounded-xl bg-amber-500 text-slate-950 text-xs font-semibold shadow-lg flex items-center gap-1.5" role="status">
          ${icons.wifiOff}<span>Offline Mode — Local math engine active</span>
        </div>
        <div data-wait-banner class="hidden fixed bottom-[72px] md:bottom-5 left-4 right-4 md:left-auto md:right-5 md:w-[360px] z-40 surface-card p-3.5 shadow-xl border-[var(--accent)]"></div>
        <div data-toast-container class="fixed top-16 right-4 z-50 flex flex-col gap-2 max-w-sm w-[calc(100vw-2rem)] pointer-events-none"></div>
        <div data-consent-banner></div>
        <div data-mobile-more class="hidden md:hidden fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-end"></div>
        <nav data-bottom-nav aria-label="Primary mobile navigation" class="md:hidden fixed bottom-0 left-0 right-0 z-40 border-t border-[var(--border)] bg-[var(--bg)]/95 backdrop-blur-md grid grid-cols-5 h-[60px] pb-safe"></nav>
      </div>
    `;

    this.announcementBarEl = this.root.querySelector('[data-announcement-bar]')!;
    this.headerEl = this.root.querySelector('[data-header]')!;
    this.consoleBarEl = this.root.querySelector('[data-console-bar]')!;
    this.mainEl = this.root.querySelector('[data-main]')!;
    this.bottomNavEl = this.root.querySelector('[data-bottom-nav]')!;
    this.mobileMoreEl = this.root.querySelector('[data-mobile-more]')!;
    this.consentBannerEl = this.root.querySelector('[data-consent-banner]')!;
    this.waitBannerEl = this.root.querySelector('[data-wait-banner]')!;
    this.offlineBannerEl = this.root.querySelector('[data-offline-banner]')!;
    this.toastContainer = this.root.querySelector('[data-toast-container]')!;

    renderConsentBanner(this.consentBannerEl, (choice) => {
      trackAnalyticsEvent('consent_choice', { label: choice });
      this.render();
    });

    this.root.querySelector('[data-footer-founder]')?.addEventListener('click', () => {
      this.openFounderConsole();
    });
    this.root.querySelector('[data-footer-about]')?.addEventListener('click', () => {
      this.openAbout();
    });
    this.root.querySelector('[data-footer-arcade]')?.addEventListener('click', () => {
      this.openWaitDrawer('brick-breaker');
    });

    this.renderChrome();
  }

  private renderChrome() {
    const edition = this.activeEdition;
    const frame = this.root.querySelector('[data-app-frame]')!;
    frame.classList.toggle('console-safe-zone', edition.isConsole);
    this.offlineBannerEl.classList.toggle('hidden', this.pwaState.isOnline);

    const announceText = this.serverConfig?.announcement?.trim() || '';
    if (announceText) {
      this.announcementBarEl.classList.remove('hidden');
      this.announcementBarEl.textContent = announceText;
    } else {
      this.announcementBarEl.classList.add('hidden');
    }

    this.headerEl.innerHTML = `
      <div class="max-w-[1360px] mx-auto px-4 sm:px-6 h-[52px] md:h-[60px] flex items-center justify-between gap-2 md:gap-6">
        <button type="button" data-brand-home class="font-display text-sm sm:text-base md:text-lg font-bold tracking-tight whitespace-nowrap shrink-0 text-left flex items-center gap-2">
          ${renderAppIconHtml(this.settings.personalization.iconId, 26)}
          <span>${APP_NAME}</span>
          ${this.isFounder ? `<span class="hidden sm:inline-flex items-center gap-1 px-1.5 py-0.5 rounded-full text-[9px] font-mono bg-amber-500/20 text-amber-300 border border-amber-400/35">FOUNDER</span>` : ''}
        </button>

        <nav class="hidden md:flex items-center gap-4 lg:gap-5 text-xs lg:text-sm font-medium" aria-label="Primary desktop navigation">
          ${TABS.map(
            (t) => `
            <button
              type="button"
              data-nav-tab="${t.id}"
              class="py-1.5 whitespace-nowrap shrink-0 border-b-2 transition-colors ${
                !this.showFounderConsole && this.activeTab === t.id
                  ? 'border-[var(--accent)] text-[var(--text)]'
                  : 'border-transparent text-[var(--text-muted)] hover:text-[var(--text)]'
              }"
            >${escapeHtml(t.label)}</button>`,
          ).join('')}
        </nav>

        <div class="flex items-center gap-1.5 md:gap-2 shrink-0">
          <button
            type="button"
            data-header-account
            title="${this.authUser ? escapeHtml(this.authUser.email || 'Account') : 'Sign In with Google or Stay Guest'}"
            aria-label="${this.authUser ? 'Account and Cloud Sync' : 'Sign In or Guest Mode'}"
            class="btn-secondary px-2 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[36px]"
          >
            ${
              this.authUser?.photoURL && this.authUser.photoURL.startsWith('https://')
                ? `<img src="${escapeHtml(this.authUser.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-5 h-5 rounded-full object-cover" />`
                : `<span class="w-5 h-5 rounded-full bg-[var(--accent-soft)] text-[10px] font-bold flex items-center justify-center" style="color:var(--accent)">${escapeHtml((this.authUser?.displayName || this.authUser?.email || 'G').trim().charAt(0).toUpperCase())}</span>`
            }
            <span class="hidden sm:inline">${this.authUser ? escapeHtml((this.authUser.displayName || 'Account').split(' ')[0]) : 'Sign In'}</span>
          </button>
          <button
            type="button"
            data-header-personalize
            title="Personalize Wallpaper, Icon & Style"
            aria-label="Personalize Studio"
            class="btn-secondary p-2 rounded-lg flex items-center justify-center min-h-[36px] min-w-[36px]"
          >${icons.palette}</button>
          <button
            type="button"
            data-header-founder
            title="Founder Account & Revenue Console"
            aria-label="Founder Console"
            class="btn-secondary p-2 rounded-lg flex items-center justify-center min-h-[36px] min-w-[36px] ${this.isFounder ? 'border-amber-400/50 text-amber-300' : ''}"
          >${icons.crown}</button>
          <button
            type="button"
            data-header-cta
            class="${this.isPro ? 'btn-secondary' : 'btn-accent'} px-2.5 md:px-4 py-1.5 md:py-2 rounded-lg text-xs font-semibold whitespace-nowrap shrink-0 min-h-[36px]"
          >
            ${this.isFounder ? 'Founder' : this.isPro ? 'Pro Active' : 'Upgrade'}
          </button>
        </div>
      </div>
    `;

    if (edition.isConsole && edition.gamepadPrompts) {
      const p = edition.gamepadPrompts;
      this.consoleBarEl.classList.remove('hidden');
      this.consoleBarEl.innerHTML = `
        <div class="max-w-[1360px] mx-auto flex flex-wrap items-center justify-between gap-2">
          <span>${escapeHtml(edition.name)} · TV Safe-Zone Active</span>
          <span>[${p.tabPrev}/${p.tabNext}] Switch Tab · [${p.confirm}] Select · [${p.back}] Back · D-Pad Navigate</span>
        </div>
      `;
    } else {
      this.consoleBarEl.classList.add('hidden');
    }

    const moreActive =
      this.activeTab === 'fun-zone' ||
      this.activeTab === 'workspace' ||
      this.activeTab === 'settings' ||
      this.showFounderConsole;

    this.bottomNavEl.innerHTML =
      MOBILE_PRIMARY_TABS.map(
        (t) => `
        <button
          type="button"
          data-nav-tab="${t.id}"
          aria-current="${!this.showFounderConsole && this.activeTab === t.id ? 'page' : 'false'}"
          class="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-h-[44px] ${
            !this.showFounderConsole && this.activeTab === t.id ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
          }"
        >
          ${t.icon}
          <span class="whitespace-nowrap">${escapeHtml(t.label)}</span>
        </button>`,
      ).join('') +
      `<button
        type="button"
        data-mobile-more-toggle
        aria-expanded="${this.mobileMoreOpen}"
        class="flex flex-col items-center justify-center gap-0.5 text-[10px] font-medium min-h-[44px] ${
          moreActive || this.mobileMoreOpen ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'
        }"
      >
        ${icons.menu}
        <span class="whitespace-nowrap">More</span>
      </button>`;

    if (this.mobileMoreOpen) {
      this.mobileMoreEl.classList.remove('hidden');
      this.mobileMoreEl.innerHTML = `
        <div class="w-full surface-card rounded-t-2xl p-4 pb-8 flex flex-col gap-2 border-t border-[var(--border-strong)]" role="dialog" aria-label="More navigation options">
          <div class="flex items-center justify-between pb-1">
            <span class="text-sm font-semibold">More Tools &amp; Account</span>
            <button type="button" data-more-close aria-label="Close menu" class="p-1 text-[var(--text-muted)]">${icons.close}</button>
          </div>
          <div class="grid grid-cols-2 gap-2">
            <button type="button" data-more-tab="fun-zone" class="btn-secondary p-3 rounded-xl text-xs font-semibold flex items-center gap-2 min-h-[44px]">${icons.gamepad}<span>Fun Zone</span></button>
            <button type="button" data-more-tab="workspace" class="btn-secondary p-3 rounded-xl text-xs font-semibold flex items-center gap-2 min-h-[44px]">${icons.workspace}<span>Workspace</span></button>
            <button type="button" data-more-tab="settings" class="btn-secondary p-3 rounded-xl text-xs font-semibold flex items-center gap-2 min-h-[44px]">${icons.settings}<span>Settings</span></button>
            <button type="button" data-more-founder class="btn-secondary p-3 rounded-xl text-xs font-semibold flex items-center gap-2 min-h-[44px]">${icons.crown}<span>Founder</span></button>
          </div>
          <div class="flex flex-wrap gap-3 pt-2 text-[11px] text-[var(--text-muted)] border-t border-[var(--border)]">
            <a href="/guides.html" target="_blank" rel="noopener noreferrer" class="underline">Guides</a>
            <a href="/about.html" target="_blank" rel="noopener noreferrer" class="underline">About</a>
            <a href="/faq.html" target="_blank" rel="noopener noreferrer" class="underline">FAQ</a>
            <a href="/contact.html" target="_blank" rel="noopener noreferrer" class="underline">Contact</a>
            <a href="/website.html" target="_blank" rel="noopener noreferrer" class="underline">Website</a>
            <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="underline">Privacy Policy</a>
            <a href="/terms.html" target="_blank" rel="noopener noreferrer" class="underline">Terms</a>
          </div>
        </div>`;
      this.mobileMoreEl.querySelector('[data-more-close]')?.addEventListener('click', () => {
        this.mobileMoreOpen = false;
        this.renderChrome();
      });
      this.mobileMoreEl.querySelectorAll<HTMLButtonElement>('[data-more-tab]').forEach((b) => {
        b.addEventListener('click', () => {
          this.mobileMoreOpen = false;
          this.switchTab(b.dataset.moreTab as AppTab);
        });
      });
      this.mobileMoreEl.querySelector('[data-more-founder]')?.addEventListener('click', () => {
        this.mobileMoreOpen = false;
        this.openFounderConsole();
      });
      this.mobileMoreEl.onclick = (e) => {
        if (e.target === this.mobileMoreEl) {
          this.mobileMoreOpen = false;
          this.renderChrome();
        }
      };
    } else {
      this.mobileMoreEl.classList.add('hidden');
      this.mobileMoreEl.innerHTML = '';
    }

    this.headerEl.querySelector('[data-brand-home]')?.addEventListener('click', () => this.switchTab('calculator'));
    this.headerEl.querySelector('[data-header-account]')?.addEventListener('click', () => this.openAccount());
    this.headerEl.querySelector('[data-header-personalize]')?.addEventListener('click', () => this.openPersonalize());
    this.headerEl.querySelector('[data-header-founder]')?.addEventListener('click', () => this.openFounderConsole());
    this.headerEl.querySelector('[data-header-cta]')?.addEventListener('click', () => {
      if (this.isFounder) this.openFounderConsole();
      else if (this.isPro) this.openAbout();
      else this.openUpgrade();
    });
    this.root.querySelectorAll<HTMLButtonElement>('[data-nav-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        this.mobileMoreOpen = false;
        this.switchTab(btn.dataset.navTab as AppTab);
      });
    });
    this.bottomNavEl.querySelector('[data-mobile-more-toggle]')?.addEventListener('click', () => {
      sound.click();
      this.mobileMoreOpen = !this.mobileMoreOpen;
      this.renderChrome();
    });
  }

  private openPersonalize() {
    openPersonalizeModal({
      getSettings: () => this.settings,
      isUnlocked: () => this.isPro,
      isFounder: () => this.isFounder,
      onUpdate: (patch) => {
        this.settings.personalization = { ...this.settings.personalization, ...patch };
        this.persistSettings();
      },
      onReset: () => {
        this.settings.personalization = {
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
          displayName: this.isFounder ? 'Founder' : 'Guest',
          statusBio: 'Zero-timeout big-number explorer',
        };
        this.persistSettings();
        this.showToast('Personalization reset to defaults.');
      },
      onOpenUpgrade: () => this.openUpgrade(),
      onToast: (msg) => this.showToast(msg),
      onClose: () => this.render(),
    });
  }

  private openFounderConsole() {
    sound.click();
    destroyFunZoneGames();
    this.showFounderConsole = true;
    this.founderError = null;
    this.founderMessage = null;
    this.renderChrome();
    this.render();
    if (this.isFounder) {
      void this.refreshFounderData();
    }
  }

  private async refreshFounderData() {
    const [status, ledger, analytics] = await Promise.all([
      fetchFounderStatus(),
      fetchFounderLedger(),
      fetchFounderAnalytics(this.founderAnalyticsRange),
    ]);
    this.founderStatus = status;
    this.founderLedger = ledger;
    this.founderAnalytics = analytics;
    if (this.showFounderConsole) this.render();
  }

  private getRewardsUserKey(): string {
    if (this.authUser?.uid) return `fb_${this.authUser.uid}`;
    let key = '';
    try {
      key = window.localStorage.getItem('infinitycalc.reward_user.v1') || '';
      if (!key) {
        key = `guest_${crypto.randomUUID().replace(/-/g, '').slice(0, 16)}`;
        window.localStorage.setItem('infinitycalc.reward_user.v1', key);
      }
    } catch {
      key = 'guest_ephemeral';
    }
    return key;
  }

  private async refreshRewardsData() {
    const userKey = this.getRewardsUserKey();
    try {
      const [cat, ent, hist] = await Promise.all([
        fetchRewardsCatalog(),
        fetchRewardsEntitlements(userKey),
        fetchRewardsHistory(userKey),
      ]);
      if (cat.ok) {
        this.rewardsCatalog = cat.catalog;
        this.rewardsProviderConfigured = cat.rewardedProviderConfigured;
        this.rewardsProviderName = cat.providerName;
        this.rewardsHonestyNote = cat.honestyNote;
      }
      if (ent.ok) this.rewardsEntitlements = ent.entitlements;
      if (hist.ok) this.rewardsHistory = hist.history;
      if (this.activeTab === 'rewards') this.render();
    } catch {
      this.rewardsError = 'Could not reach Rewards verification server.';
      if (this.activeTab === 'rewards') this.render();
    }
  }

  private handleMemoryAction(action: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') {
    if (action === 'MC') {
      this.memoryValue = '';
      this.settings.memoryValue = '';
      this.persistSettings();
      this.showToast('Memory cleared (MC).');
      this.render();
      return;
    }
    if (action === 'MR') {
      if (!this.memoryValue) {
        this.showToast('Memory register M is empty.');
        return;
      }
      this.expression = this.expression ? `${this.expression}${this.memoryValue}` : this.memoryValue;
      this.render();
      return;
    }
    const candidate = (this.calcFullText && !this.calcResult?.isScientificTower ? this.calcFullText : this.expression).trim();
    if (!candidate || !/^-?\d+(?:\.\d+)?(?:e[+-]?\d+)?$/i.test(candidate)) {
      this.showToast('Evaluate a numeric result first before using MS/M+/M-.');
      return;
    }
    try {
      const curVal = new Decimal(this.memoryValue || '0');
      const addVal = new Decimal(candidate);
      const next =
        action === 'MS' ? addVal : action === 'M+' ? curVal.plus(addVal) : curVal.minus(addVal);
      this.memoryValue = next.toString();
      this.settings.memoryValue = this.memoryValue;
      this.persistSettings();
      this.showToast(`Memory ${action}: ${this.memoryValue.slice(0, 20)}`);
      this.render();
    } catch {
      this.showToast('Could not update memory register with that value.');
    }
  }

  private openAbout() {
    openAboutModal(
      this.settings.demoProMode,
      (enabled) => {
        this.settings.demoProMode = enabled;
        this.persistSettings();
        this.showToast(enabled ? 'Demo Pro Mode enabled — all Pro features unlocked!' : 'Demo Pro Mode turned off.');
        this.render();
      },
      () => {},
    );
  }

  private switchTab(tab: AppTab) {
    if (this.activeTab === tab && !this.showFounderConsole) return;
    sound.click();
    destroyFunZoneGames();
    this.showFounderConsole = false;
    this.activeTab = tab;
    trackAnalyticsEvent('page_view', { label: tab });
    if (tab === 'rewards') {
      trackAnalyticsEvent('reward_view', { label: 'centre' });
      void this.refreshRewardsData();
    }
    this.renderChrome();
    this.render();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  private bindGlobalShortcuts() {
    window.addEventListener('keydown', (e) => {
      if (e.key === 'F1') {
        e.preventDefault();
        this.switchTab('calculator');
      } else if (e.key === 'F2') {
        e.preventDefault();
        this.switchTab('ai-solver');
      } else if (e.key === 'F3') {
        e.preventDefault();
        this.switchTab('fun-zone');
      } else if (e.key === 'F4') {
        e.preventDefault();
        this.switchTab('workspace');
      } else if (e.key === 'F5') {
        e.preventDefault();
        this.switchTab('settings');
      }
    });
  }

  private updateGamepadMode() {
    if (this.activeEdition.isConsole) {
      this.gamepadNav.start(
        (action) => {
          const order: AppTab[] = ['calculator', 'ai-solver', 'fun-zone', 'workspace', 'settings'];
          const idx = order.indexOf(this.activeTab);
          if (action === 'tabPrev') this.switchTab(order[(idx + order.length - 1) % order.length]);
          else if (action === 'tabNext') this.switchTab(order[(idx + 1) % order.length]);
          else if (action === 'confirm') (document.activeElement as HTMLElement | null)?.click?.();
          else if (action === 'back') this.drawerHandle?.close();
          else if (action === 'right' || action === 'down' || action === 'left' || action === 'up') {
            const focusables = Array.from(
              this.mainEl.querySelectorAll<HTMLElement>('button, input, select, textarea, a[href]'),
            ).filter((el) => !el.hasAttribute('disabled') && el.offsetParent !== null);
            if (focusables.length === 0) return;
            const cur = focusables.indexOf(document.activeElement as HTMLElement);
            const delta = action === 'right' || action === 'down' ? 1 : -1;
            const next = focusables[(cur + delta + focusables.length) % focusables.length];
            next?.focus();
          }
        },
        (name) => {
          this.gamepadName = name;
          if (this.activeTab === 'settings') this.render();
        },
      );
    } else {
      this.gamepadNav.stop();
    }
  }

  private ensureCalcWorker(): Worker {
    if (!this.calcWorker) {
      this.calcWorker = new Worker(new URL('./math/worker.ts', import.meta.url), {
        type: 'module',
      });
      this.calcWorker.onmessage = (e: MessageEvent<WorkerResponseMessage>) => {
        this.handleCalcWorkerMessage(e.data);
      };
    }
    return this.calcWorker;
  }

  private ensureFunWorker(): Worker {
    if (!this.funWorker) {
      this.funWorker = new Worker(new URL('./math/worker.ts', import.meta.url), {
        type: 'module',
      });
      this.funWorker.onmessage = (e: MessageEvent<WorkerResponseMessage>) => {
        this.handleFunWorkerMessage(e.data);
      };
    }
    return this.funWorker;
  }

  private startTimerLoop() {
    if (this.tickTimer !== null) window.clearInterval(this.tickTimer);
    this.tickTimer = window.setInterval(() => {
      const now = performance.now();
      if (this.calcRunning) {
        this.calcElapsedMs = now - this.calcStartedAt;
        const el = this.mainEl.querySelector('[data-calc-elapsed]');
        if (el) el.textContent = `Elapsed time: ${formatElapsedClock(this.calcElapsedMs)}`;
        const bannerClock = this.waitBannerEl.querySelector('[data-banner-clock]');
        if (bannerClock) bannerClock.textContent = formatElapsedClock(this.calcElapsedMs);
        this.drawerHandle?.updateStatus();

        if (this.calcElapsedMs >= 2000 && !this.waitBannerShown && !this.drawerHandle) {
          this.waitBannerShown = true;
          this.showWaitBanner();
        }
      }
      if (this.primeRunning) {
        this.primeElapsedMs = now - this.primeStartedAt;
        const el = this.mainEl.querySelector('[data-prime-elapsed]');
        if (el) el.textContent = formatElapsedClock(this.primeElapsedMs);
      }
      if (this.piRunning) {
        this.piElapsedMs = now - this.piStartedAt;
        const el = this.mainEl.querySelector('[data-pi-elapsed]');
        if (el) el.textContent = formatElapsedClock(this.piElapsedMs);
      }
    }, 200);
  }

  private showWaitBanner() {
    this.waitBannerEl.classList.remove('hidden');
    this.waitBannerEl.innerHTML = `
      <div class="flex items-start justify-between gap-3">
        <div>
          <p class="text-xs font-semibold">Play While You Wait</p>
          <p class="text-[11px] text-[var(--text-muted)] font-mono mt-0.5">
            Running in background · <span data-banner-clock>${formatElapsedClock(this.calcElapsedMs)}</span>
          </p>
        </div>
        <button type="button" data-banner-close aria-label="Dismiss banner" class="text-[var(--text-muted)] hover:text-[var(--text)]">${icons.close}</button>
      </div>
      <div class="flex items-center gap-2 mt-3">
        <button type="button" data-banner-bb class="btn-accent flex-1 py-2 rounded-lg text-[11px] font-semibold">Neon Brick Breaker</button>
        <button type="button" data-banner-2048 class="btn-secondary flex-1 py-2 rounded-lg text-[11px] font-semibold">2048 Merge</button>
      </div>
    `;
    this.waitBannerEl.querySelector('[data-banner-close]')?.addEventListener('click', () => {
      this.waitBannerEl.classList.add('hidden');
    });
    this.waitBannerEl.querySelector('[data-banner-bb]')?.addEventListener('click', () => {
      this.waitBannerEl.classList.add('hidden');
      this.openWaitDrawer('brick-breaker');
    });
    this.waitBannerEl.querySelector('[data-banner-2048]')?.addEventListener('click', () => {
      this.waitBannerEl.classList.add('hidden');
      this.openWaitDrawer('2048');
    });
  }

  private showToast(message: string, actionLabel?: string, onAction?: () => void) {
    const el = document.createElement('div');
    el.className = 'pointer-events-auto surface-card px-4 py-3 text-xs shadow-lg border-[var(--accent)] flex items-center justify-between gap-3';
    el.setAttribute('role', 'status');
    el.innerHTML = `
      <span>${escapeHtml(message)}</span>
      ${
        actionLabel && onAction
          ? `<button type="button" data-toast-act class="btn-accent px-2.5 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap shrink-0">${escapeHtml(actionLabel)}</button>`
          : ''
      }
    `;
    this.toastContainer.appendChild(el);
    if (actionLabel && onAction) {
      el.querySelector('[data-toast-act]')?.addEventListener('click', () => {
        onAction();
        el.remove();
      });
    }
    window.setTimeout(() => el.remove(), actionLabel ? 8000 : 3200);
  }

  private evaluateExpression(exprOverride?: string) {
    const expr = (exprOverride ?? this.expression).trim();
    if (!expr) {
      this.calcError = 'Enter an expression first.';
      this.render();
      return;
    }
    this.expression = expr;
    this.cancelCalculation(true);

    const jobId = `job_${Date.now()}`;
    this.calcJobId = jobId;
    this.calcRunning = true;
    this.calcStartedAt = performance.now();
    this.calcElapsedMs = 0;
    this.calcPhase = 'Starting background Web Worker...';
    this.calcPercent = 8;
    this.calcError = null;
    this.resultPage = 1;
    this.searchQuery = '';
    this.waitBannerShown = false;

    const worker = this.ensureCalcWorker();
    trackAnalyticsEvent('mode_use', { label: this.calcMode });
    worker.postMessage({
      type: 'calc',
      jobId,
      expression: expr,
      angleMode: this.settings.angleMode,
      precision: this.settings.precision,
      ansValue: this.ansValue || undefined,
      memValue: this.memoryValue || undefined,
    });

    if (this.activeTab === 'calculator') this.render();
  }

  private cancelCalculation(silent = false) {
    if (!this.calcRunning && !this.calcWorker) return;
    if (this.calcWorker) {
      this.calcWorker.terminate();
      this.calcWorker = null;
    }
    this.calcRunning = false;
    this.calcJobId = null;
    this.waitBannerEl.classList.add('hidden');
    this.drawerHandle?.updateStatus();
    if (!silent) {
      this.showToast('Calculation cancelled.');
      if (this.activeTab === 'calculator') this.render();
    }
  }

  private handleCalcWorkerMessage(msg: WorkerResponseMessage) {
    if (msg.jobId !== this.calcJobId) return;

    if (msg.type === 'progress') {
      this.calcPhase = msg.phase;
      if (typeof msg.percent === 'number') this.calcPercent = msg.percent;
      const ph = this.mainEl.querySelector('[data-calc-phase]');
      if (ph) ph.textContent = this.calcPhase;
      this.drawerHandle?.updateStatus();
      return;
    }

    if (msg.type === 'calc-done') {
      this.calcRunning = false;
      this.calcJobId = null;
      this.calcResult = msg.result;
      this.calcFullText = msg.fullText;
      if (!msg.result.isScientificTower) {
        this.ansValue = msg.fullText;
      }
      this.calcError = null;
      this.resultPage = 1;
      this.baseInput = '';
      this.cosmicExponent = msg.result.exponentEstimate;
      this.cosmicLabel = msg.result.expression;
      this.waitBannerEl.classList.add('hidden');

      const existingPin = this.history.find((h) => h.expression === msg.result.expression)?.pinned ?? false;
      const entry: HistoryEntry = {
        id: msg.result.id,
        expression: msg.result.expression,
        previewStart: msg.result.previewStart.slice(0, 64),
        totalDigits: msg.result.totalDigits,
        elapsedMs: msg.result.elapsedMs,
        method: msg.result.method,
        exponentEstimate: msg.result.exponentEstimate,
        timestamp: msg.result.timestamp,
        pinned: existingPin,
      };
      this.history = [entry, ...this.history.filter((h) => h.expression !== entry.expression)].slice(0, 30);
      saveHistory(this.history);
      if (this.authUser?.emailVerified) {
        void saveCalculationToCloud(this.authUser, entry).catch(() => {});
        void syncCalcToSql(entry);
      }
      sound.calcDone();

      this.drawerHandle?.updateStatus();

      if (this.drawerHandle || this.activeTab !== 'calculator') {
        this.showToast(
          `Calculation Complete! ${formatDigitCount(msg.result.totalDigits)} digits ready.`,
          'View Result',
          () => {
            this.drawerHandle?.close();
            this.switchTab('calculator');
          },
        );
      } else {
        this.render();
      }
      return;
    }

    if (msg.type === 'error') {
      this.calcRunning = false;
      this.calcJobId = null;
      this.calcError = msg.message;
      this.waitBannerEl.classList.add('hidden');
      this.drawerHandle?.updateStatus();
      if (this.activeTab === 'calculator') this.render();
    }
  }

  private handleFunWorkerMessage(msg: WorkerResponseMessage) {
    if (msg.jobId === this.primeJobId) {
      if (msg.type === 'progress') {
        this.primePhase = msg.phase;
        const el = this.mainEl.querySelector('[data-prime-phase]');
        if (el) el.textContent = msg.phase;
      } else if (msg.type === 'prime-done') {
        this.primeRunning = false;
        this.primeJobId = null;
        this.primeResult = {
          prime: msg.prime,
          digits: msg.digits,
          tested: msg.tested,
          elapsedMs: msg.elapsedMs,
        };
        sound.calcDone();
        if (this.activeTab === 'fun-zone') this.render();
      } else if (msg.type === 'error') {
        this.primeRunning = false;
        this.primeJobId = null;
        this.primeError = msg.message;
        if (this.activeTab === 'fun-zone') this.render();
      }
    }

    if (msg.jobId === this.piJobId) {
      if (msg.type === 'progress') {
        this.piPhase = msg.phase;
        const el = this.mainEl.querySelector('[data-pi-phase]');
        if (el) el.textContent = msg.phase;
      } else if (msg.type === 'pi-search-done') {
        this.piRunning = false;
        this.piJobId = null;
        this.piResult = {
          matches: msg.matches,
          totalPiDigits: msg.totalPiDigits,
          elapsedMs: msg.elapsedMs,
        };
        sound.calcDone();
        if (this.activeTab === 'fun-zone') this.render();
      } else if (msg.type === 'error') {
        this.piRunning = false;
        this.piJobId = null;
        this.piError = msg.message;
        if (this.activeTab === 'fun-zone') this.render();
      }
    }
  }

  private cancelFunWorker(target: 'prime' | 'pi') {
    if (this.funWorker) {
      this.funWorker.terminate();
      this.funWorker = null;
    }
    if (target === 'prime') {
      this.primeRunning = false;
      this.primeJobId = null;
    } else {
      this.piRunning = false;
      this.piJobId = null;
    }
    if (this.activeTab === 'fun-zone') this.render();
  }

  private downloadFullResult() {
    if (!this.calcResult || !this.calcFullText) return;
    const header = [
      `${APP_NAME} — ${STUDIO_NAME}`,
      `Expression: ${this.calcResult.expression}`,
      `Total Digits: ${formatDigitCount(this.calcResult.totalDigits)}`,
      `Method: ${this.calcResult.method}`,
      '------------------------------------------------------------',
      '',
    ].join('\n');
    const blob = new Blob([header, this.calcFullText], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const safeName = this.calcResult.expression.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 32) || 'result';
    a.download = `infinitycalc_${safeName}_${this.calcResult.totalDigits}digits.txt`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 5000);
    this.showToast(`Downloaded ${formatDigitCount(this.calcResult.totalDigits)} digits (.txt)`);
  }

  private copyText(text: string, label: string) {
    if (navigator.clipboard?.writeText) {
      void navigator.clipboard.writeText(text).then(
        () => this.showToast(label),
        () => this.showToast('Copy blocked by browser — select text manually.'),
      );
    } else {
      this.showToast('Copy unavailable — select text manually.');
    }
  }

  private openWaitDrawer(game: WaitGameId) {
    this.drawerHandle?.close();
    this.drawerHandle = openWaitGameDrawer(
      game,
      () => ({
        running: this.calcRunning,
        elapsedMs: this.calcElapsedMs,
        phase: this.calcPhase,
      }),
      () => this.cancelCalculation(),
      () => {
        this.drawerHandle = null;
      },
    );
  }

  private openUpgrade() {
    openUpgradeModal(
      this.activeEdition,
      {
        onUnlockPro: (source, refCode) => {
          if (source === 'demo') {
            this.settings.demoProMode = true;
            this.showToast('Demo Pro Mode enabled — all Pro themes & exports unlocked!');
          } else {
            this.settings.proUnlocked = true;
            if (source === 'upi' && refCode) this.settings.utrReference = refCode;
            if (source === 'itch' && refCode) this.settings.itchLicenseKey = refCode;
            // Record real checkout entry in backend Founder revenue ledger
            void recordCheckoutSubscription({
              name: this.settings.personalization.displayName || 'Customer',
              email: '',
              plan: 'pro-lifetime',
              edition: this.activeEdition.id,
              method: source === 'native' ? 'native' : source === 'itch' ? 'itch' : 'upi',
              reference: refCode || source.toUpperCase(),
              amountINR: source === 'native' ? UPI_AMOUNT_INR : UPI_AMOUNT_INR,
              amountUSD: 4.99,
            });
            this.showToast(`InfinityCalc Pro unlocked (${PRO_PRICE_INR})! Logged to ApexNova Games ledger.`);
          }
          this.persistSettings();
          this.render();
        },
        onCopyText: (text, label) => this.copyText(text, label),
        onClose: () => {},
      },
      this.serverConfig?.upiId,
    );
  }

  private toggleVoiceInput() {
    const win = window as unknown as {
      SpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: unknown) => void; onerror: () => void; onend: () => void; start: () => void };
      webkitSpeechRecognition?: new () => { lang: string; interimResults: boolean; onresult: (e: unknown) => void; onerror: () => void; onend: () => void; start: () => void };
    };
    const SR = win.SpeechRecognition || win.webkitSpeechRecognition;
    if (!SR) {
      this.showToast('Voice input is not supported in this browser.');
      return;
    }
    const rec = new SR();
    rec.lang = 'en-US';
    rec.interimResults = false;
    this.aiListening = true;
    this.render();
    rec.onresult = (ev) => {
      const results = (ev as { results?: ArrayLike<ArrayLike<{ transcript?: string }>> }).results;
      const text = results?.[0]?.[0]?.transcript || '';
      if (text) {
        if (this.aiMode === 'chat') this.aiChatDraft = text;
        else this.aiPrompt = text;
      }
    };
    rec.onerror = () => {
      this.aiListening = false;
      this.render();
    };
    rec.onend = () => {
      this.aiListening = false;
      this.render();
    };
    rec.start();
  }

  private render() {
    if (this.showFounderConsole) {
      renderFounderView(
        this.mainEl,
        {
          serverConfig: this.serverConfig,
          authenticated: this.isFounder,
          email: this.founderEmail,
          loading: this.founderLoading,
          error: this.founderError,
          message: this.founderMessage,
          status: this.founderStatus,
          ledger: this.founderLedger,
          aiTestResult: this.founderAiTest,
          searchQuery: this.founderSearchQuery,
          statusFilter: this.founderStatusFilter,
          subTab: this.founderSubTab,
          analytics: this.founderAnalytics,
          analyticsRange: this.founderAnalyticsRange,
        },
        {
          onLogin: async (code, email) => {
            this.founderLoading = true;
            this.founderError = null;
            this.founderEmail = email;
            this.render();
            const res = await claimOrLoginFounder(code, email);
            this.founderLoading = false;
            if (!res.ok) {
              this.founderError = res.error || 'Verification failed.';
              this.render();
              return;
            }
            this.founderMessage = res.message || 'Founder account verified!';
            this.settings.personalization.displayName = 'Founder';
            this.persistSettings();
            await Promise.all([this.loadServerConfig(), this.refreshFounderData()]);
            this.showToast('Founder All-Access unlocked!');
            this.render();
          },
          onLogout: async () => {
            await logoutFounder();
            this.founderStatus = null;
            this.founderLedger = null;
            this.founderMessage = 'Signed out of Founder Console.';
            this.renderChrome();
            this.render();
          },
          onRefresh: () => void this.refreshFounderData(),
          onTestServerAI: async () => {
            this.founderAiTest = await founderTestServerAI();
            this.render();
          },
          onCreatePromo: async (note) => {
            const res = await founderCreatePromo(note);
            if (res.ok && res.code) {
              this.showToast(`Created key ${res.code}`);
              await this.refreshFounderData();
            } else {
              this.founderError = res.error || 'Failed to generate key.';
              this.render();
            }
          },
          onUpdateAnnouncement: async (message) => {
            const res = await founderUpdateAnnouncement(message);
            if (res.ok) {
              if (this.serverConfig) this.serverConfig.announcement = message;
              this.founderMessage = message ? 'Broadcast banner published live.' : 'Broadcast banner cleared.';
              this.renderChrome();
              await this.refreshFounderData();
            }
          },
          onAddSubscriber: async (payload) => {
            const res = await founderAddSubscriber(payload);
            if (res.ok) {
              this.showToast('Subscriber added to revenue ledger.');
              await this.refreshFounderData();
            } else {
              this.founderError = res.error || 'Could not add subscriber.';
              this.render();
            }
          },
          onUpdateSubscriber: async (id, patch) => {
            if (await founderUpdateSubscriber(id, patch)) {
              this.showToast('Updated subscriber record.');
              await this.refreshFounderData();
            }
          },
          onDeleteSubscriber: async (id) => {
            if (await founderDeleteSubscriber(id)) {
              this.showToast('Removed record from ledger.');
              await this.refreshFounderData();
            }
          },
          onFilterChange: (q, st) => {
            this.founderSearchQuery = q;
            this.founderStatusFilter = st;
            this.render();
          },
          onExportCsv: () => {
            const rows = this.founderLedger?.subscribers ?? [];
            const header = 'ID,Name,Email,Plan,Edition,Method,INR,USD,Reference,Status,Date';
            const csv = [
              header,
              ...rows.map((r) =>
                [r.id, r.name, r.email, r.plan, r.edition, r.method, r.amountINR, r.amountUSD, r.reference, r.status, new Date(r.createdAt).toISOString()]
                  .map((v) => `"${String(v).replace(/"/g, '""')}"`)
                  .join(','),
              ),
            ].join('\n');
            const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `infinitycalc_revenue_ledger_${new Date().toISOString().slice(0, 10)}.csv`;
            document.body.appendChild(a);
            a.click();
            a.remove();
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
            this.showToast('Exported revenue ledger (.csv)');
          },
          onCopyText: (val, label) => this.copyText(val, label),
          onOpenPersonalize: () => this.openPersonalize(),
          onSubTabChange: (tab) => {
            this.founderSubTab = tab;
            if (tab === 'analytics') void this.refreshFounderData();
            this.render();
          },
          onAnalyticsRangeChange: (range) => {
            this.founderAnalyticsRange = range;
            void this.refreshFounderData();
          },
        },
      );
      return;
    }

    if (this.activeTab === 'calculator') {
      renderCalculatorView(
        this.mainEl,
        {
          expression: this.expression,
          angleMode: this.settings.angleMode,
          precision: this.settings.precision,
          running: this.calcRunning,
          elapsedMs: this.calcElapsedMs,
          phase: this.calcPhase,
          percent: this.calcPercent,
          result: this.calcResult,
          fullText: this.calcFullText,
          ansAvailable: Boolean(this.ansValue),
          ansPreview: this.ansValue.length > 14 ? `${this.ansValue.slice(0, 10)}…` : this.ansValue,
          calcMode: this.calcMode,
          memoryValue: this.memoryValue,
          isProOrFounder: this.isPro,
          error: this.calcError,
          history: this.history,
          settings: this.settings,
          resultSubTab: this.resultSubTab,
          resultPage: this.resultPage,
          searchQuery: this.searchQuery,
          baseInput: this.baseInput,
        },
        {
          onExpressionChange: (expr) => {
            this.expression = expr;
          },
          onEvaluate: (expr) => this.evaluateExpression(expr),
          onCancel: () => this.cancelCalculation(),
          onToggleAngleMode: () => {
            this.settings.angleMode = this.settings.angleMode === 'RAD' ? 'DEG' : 'RAD';
            this.persistSettings();
            this.render();
          },
          onSetCalcMode: (mode) => {
            this.calcMode = mode;
            this.settings.calcMode = mode;
            this.persistSettings();
            trackAnalyticsEvent('mode_use', { label: mode });
            this.render();
          },
          onMemoryAction: (act) => this.handleMemoryAction(act),
          onPrecisionChange: (p) => {
            this.settings.precision = p;
            this.persistSettings();
          },
          onDownloadFull: () => this.downloadFullResult(),
          onShareCard: async () => {
            if (!this.calcResult) return;
            const res = await shareOrDownloadStatsCard(this.calcResult);
            if (res === 'shared') this.showToast('Shared calculation stats card!');
            else if (res === 'downloaded') this.showToast('Downloaded calculation stats card (.png)');
            else this.showToast('Could not generate share card.');
          },
          onCopyText: (text, label) => this.copyText(text, label),
          onSetSubTab: (tab) => {
            this.resultSubTab = tab;
            this.render();
          },
          onSetResultPage: (page) => {
            this.resultPage = page;
            this.render();
          },
          onSetSearchQuery: (q) => {
            this.searchQuery = q;
            this.render();
          },
          onSetBaseInput: (val) => {
            this.baseInput = val;
            this.render();
          },
          onCompareCosmic: (exp, label) => {
            this.cosmicExponent = exp;
            this.cosmicLabel = label;
            this.funTool = 'cosmic-scale';
            this.switchTab('fun-zone');
          },
          onSelectHistory: (expr) => {
            this.expression = expr;
            this.evaluateExpression(expr);
          },
          onTogglePinHistory: (id) => {
            this.history = this.history.map((h) => (h.id === id ? { ...h, pinned: !h.pinned } : h));
            saveHistory(this.history);
            const updated = this.history.find((h) => h.id === id);
            if (this.authUser?.emailVerified && updated) {
              void saveCalculationToCloud(this.authUser, updated).catch(() => {});
            }
            this.render();
          },
          onClearHistory: () => {
            this.history = this.history.filter((h) => h.pinned);
            saveHistory(this.history);
            this.render();
          },
          onOpenArcade: () => this.openWaitDrawer('brick-breaker'),
          onOpenAIAssistant: () => this.switchTab('ai-solver'),
          onOpenUpgrade: () => this.openUpgrade(),
        },
      );
      return;
    }

    if (this.activeTab === 'math-lab') {
      this.mathLabState.isProOrFounder = this.isPro;
      renderMathLabView(this.mainEl, this.mathLabState, {
        onSelectTool: (tool: MathLabToolId) => {
          this.mathLabState.activeTool = tool;
          trackAnalyticsEvent('mathlab_tool', { label: tool });
          this.render();
        },
        onSendToCalculator: (expr) => {
          this.expression = expr;
          this.switchTab('calculator');
          this.evaluateExpression(expr);
        },
        onCopyText: (text, label) => this.copyText(text, label),
        onGraphStateChange: (patch) => {
          const modeChanged = patch.graphMode && patch.graphMode !== this.mathLabState.graphMode;
          this.mathLabState = { ...this.mathLabState, ...patch };
          if (modeChanged) this.render();
        },
      });
      return;
    }

    if (this.activeTab === 'rewards') {
      renderRewardsView(
        this.mainEl,
        {
          catalog: this.rewardsCatalog,
          entitlements: this.rewardsEntitlements,
          history: this.rewardsHistory,
          categoryFilter: this.rewardsCategory,
          providerConfigured: this.rewardsProviderConfigured,
          providerName: this.rewardsProviderName,
          honestyNote: this.rewardsHonestyNote,
          selectedReward: this.selectedReward,
          busy: this.rewardsBusy,
          notice: this.rewardsNotice,
          error: this.rewardsError,
        },
        {
          onSelectCategory: (cat) => {
            this.rewardsCategory = cat;
            this.render();
          },
          onRefresh: () => void this.refreshRewardsData(),
          onOpenOptIn: (rw) => {
            this.selectedReward = rw;
            this.rewardsNotice = null;
            this.rewardsError = null;
            this.render();
          },
          onDecline: async (rw) => {
            this.selectedReward = null;
            trackAnalyticsEvent('reward_decline', { label: rw.category });
            await declineRewardRequest(this.getRewardsUserKey(), rw.id);
            this.rewardsNotice = `Declined optional perk "${rw.title}". No reward started.`;
            await this.refreshRewardsData();
          },
          onConfirmStart: async (rw) => {
            this.rewardsBusy = true;
            this.rewardsError = null;
            this.render();
            trackAnalyticsEvent('reward_opt_in', { label: rw.category });
            try {
              const res = await startRewardRequest(this.getRewardsUserKey(), rw.id);
              this.selectedReward = null;
              if (!res.ok) {
                this.rewardsError = res.error || 'Could not start reward request.';
              } else {
                this.rewardsNotice = res.message || 'Verification nonce issued.';
              }
            } catch {
              this.rewardsError = 'Network error starting reward request.';
            } finally {
              this.rewardsBusy = false;
              await this.refreshRewardsData();
            }
          },
          onCloseModal: () => {
            this.selectedReward = null;
            this.render();
          },
        },
      );
      return;
    }

    if (this.activeTab === 'fun-zone') {
      renderFunZoneView(
        this.mainEl,
        {
          activeTool: this.funTool,
          cosmicExponent: this.cosmicExponent,
          cosmicLabel: this.cosmicLabel,
          primeTargetDigits: this.primeTargetDigits,
          primeStart: this.primeStart,
          primeRunning: this.primeRunning,
          primePhase: this.primePhase,
          primeElapsedMs: this.primeElapsedMs,
          primeResult: this.primeResult,
          primeError: this.primeError,
          piBirthDate: this.piBirthDate,
          piCustomDigits: this.piCustomDigits,
          piDepth: this.piDepth,
          piRunning: this.piRunning,
          piPhase: this.piPhase,
          piElapsedMs: this.piElapsedMs,
          piResult: this.piResult,
          piError: this.piError,
        },
        {
          onSelectTool: (tool) => {
            this.funTool = tool;
            this.render();
          },
          onCosmicExponentChange: (exp, label) => {
            this.cosmicExponent = exp;
            this.cosmicLabel = label;
            this.render();
          },
          onStartPrimeHunt: (digits, startFrom) => {
            this.primeTargetDigits = digits;
            this.primeStart = startFrom;
            this.primeError = null;
            this.primeResult = null;
            this.primeRunning = true;
            this.primeStartedAt = performance.now();
            this.primeElapsedMs = 0;
            this.primeJobId = `prime_${Date.now()}`;
            this.primePhase = `Initializing search for ${digits}-digit prime...`;
            this.ensureFunWorker().postMessage({
              type: 'find-prime',
              jobId: this.primeJobId,
              targetDigits: digits,
              startFrom,
            });
            this.render();
          },
          onCancelPrimeHunt: () => this.cancelFunWorker('prime'),
          onStartPiSearch: (dateIso, customDigits, depth) => {
            this.piBirthDate = dateIso;
            this.piCustomDigits = customDigits;
            this.piDepth = depth;
            this.piError = null;
            this.piResult = null;
            this.piRunning = true;
            this.piStartedAt = performance.now();
            this.piElapsedMs = 0;
            this.piJobId = `pi_${Date.now()}`;
            this.piPhase = `Computing ${depth.toLocaleString()} digits of Pi...`;
            this.ensureFunWorker().postMessage({
              type: 'pi-search',
              jobId: this.piJobId,
              dateIso,
              customDigits,
              depth,
            });
            this.render();
          },
          onCancelPiSearch: () => this.cancelFunWorker('pi'),
          onSendToCalculator: (expr) => {
            this.expression = expr;
            this.switchTab('calculator');
            this.evaluateExpression(expr);
          },
          onCopyText: (text, label) => this.copyText(text, label),
        },
      );
      return;
    }

    if (this.activeTab === 'ai-solver') {
      renderAISolverView(
        this.mainEl,
        {
          mode: this.aiMode,
          prompt: this.aiPrompt,
          loading: this.aiLoading,
          output: this.aiOutput,
          error: this.aiError,
          chatMessages: this.aiChatMessages,
          chatDraft: this.aiChatDraft,
          chatLoading: this.aiChatLoading,
          lastCalc: this.calcResult,
          serverConfig: this.serverConfig,
          isFounder: this.isFounder,
          listening: this.aiListening,
          settings: this.settings,
        },
        {
          onModeChange: (mode) => {
            this.aiMode = mode;
            this.aiError = null;
            this.render();
          },
          onPromptChange: (val) => {
            this.aiPrompt = val;
          },
          onSolveOffline: (prompt) => {
            this.aiPrompt = prompt;
            this.aiError = null;
            if (!prompt.trim()) {
              this.aiError = 'Enter a math problem to translate.';
              this.render();
              return;
            }
            const parsed = translateOfflineMath(prompt);
            if (!parsed) {
              this.aiOutput = null;
              this.aiError =
                'Could not parse that phrasing offline. Click "Translate with ApexNova AI" or add a BYOK API key in Settings.';
            } else {
              this.aiOutput = parsed;
              sound.calcDone();
            }
            this.render();
          },
          onSolve: async (prompt) => {
            if (!prompt.trim()) {
              this.aiError = 'Enter a word problem to translate.';
              this.render();
              return;
            }
            const prov = this.settings.byok.activeProvider;
            const cfg = AI_PROVIDERS.find((p) => p.id === prov) ?? AI_PROVIDERS[0];
            const key = this.settings.byok.keys[prov]?.trim() ?? '';
            const model = this.settings.byok.models[prov] || cfg.defaultModel;
            this.aiLoading = true;
            this.aiError = null;
            this.render();
            try {
              if (key) {
                this.aiOutput = await solveMathWordProblem(prov, key, model, prompt);
              } else if (this.serverConfig?.serverAI?.available) {
                this.aiOutput = await solveViaServerAI(prompt);
              } else {
                const offline = translateOfflineMath(prompt);
                if (offline) this.aiOutput = offline;
                else throw new Error('Add a BYOK key in Settings or connect a server AI secret.');
              }
              sound.calcDone();
            } catch (err) {
              this.aiError = err instanceof Error ? err.message : 'Translation failed.';
            } finally {
              this.aiLoading = false;
              this.render();
            }
          },
          onChatDraftChange: (val) => {
            this.aiChatDraft = val;
          },
          onSendChat: async (text) => {
            const clean = text.trim();
            if (!clean) return;
            this.aiChatDraft = '';
            this.aiError = null;
            this.aiChatMessages.push({
              id: `u_${Date.now()}`,
              role: 'user',
              content: clean,
              timestamp: Date.now(),
            });
            this.aiChatLoading = true;
            this.render();
            try {
              const res = await chatViaServerAI(
                this.aiChatMessages.map((m) => ({ role: m.role, content: m.content })),
              );
              this.aiChatMessages.push({
                id: `a_${Date.now()}`,
                role: 'assistant',
                content: res.reply,
                suggestedFormulas: res.suggestedFormulas,
                provider: res.provider,
                timestamp: Date.now(),
              });
              sound.calcDone();
            } catch (err) {
              this.aiError = err instanceof Error ? err.message : 'ApexNova AI chat error.';
            } finally {
              this.aiChatLoading = false;
              this.render();
            }
          },
          onClearChat: () => {
            this.aiChatMessages = [];
            this.aiError = null;
            this.render();
          },
          onExplainLastResult: async () => {
            if (!this.calcResult) return;
            const r = this.calcResult;
            this.aiMode = 'explain';
            this.aiError = null;
            this.aiChatLoading = true;
            this.render();
            try {
              const prompt = `Explain this giant calculation I just computed in InfinityCalc Pro: expression="${r.expression}", totalDigits=${r.totalDigits}, method="${r.method}", previewStart="${r.previewStart.slice(0, 60)}", exponentEstimate=${r.exponentEstimate}. Compare it to something cosmic or intuitive!`;
              const res = await chatViaServerAI([{ role: 'user', content: prompt }]);
              this.aiChatMessages.push({
                id: `exp_${Date.now()}`,
                role: 'assistant',
                content: res.reply,
                suggestedFormulas: res.suggestedFormulas,
                provider: res.provider,
                timestamp: Date.now(),
              });
              sound.calcDone();
            } catch (err) {
              this.aiError = err instanceof Error ? err.message : 'Could not explain result.';
            } finally {
              this.aiChatLoading = false;
              this.render();
            }
          },
          onToggleVoice: () => this.toggleVoiceInput(),
          onSendFormula: (formula) => {
            this.expression = formula;
            this.switchTab('calculator');
            this.evaluateExpression(formula);
          },
          onCopyText: (text, label) => this.copyText(text, label),
          onOpenSettingsBYOK: () => {
            this.switchTab('settings');
            window.setTimeout(() => {
              document.getElementById('byok-section')?.scrollIntoView({ behavior: 'smooth' });
            }, 60);
          },
          onOpenUpgrade: () => this.openUpgrade(),
        },
      );
      return;
    }

    if (this.activeTab === 'workspace') {
      renderWorkspaceView(this.mainEl, {
        getLastCalc: () => this.calcResult,
        getFullText: () => this.calcFullText,
        getAuthUser: () => this.authUser,
        onToast: (msg) => this.showToast(msg),
        onAuthChanged: () => {
          this.renderChrome();
        },
      });
      return;
    }

    renderSettingsView(
      this.mainEl,
      {
        settings: this.settings,
        detectedEditionId: this.detectedEditionId,
        activeEdition: this.activeEdition,
        pwaState: this.pwaState,
        gamepadName: this.gamepadName,
        testStatus: this.byokTestStatus,
        testingConnection: this.byokTesting,
        showKey: this.byokShowKey,
        draftKey: this.byokDraftKey,
        draftModel: this.byokDraftModel,
        isFounder: this.isFounder,
        founderEmailHint: this.serverConfig?.founderEmailHint || DEFAULT_FOUNDER_EMAIL,
        apexNovaAiUrl: this.serverConfig?.apexNovaAiUrl || APEXNOVA_AI_URL,
        authUser: this.authUser,
        cloudSyncText: this.lastCloudSyncText,
      },
      {
        onSelectTheme: (theme) => {
          const isLocked = ['gold', 'matrix', 'casio'].includes(theme) && !this.isPro;
          if (isLocked) {
            this.showToast('Unlock Pro or sign in as Founder to use this theme.');
            this.openUpgrade();
            return;
          }
          this.settings.theme = theme;
          this.persistSettings();
          this.render();
        },
        onToggleMute: (muted) => {
          this.settings.muted = muted;
          sound.setMuted(muted);
          this.persistSettings();
        },
        onToggleHaptics: (enabled) => {
          this.settings.haptics = enabled;
          sound.setHaptics(enabled);
          if (enabled) sound.vibrate(14);
          this.persistSettings();
        },
        onSelectEdition: (ed) => {
          this.settings.editionOverride = ed;
          this.persistSettings();
          this.render();
        },
        onSelectProvider: (prov: AIProviderId) => {
          this.settings.byok.activeProvider = prov;
          this.byokTestStatus = null;
          this.syncByokDraft();
          this.persistSettings();
          this.render();
        },
        onDraftKeyChange: (key) => {
          this.byokDraftKey = key;
        },
        onDraftModelChange: (model) => {
          this.byokDraftModel = model;
          this.settings.byok.models[this.settings.byok.activeProvider] = model;
          this.persistSettings();
        },
        onToggleShowKey: () => {
          this.byokShowKey = !this.byokShowKey;
          this.render();
        },
        onTestKey: async () => {
          const prov = this.settings.byok.activeProvider;
          this.byokTesting = true;
          this.byokTestStatus = null;
          this.render();
          this.byokTestStatus = await testBYOKConnection(prov, this.byokDraftKey, this.byokDraftModel);
          this.byokTesting = false;
          this.render();
        },
        onSaveKey: () => {
          const prov = this.settings.byok.activeProvider;
          this.settings.byok.keys[prov] = this.byokDraftKey.trim();
          this.settings.byok.models[prov] = this.byokDraftModel;
          this.persistSettings();
          this.byokTestStatus = {
            ok: true,
            message: `Saved ${prov} key locally in your browser.`,
          };
          this.showToast(`BYOK key saved for ${prov}.`);
          this.render();
        },
        onClearKey: () => {
          const prov = this.settings.byok.activeProvider;
          this.settings.byok.keys[prov] = '';
          this.byokDraftKey = '';
          this.byokTestStatus = { ok: true, message: `Cleared ${prov} key from localStorage.` };
          this.persistSettings();
          this.render();
        },
        onOpenUpgrade: () => this.openUpgrade(),
        onOpenPersonalize: () => this.openPersonalize(),
        onOpenFounder: () => this.openFounderConsole(),
        onOpenAccount: () => this.openAccount(),
        onOpenWorkspace: () => this.switchTab('workspace'),
        onOpenAbout: () => this.openAbout(),
      },
    );
  }
}

document.addEventListener('DOMContentLoaded', () => {
  const root = document.getElementById('root');
  if (root) {
    new InfinityCalcApp(root);
  }
});
