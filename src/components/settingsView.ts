import {
  AI_PROVIDERS,
  APEXNOVA_APPS,
  PLATFORM_EDITIONS,
  PRO_PRICE_INR,
  PRO_PRICE_USD,
  STUDIO_NAME,
  THEMES,
} from '../constants';
import type {
  AIProviderId,
  AppSettings,
  PlatformEditionConfig,
  PlatformEditionId,
  ThemeId,
} from '../types';
import type { User } from 'firebase/auth';
import type { PWAState } from '../utils/pwa';
import { escapeHtml } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';

export interface SettingsViewState {
  settings: AppSettings;
  detectedEditionId: PlatformEditionId;
  activeEdition: PlatformEditionConfig;
  pwaState: PWAState;
  gamepadName: string | null;
  testStatus: { ok: boolean; message: string } | null;
  testingConnection: boolean;
  showKey: boolean;
  draftKey: string;
  draftModel: string;
  isFounder: boolean;
  founderEmailHint: string;
  apexNovaAiUrl: string;
  authUser: User | null;
  cloudSyncText: string;
}

export interface SettingsViewActions {
  onSelectTheme: (theme: ThemeId) => void;
  onToggleMute: (muted: boolean) => void;
  onToggleHaptics: (enabled: boolean) => void;
  onSelectEdition: (edition: PlatformEditionId | 'auto') => void;
  onSelectProvider: (provider: AIProviderId) => void;
  onDraftKeyChange: (key: string) => void;
  onDraftModelChange: (model: string) => void;
  onToggleShowKey: () => void;
  onTestKey: () => void;
  onSaveKey: () => void;
  onClearKey: () => void;
  onOpenUpgrade: () => void;
  onOpenPersonalize: () => void;
  onOpenFounder: () => void;
  onOpenAccount: () => void;
  onOpenWorkspace: () => void;
  onOpenAbout: () => void;
}

export function renderSettingsView(
  container: HTMLElement,
  state: SettingsViewState,
  actions: SettingsViewActions,
): void {
  const isPro = state.settings.proUnlocked || state.settings.demoProMode || state.isFounder;
  const activeProvId = state.settings.byok.activeProvider;
  const provCfg = AI_PROVIDERS.find((p) => p.id === activeProvId) ?? AI_PROVIDERS[0];
  const savedKey = state.settings.byok.keys[activeProvId] ?? '';
  const detectedCfg = PLATFORM_EDITIONS.find((e) => e.id === state.detectedEditionId) ?? PLATFORM_EDITIONS[0];

  const offlineStatusBlock = `<span class="text-[11px] font-mono text-[var(--text-muted)]">${state.pwaState.isOnline ? 'Local engine ready · Works offline' : 'Offline mode active'}</span>`;

  container.innerHTML = `
    <div class="flex flex-col gap-5 max-w-5xl mx-auto">
      <div class="flex flex-col gap-1">
        <h2 class="font-display text-2xl font-bold tracking-tight">Settings</h2>
        <p class="text-xs text-[var(--text-muted)]">Personalize wallpapers &amp; icons, manage Founder revenue &amp; plans, configure BYOK AI keys, and switch storefront editions.</p>
      </div>

      <!-- Firebase Account & Guest Mode Card -->
      <section class="surface-card p-5 flex flex-wrap items-center justify-between gap-4 border-[var(--border-strong)]" aria-label="Account and cloud sync">
        <div class="flex items-center gap-3 min-w-[240px] flex-1">
          ${
            state.authUser?.photoURL && state.authUser.photoURL.startsWith('https://')
              ? `<img src="${escapeHtml(state.authUser.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-11 h-11 rounded-full object-cover border border-[var(--border)] shrink-0" />`
              : `<div class="w-11 h-11 rounded-full bg-[var(--accent-soft)] font-bold text-sm flex items-center justify-center shrink-0" style="color:var(--accent)">${escapeHtml((state.authUser?.displayName || state.authUser?.email || 'G').trim().charAt(0).toUpperCase())}</div>`
          }
          <div class="min-w-0">
            <div class="text-sm font-semibold flex items-center gap-2 flex-wrap">
              <span>${state.authUser ? escapeHtml(state.authUser.displayName || 'Google Account') : 'Guest Mode (Local)'}</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono ${state.authUser ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[var(--bg)] text-[var(--text-muted)] border border-[var(--border)]'}">${state.authUser ? 'FIREBASE SYNCED' : 'NO SIGN-UP NEEDED'}</span>
            </div>
            <p class="text-xs text-[var(--text-muted)] truncate">
              ${state.authUser ? `${escapeHtml(state.authUser.email || '')} · ${escapeHtml(state.cloudSyncText)}` : 'Sign in with Google via Firebase to sync history, themes &amp; personalization across devices.'}
            </p>
          </div>
        </div>
        <button type="button" data-open-account class="${state.authUser ? 'btn-secondary' : 'btn-accent'} px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] whitespace-nowrap">
          ${state.authUser ? 'Manage Account & Sync' : 'Sign In with Google'}
        </button>
      </section>

      <!-- Quick Hubs: Personalize Studio, Workspace Hub, Founder Command Center & ApexNova AI -->
      <div class="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-3">
        <button type="button" data-open-personalize class="surface-card p-4 text-left flex flex-col gap-2 hover:border-[var(--accent)] transition-colors">
          <div class="flex items-center justify-between gap-2">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--accent-soft)]" style="color:var(--accent)">${icons.palette}</span>
            <span class="text-[10px] font-mono text-[var(--text-muted)]">${isPro ? 'ALL UNLOCKED' : 'PRO + FREE'}</span>
          </div>
          <div class="text-sm font-semibold">Personalize Studio</div>
          <p class="text-[11px] text-[var(--text-muted)]">WhatsApp-style wallpapers, custom app icons, keypad shapes, accents, fonts &amp; sound packs.</p>
        </button>

        <button type="button" data-open-workspace class="surface-card p-4 text-left flex flex-col gap-2 hover:border-[var(--accent)] transition-colors">
          <div class="flex items-center justify-between gap-2">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--accent-soft)]" style="color:var(--accent)">${icons.workspace}</span>
            <span class="text-[10px] font-mono text-[var(--text-muted)]">13+ APPS</span>
          </div>
          <div class="text-sm font-semibold">Google Workspace Hub</div>
          <p class="text-[11px] text-[var(--text-muted)]">Drive, Picker, Docs, Sheets, Slides, Forms, Gmail, Calendar, Tasks, Chat, Meet, Contacts &amp; Classroom.</p>
        </button>

        <button type="button" data-open-founder class="surface-card p-4 text-left flex flex-col gap-2 border-amber-400/25 hover:border-amber-400/60 transition-colors">
          <div class="flex items-center justify-between gap-2">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center bg-amber-500/15 text-amber-300">${icons.crown}</span>
            <span class="text-[10px] font-mono ${state.isFounder ? 'text-emerald-300' : 'text-amber-300'}">${state.isFounder ? 'SIGNED IN' : 'OWNER'}</span>
          </div>
          <div class="text-sm font-semibold">Founder Console &amp; Revenue</div>
          <p class="text-[11px] text-[var(--text-muted)]">Subscribers ledger, live revenue, UTR approvals, promo keys &amp; Secrets check (${escapeHtml(state.founderEmailHint)}).</p>
        </button>

        <a href="${escapeHtml(state.apexNovaAiUrl)}" target="_blank" rel="noopener noreferrer" class="surface-card p-4 text-left flex flex-col gap-2 hover:border-[var(--accent)] transition-colors">
          <div class="flex items-center justify-between gap-2">
            <span class="w-9 h-9 rounded-xl flex items-center justify-center bg-[var(--accent-soft)]" style="color:var(--accent)">${icons.sparkles}</span>
            <span class="text-[10px] font-mono text-[var(--text-muted)] inline-flex items-center gap-1">LAUNCH ${icons.externalLink}</span>
          </div>
          <div class="text-sm font-semibold">ApexNova AI App</div>
          <p class="text-[11px] text-[var(--text-muted)]">Open your standalone ApexNova AI assistant directly in a new tab.</p>
        </a>
      </div>

      <!-- ApexNova Apps Directory -->
      <section class="surface-card p-4 flex flex-col gap-3" aria-label="ApexNova ecosystem links">
        <div class="flex items-center justify-between gap-2">
          <h3 class="text-sm font-semibold">ApexNova Apps &amp; AI Assistants</h3>
          <span class="text-[10px] font-mono text-[var(--text-muted)]">EXTERNAL LINKS</span>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
          ${APEXNOVA_APPS.map(
            (app) => `
            <a
              href="${escapeHtml(app.url)}"
              target="_blank"
              rel="noopener noreferrer"
              class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors flex items-center justify-between gap-2"
            >
              <div class="min-w-0">
                <div class="text-xs font-semibold truncate">${escapeHtml(app.name)}</div>
                <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(app.subtitle)}</div>
              </div>
              <span class="text-[var(--accent)] shrink-0">${icons.externalLink}</span>
            </a>`,
          ).join('')}
        </div>
      </section>

      <!-- Pro Unlock & Preferences -->
      <section class="surface-card p-5 flex flex-col gap-4" aria-label="Pro license and device preferences">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div class="flex flex-col gap-1 flex-1 min-w-[240px]">
            <h3 class="text-base font-semibold flex items-center gap-2">
              ${icons.crown}
              <span>InfinityCalc Pro · ${PRO_PRICE_USD} / ${PRO_PRICE_INR} Lifetime</span>
            </h3>
            <p class="text-xs text-[var(--text-muted)]">
              Unlocks unlimited million-digit .txt downloads, Sovereign Gold, Cyberpunk Matrix &amp; Retro Casio themes, all arcade mini-games, and priority AI solver workflows.
            </p>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${
              isPro
                ? `<span class="text-xs font-mono font-semibold text-[var(--ok)] flex items-center gap-1">${icons.check}<span>${state.settings.proUnlocked ? 'Pro Active' : 'Demo Pro Active'}</span></span>`
                : `<button type="button" data-open-upgrade class="btn-accent px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] whitespace-nowrap">Upgrade to Pro</button>`
            }
          </div>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-4 pt-3 border-t border-[var(--border)]">
          <div class="flex flex-wrap items-center gap-5">
            <label class="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                data-toggle-haptics
                ${state.settings.haptics ? 'checked' : ''}
                class="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
              <span class="text-xs text-[var(--text)]">Keypad haptic vibration</span>
            </label>
            <label class="flex items-center gap-2.5 cursor-pointer">
              <input
                type="checkbox"
                data-toggle-mute
                ${state.settings.muted ? 'checked' : ''}
                class="w-4 h-4 accent-[var(--accent)] cursor-pointer"
              />
              <span class="text-xs text-[var(--text-muted)]">Mute sound effects</span>
            </label>
          </div>
          ${offlineStatusBlock}
        </div>
      </section>

      <!-- Themes -->
      <section class="surface-card p-5 flex flex-col gap-4" aria-label="Calculator themes">
        <div>
          <h3 class="text-base font-semibold">Calculator Themes</h3>
          <p class="text-xs text-[var(--text-muted)]">Switch visual styling across the keypad, LCD display, and workspace.</p>
        </div>
        <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5">
          ${THEMES.map((t) => {
            const locked = t.isPro && !isPro;
            const active = state.settings.theme === t.id;
            return `
              <button
                type="button"
                data-select-theme="${t.id}"
                class="text-left p-3 rounded-xl border transition-all flex flex-col gap-2 min-h-[96px] ${
                  active
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                }"
              >
                <div class="flex items-center justify-between gap-2 w-full">
                  <div class="flex items-center gap-1" aria-hidden="true">
                    <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.swatchBg}"></span>
                    <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.swatchSurface}"></span>
                    <span class="w-4 h-4 rounded-full border border-white/20" style="background:${t.swatchAccent}"></span>
                  </div>
                  <span class="text-[10px] font-mono text-[var(--text-muted)]">${locked ? 'Pro' : active ? 'Active' : 'Free'}</span>
                </div>
                <div>
                  <div class="text-xs font-semibold">${escapeHtml(t.name)}</div>
                  <div class="text-[11px] text-[var(--text-muted)] leading-snug mt-0.5">${escapeHtml(t.subtitle)}</div>
                </div>
              </button>`;
          }).join('')}
        </div>
      </section>

      <!-- Multi-Platform Store & Edition Switcher -->
      <section class="surface-card p-5 flex flex-col gap-4" aria-label="Platform and store edition">
        <div class="flex flex-wrap items-start justify-between gap-2">
          <div>
            <h3 class="text-base font-semibold">Platform &amp; Store Edition Switcher</h3>
            <p class="text-xs text-[var(--text-muted)]">
              Auto-detected: <strong class="text-[var(--text)]">${escapeHtml(detectedCfg.name)}</strong> · Active: <strong style="color:var(--accent)">${escapeHtml(state.activeEdition.name)}</strong>
            </p>
          </div>
          <button
            type="button"
            data-select-edition="auto"
            class="btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-semibold ${state.settings.editionOverride === 'auto' ? 'border-[var(--accent)] text-[var(--accent)]' : ''}"
          >Auto-Detect</button>
        </div>

        <div class="grid grid-cols-2 sm:grid-cols-4 gap-2">
          ${PLATFORM_EDITIONS.map((ed) => {
            const selected =
              state.settings.editionOverride === ed.id ||
              (state.settings.editionOverride === 'auto' && state.detectedEditionId === ed.id);
            return `
              <button
                type="button"
                data-select-edition="${ed.id}"
                class="text-left p-2.5 rounded-xl border text-xs transition-colors min-h-[58px] ${
                  selected
                    ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                    : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                }"
              >
                <div class="font-semibold truncate">${escapeHtml(ed.shortName)}</div>
                <div class="text-[10px] text-[var(--text-muted)] truncate mt-0.5">${escapeHtml(ed.category.toUpperCase())}</div>
              </button>`;
          }).join('')}
        </div>

        <div class="lcd-screen p-3.5 flex flex-col gap-1.5 text-xs">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <strong>${escapeHtml(state.activeEdition.bridgeLabel)}</strong>
            <span class="font-mono text-[11px] opacity-80">External UPI: ${state.activeEdition.allowsExternalUPI ? 'Enabled' : 'Hidden (Store Policy)'}</span>
          </div>
          <p class="opacity-85 text-[11px]">${escapeHtml(state.activeEdition.policyNote)}</p>
          ${
            state.activeEdition.isConsole
              ? `<p class="font-mono text-[11px] pt-1" style="color:var(--accent)">Gamepad mode active: ${escapeHtml(state.gamepadName ?? 'Waiting for controller input · Arrow keys also supported')} · TV safe-zone margins applied.</p>`
              : ''
          }
        </div>
      </section>

      <!-- Bring Your Own API Key (BYOK) -->
      <section class="surface-card p-5 flex flex-col gap-4" id="byok-section" aria-label="Bring your own API key">
        <div>
          <h3 class="text-base font-semibold">Bring Your Own API Key (BYOK)</h3>
          <p class="text-xs text-[var(--text-muted)]">
            Keys are stored strictly in your browser's localStorage and never leave your device except when calling the selected AI provider.
          </p>
        </div>

        <div class="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)] w-fit">
          ${AI_PROVIDERS.map(
            (p) => `
            <button
              type="button"
              data-select-provider="${p.id}"
              class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap min-h-[38px] ${
                activeProvId === p.id
                  ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                  : 'text-[var(--text-muted)] hover:text-[var(--text)]'
              }"
            >${escapeHtml(p.name)}</button>`,
          ).join('')}
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3">
          <div class="sm:col-span-5">
            <label for="byok-model-select" class="block text-xs text-[var(--text-muted)] mb-1">Model</label>
            <select id="byok-model-select" data-byok-model-select class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs min-h-[42px]">
              ${provCfg.models
                .map((m) => `<option value="${escapeHtml(m)}" ${state.draftModel === m ? 'selected' : ''}>${escapeHtml(m)}</option>`)
                .join('')}
            </select>
          </div>
          <div class="sm:col-span-7">
            <label for="byok-key-input" class="block text-xs text-[var(--text-muted)] mb-1">${escapeHtml(provCfg.name)} API Key</label>
            <div class="flex gap-2">
              <input
                id="byok-key-input"
                data-byok-key-input
                type="${state.showKey ? 'text' : 'password'}"
                value="${escapeHtml(state.draftKey)}"
                placeholder="${escapeHtml(provCfg.placeholder)}"
                autocomplete="off"
                class="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs min-h-[42px]"
              />
              <button type="button" data-byok-toggle-vis class="btn-secondary px-3 rounded-xl text-xs min-h-[42px]">${state.showKey ? 'Hide' : 'Show'}</button>
            </div>
          </div>
        </div>

        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-byok-save class="btn-accent px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px]">Save Key</button>
          <button type="button" data-byok-test class="btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px]" ${state.testingConnection ? 'disabled' : ''}>
            ${state.testingConnection ? 'Testing...' : 'Test Connection'}
          </button>
          <button type="button" data-byok-clear class="btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px]">Clear Key</button>
          <a
            href="${escapeHtml(provCfg.keyUrl)}"
            target="_blank"
            rel="noopener noreferrer"
            class="text-xs underline text-[var(--accent)] ml-auto flex items-center gap-1"
          >
            <span>${escapeHtml(provCfg.keyUrlLabel)}</span>${icons.externalLink}
          </a>
        </div>

        <div class="flex flex-wrap items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
          <span>${savedKey ? `Saved locally in browser (${savedKey.slice(0, 6)}…)` : 'No key saved for this provider yet.'}</span>
          <span>${escapeHtml(provCfg.hint)}</span>
        </div>

        ${
          state.testStatus
            ? `<div class="p-3 rounded-xl text-xs font-medium ${state.testStatus.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}" role="status">${escapeHtml(state.testStatus.message)}</div>`
            : ''
        }
      </section>

      <!-- About, Honest Legal Docs & Website -->
      <section class="surface-card p-5 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h3 class="text-sm font-semibold">Powered by ${STUDIO_NAME}</h3>
            <p class="text-xs text-[var(--text-muted)]">InfinityCalc Pro · Guest Mode requires zero sign-up. Zero-timeout math runs 100% locally offline.</p>
          </div>
          <button type="button" data-open-about class="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">About &amp; Store Notes</button>
        </div>
        <div class="flex flex-wrap items-center gap-2.5 pt-3 border-t border-[var(--border)]">
          <a href="/website.html" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px]">
            <span>Official Website</span>${icons.externalLink}
          </a>
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px]">
            <span>Privacy Policy</span>${icons.externalLink}
          </a>
          <a href="/terms.html" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px]">
            <span>Terms of Service</span>${icons.externalLink}
          </a>
        </div>
      </section>
    </div>
  `;

  container.querySelector('[data-open-upgrade]')?.addEventListener('click', () => actions.onOpenUpgrade());
  container.querySelector('[data-open-personalize]')?.addEventListener('click', () => actions.onOpenPersonalize());
  container.querySelector('[data-open-founder]')?.addEventListener('click', () => actions.onOpenFounder());
  container.querySelector('[data-open-account]')?.addEventListener('click', () => actions.onOpenAccount());
  container.querySelector('[data-open-workspace]')?.addEventListener('click', () => actions.onOpenWorkspace());
  container.querySelector('[data-open-about]')?.addEventListener('click', () => actions.onOpenAbout());

  container.querySelector<HTMLInputElement>('[data-toggle-haptics]')?.addEventListener('change', (e) => {
    actions.onToggleHaptics((e.target as HTMLInputElement).checked);
  });
  container.querySelector<HTMLInputElement>('[data-toggle-mute]')?.addEventListener('change', (e) => {
    actions.onToggleMute((e.target as HTMLInputElement).checked);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-select-theme]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectTheme(btn.dataset.selectTheme as ThemeId);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-select-edition]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectEdition(btn.dataset.selectEdition as PlatformEditionId | 'auto');
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-select-provider]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectProvider(btn.dataset.selectProvider as AIProviderId);
    });
  });

  container.querySelector<HTMLSelectElement>('[data-byok-model-select]')?.addEventListener('change', (e) => {
    actions.onDraftModelChange((e.target as HTMLSelectElement).value);
  });

  const keyInp = container.querySelector<HTMLInputElement>('[data-byok-key-input]');
  keyInp?.addEventListener('input', () => actions.onDraftKeyChange(keyInp.value));

  container.querySelector('[data-byok-toggle-vis]')?.addEventListener('click', () => actions.onToggleShowKey());
  container.querySelector('[data-byok-save]')?.addEventListener('click', () => {
    sound.click();
    actions.onSaveKey();
  });
  container.querySelector('[data-byok-test]')?.addEventListener('click', () => actions.onTestKey());
  container.querySelector('[data-byok-clear]')?.addEventListener('click', () => actions.onClearKey());
}
