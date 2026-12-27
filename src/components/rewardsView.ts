import {
  REWARD_CATEGORIES,
  formatRemainingDuration,
  isEntitlementActive,
  type RewardCategory,
  type RewardDefinition,
  type RewardEntitlement,
  type RewardHistoryEntry,
} from '../rewards/catalog';
import { escapeHtml } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';

export interface RewardsViewState {
  catalog: RewardDefinition[];
  entitlements: RewardEntitlement[];
  history: RewardHistoryEntry[];
  categoryFilter: RewardCategory | 'all';
  providerConfigured: boolean;
  providerName: string;
  honestyNote: string;
  selectedReward: RewardDefinition | null;
  busy: boolean;
  notice: string | null;
  error: string | null;
}

export interface RewardsViewActions {
  onSelectCategory: (cat: RewardCategory | 'all') => void;
  onRefresh: () => void;
  onOpenOptIn: (reward: RewardDefinition) => void;
  onConfirmStart: (reward: RewardDefinition) => void;
  onDecline: (reward: RewardDefinition) => void;
  onCloseModal: () => void;
}

export function renderRewardsView(
  container: HTMLElement,
  state: RewardsViewState,
  actions: RewardsViewActions,
): void {
  const activeEnts = state.entitlements.filter((e) => isEntitlementActive(e));
  const filtered =
    state.categoryFilter === 'all'
      ? state.catalog
      : state.catalog.filter((r) => r.category === state.categoryFilter);

  const modalHtml = state.selectedReward
    ? `
      <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-labelledby="reward-modal-title">
        <div class="surface-card max-w-md w-full p-5 flex flex-col gap-3.5 border-[var(--accent)]/40 shadow-2xl">
          <div class="flex items-start justify-between gap-3">
            <div>
              <h3 id="reward-modal-title" class="font-display text-lg font-bold">${escapeHtml(state.selectedReward.title)}</h3>
              <p class="text-[11px] font-mono text-[var(--text-muted)] uppercase">${escapeHtml(state.selectedReward.category)} · Limit ${state.selectedReward.dailyLimit}/day</p>
            </div>
            <button type="button" data-rw-close aria-label="Close" class="p-1 text-[var(--text-muted)] hover:text-[var(--text)]">${icons.close}</button>
          </div>
          <p class="text-xs text-[var(--text-muted)] leading-relaxed">${escapeHtml(state.selectedReward.description)}</p>
          <div class="lcd-screen p-3 text-[11px] flex flex-col gap-1">
            <strong style="color:${state.providerConfigured ? 'var(--ok)' : 'var(--warn)'}">
              ${state.providerConfigured ? 'Verified Provider Ready' : 'External Rewarded Provider Required'}
            </strong>
            <p class="opacity-85">
              ${
                state.providerConfigured
                  ? 'Clicking Opt In issues a single-use server nonce. The reward activates only after a signed completion webhook confirms you finished watching.'
                  : 'Google AdSense display tags cannot issue rewarded completions. You can opt in to test issuing a signed single-use nonce, or decline anytime — no fake reward will be granted.'
              }
            </p>
          </div>
          <div class="flex items-center justify-end gap-2 pt-1">
            <button type="button" data-rw-decline class="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Decline</button>
            <button type="button" data-rw-confirm class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]" ${state.busy ? 'disabled' : ''}>
              ${state.busy ? 'Starting...' : 'Opt In & Request Verification'}
            </button>
          </div>
        </div>
      </div>`
    : '';

  container.innerHTML = `
    <div class="max-w-6xl mx-auto flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 class="font-display text-2xl font-bold tracking-tight flex items-center gap-2">
            ${icons.gift}<span>Rewards Centre</span>
          </h2>
          <p class="text-xs text-[var(--text-muted)]">Optional non-monetary calculator perks — never required for core math, never granted from client timers.</p>
        </div>
        <button type="button" data-rw-refresh class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold">Refresh Status</button>
      </div>

      <!-- Honest Provider Status -->
      <div class="surface-card p-4 border-amber-400/30 flex flex-col gap-1.5 text-xs">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <strong style="color:${state.providerConfigured ? 'var(--ok)' : 'var(--warn)'}">
            ${escapeHtml(state.providerName)}
          </strong>
          <span class="font-mono text-[10px] px-2 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)]">
            ${state.catalog.length} perks · Non-monetary only
          </span>
        </div>
        <p class="text-[11px] text-[var(--text-muted)] leading-relaxed">${escapeHtml(state.honestyNote)}</p>
      </div>

      ${state.notice ? `<div class="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-xs">${escapeHtml(state.notice)}</div>` : ''}
      ${state.error ? `<div class="p-3 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs" role="alert">${escapeHtml(state.error)}</div>` : ''}

      <!-- Active Rewards -->
      <section class="surface-card p-4 flex flex-col gap-2.5">
        <h3 class="text-sm font-semibold">Active Perks (${activeEnts.length})</h3>
        ${
          activeEnts.length === 0
            ? `<p class="text-xs text-[var(--text-muted)]">No active verified rewards yet. Core calculator, Math Lab, and offline tools remain 100% free.</p>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${activeEnts
                  .map(
                    (e) => `
                    <div class="p-3 rounded-xl bg-[var(--bg)] border border-emerald-400/30 flex flex-col gap-1">
                      <div class="text-xs font-semibold">${escapeHtml(e.title)}</div>
                      <div class="text-[11px] font-mono text-emerald-300">${escapeHtml(formatRemainingDuration(e))}</div>
                    </div>`,
                  )
                  .join('')}
              </div>`
        }
      </section>

      <!-- Category Filter -->
      <div class="flex flex-wrap gap-1.5">
        ${REWARD_CATEGORIES.map(
          (c) => `
          <button type="button" data-rw-cat="${c.id}" class="px-3 py-1.5 rounded-lg text-xs font-semibold whitespace-nowrap ${
            state.categoryFilter === c.id
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'bg-[var(--surface)] border border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text)]'
          }">${escapeHtml(c.label)}</button>`,
        ).join('')}
      </div>

      <!-- Catalogue Grid -->
      <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
        ${filtered
          .map(
            (r) => `
            <article class="surface-card p-4 flex flex-col justify-between gap-3">
              <div class="flex flex-col gap-1.5">
                <div class="flex items-center justify-between gap-2 text-[10px] font-mono uppercase text-[var(--text-muted)]">
                  <span>${escapeHtml(r.category)}</span>
                  <span>${r.dailyLimit}/day · ${r.durationMinutes > 0 ? `${Math.round(r.durationMinutes / 60)}h` : `${r.credits} credits`}</span>
                </div>
                <h3 class="text-sm font-semibold leading-snug">${escapeHtml(r.title)}</h3>
                <p class="text-[11px] text-[var(--text-muted)] leading-relaxed">${escapeHtml(r.description)}</p>
              </div>
              <button type="button" data-rw-open="${escapeHtml(r.id)}" class="btn-secondary w-full py-2 rounded-xl text-xs font-semibold min-h-[38px]">
                View &amp; Opt In
              </button>
            </article>`,
          )
          .join('')}
      </div>

      <!-- History Ledger -->
      <section class="surface-card p-4 flex flex-col gap-2">
        <h3 class="text-sm font-semibold">Reward Activity Ledger</h3>
        ${
          state.history.length === 0
            ? `<p class="text-xs text-[var(--text-muted)]">Your opt-ins, declines, verified grants, and expirations appear here.</p>`
            : `<div class="flex flex-col gap-1 max-h-[220px] overflow-y-auto digits-scroll">
                ${state.history
                  .slice(0, 25)
                  .map(
                    (h) => `
                    <div class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <div class="min-w-0">
                        <strong class="font-mono uppercase text-[10px] mr-1.5">${escapeHtml(h.event)}</strong>
                        <span>${escapeHtml(h.title)}</span>
                        <span class="text-[var(--text-muted)] ml-1">— ${escapeHtml(h.detail)}</span>
                      </div>
                      <span class="font-mono text-[10px] text-[var(--text-muted)] shrink-0">${new Date(h.timestamp).toLocaleString()}</span>
                    </div>`,
                  )
                  .join('')}
              </div>`
        }
      </section>
      ${modalHtml}
    </div>
  `;

  container.querySelector('[data-rw-refresh]')?.addEventListener('click', () => {
    sound.click();
    actions.onRefresh();
  });
  container.querySelectorAll<HTMLButtonElement>('[data-rw-cat]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectCategory(btn.dataset.rwCat as RewardCategory | 'all');
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-rw-open]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const rw = state.catalog.find((r) => r.id === btn.dataset.rwOpen);
      if (rw) {
        sound.click();
        actions.onOpenOptIn(rw);
      }
    });
  });
  container.querySelector('[data-rw-close]')?.addEventListener('click', () => actions.onCloseModal());
  container.querySelector('[data-rw-decline]')?.addEventListener('click', () => {
    if (state.selectedReward) actions.onDecline(state.selectedReward);
  });
  container.querySelector('[data-rw-confirm]')?.addEventListener('click', () => {
    if (state.selectedReward) actions.onConfirmStart(state.selectedReward);
  });
}
