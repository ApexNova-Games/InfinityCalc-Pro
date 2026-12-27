import { APEXNOVA_AI_URL, DEFAULT_FOUNDER_EMAIL } from '../constants';
import type { FounderStatus, ServerPublicConfig } from '../types';
import type { FounderAnalyticsPayload, RevenueLedger, SubscriberRecord } from '../utils/serverApi';
import { escapeHtml } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';
import { renderFounderAnalyticsPanel } from './analyticsView';

export interface FounderViewState {
  serverConfig: ServerPublicConfig | null;
  authenticated: boolean;
  email: string;
  loading: boolean;
  error: string | null;
  message: string | null;
  status: FounderStatus | null;
  ledger: RevenueLedger | null;
  aiTestResult: { ok: boolean; message: string } | null;
  searchQuery: string;
  statusFilter: 'all' | 'active' | 'pending' | 'revoked';
  subTab: 'revenue' | 'analytics';
  analytics: FounderAnalyticsPayload | null;
  analyticsRange: '7d' | '30d' | 'all';
}

export interface FounderViewActions {
  onLogin: (code: string, email: string) => void;
  onLogout: () => void;
  onRefresh: () => void;
  onTestServerAI: () => void;
  onCreatePromo: (note: string) => void;
  onUpdateAnnouncement: (message: string) => void;
  onAddSubscriber: (payload: {
    name: string;
    email: string;
    plan: SubscriberRecord['plan'];
    method: SubscriberRecord['method'];
    amountINR: number;
    amountUSD: number;
    reference: string;
    status: SubscriberRecord['status'];
  }) => void;
  onUpdateSubscriber: (id: string, patch: { status?: SubscriberRecord['status']; plan?: SubscriberRecord['plan'] }) => void;
  onDeleteSubscriber: (id: string) => void;
  onFilterChange: (q: string, status: 'all' | 'active' | 'pending' | 'revoked') => void;
  onExportCsv: () => void;
  onCopyText: (val: string, label: string) => void;
  onOpenPersonalize: () => void;
  onSubTabChange: (tab: 'revenue' | 'analytics') => void;
  onAnalyticsRangeChange: (range: '7d' | '30d' | 'all') => void;
}

const PLAN_LABELS: Record<SubscriberRecord['plan'], string> = {
  free: 'Free Guest',
  'pro-lifetime': 'Pro Lifetime',
  'cosmetics-pack': 'Personalize Pack',
  founder: 'Founder Unlimited',
};

export function renderFounderView(
  container: HTMLElement,
  state: FounderViewState,
  actions: FounderViewActions,
): void {
  const emailHint = state.serverConfig?.founderEmailHint || DEFAULT_FOUNDER_EMAIL;
  const envLocked = Boolean(state.serverConfig?.founderCodeFromEnv);
  const claimed = Boolean(state.serverConfig?.founderClaimed);

  if (!state.authenticated) {
    container.innerHTML = `
      <div class="max-w-xl mx-auto flex flex-col gap-5">
        <div class="surface-card p-6 flex flex-col gap-4 border-amber-400/25">
          <div class="flex items-center gap-3">
            <span class="w-11 h-11 rounded-2xl flex items-center justify-center bg-amber-500/15 text-amber-300 border border-amber-400/30">${icons.crown}</span>
            <div>
              <h2 class="font-display text-xl font-bold tracking-tight">Founder Account Access</h2>
              <p class="text-xs text-[var(--text-muted)]">Owner email: <strong class="text-[var(--text)]">${escapeHtml(emailHint)}</strong></p>
            </div>
          </div>

          <div class="lcd-screen p-3.5 text-xs flex flex-col gap-1">
            ${
              envLocked
                ? `<strong style="color:var(--ok)">FOUNDER_CODE secret detected on server</strong>
                   <p class="opacity-80">Enter your secret Founder code to unlock revenue, subscribers, API key status, and all Pro cosmetics.</p>`
                : claimed
                  ? `<strong>Founder code claimed on server</strong>
                     <p class="opacity-80">Enter your Founder code to sign in. Tip: set <code class="font-mono">FOUNDER_CODE</code> in Settings → Secrets before public deployment.</p>`
                  : `<strong style="color:var(--warn)">First-run Founder setup</strong>
                     <p class="opacity-80">No <code class="font-mono">FOUNDER_CODE</code> secret is visible in this container yet. Choose a private Founder code below to claim ownership right now (hashed securely with scrypt on the server), or add <code class="font-mono">FOUNDER_CODE</code> in AI Studio Secrets.</p>`
            }
          </div>

          <form data-founder-login class="flex flex-col gap-3">
            <div>
              <label for="founder-email" class="block text-xs text-[var(--text-muted)] mb-1">Founder Email</label>
              <input
                id="founder-email"
                data-founder-email
                type="email"
                value="${escapeHtml(state.email || emailHint)}"
                required
                class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[42px]"
              />
            </div>
            <div>
              <label for="founder-code" class="block text-xs text-[var(--text-muted)] mb-1">
                ${envLocked || claimed ? 'Secret Founder Code' : 'Choose Your Founder Code (min 4 chars)'}
              </label>
              <input
                id="founder-code"
                data-founder-code
                type="password"
                minlength="4"
                required
                autocomplete="current-password"
                placeholder="${envLocked || claimed ? 'Enter FOUNDER_CODE' : 'Set your secret Founder code'}"
                class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs min-h-[42px]"
              />
            </div>
            ${state.error ? `<div class="p-3 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs" role="alert">${escapeHtml(state.error)}</div>` : ''}
            <button type="submit" class="btn-accent py-3 rounded-xl text-xs font-semibold min-h-[44px]" ${state.loading ? 'disabled' : ''}>
              ${state.loading ? 'Verifying...' : envLocked || claimed ? 'Unlock Founder Console' : 'Claim Founder Account'}
            </button>
          </form>

          <p class="text-[11px] text-[var(--text-muted)]">
            Your Founder session token stays strictly in memory (never written to localStorage) and locks automatically when you refresh or sign out.
          </p>
        </div>
      </div>
    `;

    container.querySelector<HTMLFormElement>('[data-founder-login]')?.addEventListener('submit', (e) => {
      e.preventDefault();
      sound.click();
      const email = container.querySelector<HTMLInputElement>('[data-founder-email]')?.value || emailHint;
      const code = container.querySelector<HTMLInputElement>('[data-founder-code]')?.value || '';
      actions.onLogin(code, email);
    });
    return;
  }

  const s = state.status;
  const ledger = state.ledger;
  const sum = ledger?.summary;
  const allSubs = ledger?.subscribers ?? [];
  const q = state.searchQuery.trim().toLowerCase();
  const filteredSubs = allSubs.filter((r) => {
    if (state.statusFilter !== 'all' && r.status !== state.statusFilter) return false;
    if (!q) return true;
    return (
      r.name.toLowerCase().includes(q) ||
      r.email.toLowerCase().includes(q) ||
      r.reference.toLowerCase().includes(q) ||
      r.plan.toLowerCase().includes(q)
    );
  });

  container.innerHTML = `
    <div class="max-w-6xl mx-auto flex flex-col gap-5">
      <!-- Founder Top Bar -->
      <div class="surface-card p-5 flex flex-wrap items-center justify-between gap-4 border-amber-400/30">
        <div class="flex items-center gap-3">
          <span class="w-11 h-11 rounded-2xl flex items-center justify-center bg-amber-500/20 text-amber-300 border border-amber-400/35">${icons.crown}</span>
          <div>
            <h2 class="font-display text-xl sm:text-2xl font-bold tracking-tight flex flex-wrap items-center gap-2">
              <span>Founder Command Center</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-400/30">ALL ACCESS UNLOCKED</span>
            </h2>
            <p class="text-xs text-[var(--text-muted)]">${escapeHtml(s?.email || state.email)} · Live UPI: <span class="font-mono text-[var(--text)]">${escapeHtml(s?.upiId || state.serverConfig?.upiId || '')}</span></p>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-f-personalize class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">${icons.palette}<span>Personalize</span></button>
          <a href="${APEXNOVA_AI_URL}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold flex items-center gap-1.5">${icons.sparkles}<span>ApexNova AI</span>${icons.externalLink}</a>
          <button type="button" data-f-refresh class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold">Refresh</button>
          <button type="button" data-f-logout class="px-3 py-2 rounded-xl text-xs font-semibold bg-[var(--key-danger)] text-[var(--key-danger-fg)]">Sign Out</button>
        </div>
      </div>

      ${state.message ? `<div class="p-3 rounded-xl bg-emerald-500/15 text-emerald-300 text-xs font-medium">${escapeHtml(state.message)}</div>` : ''}
      ${state.error ? `<div class="p-3 rounded-xl bg-[var(--key-danger)] text-[var(--key-danger-fg)] text-xs font-medium">${escapeHtml(state.error)}</div>` : ''}

      <div class="inline-flex p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] gap-1 w-fit">
        <button type="button" data-f-subtab="revenue" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold ${state.subTab === 'revenue' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'}">Revenue &amp; Subscribers</button>
        <button type="button" data-f-subtab="analytics" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 ${state.subTab === 'analytics' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'}">${icons.barChart}<span>Web Analytics &amp; Ads</span></button>
      </div>

      ${state.subTab === 'analytics' ? `<div data-f-analytics-host></div>` : ''}
      <div class="${state.subTab === 'analytics' ? 'hidden' : 'flex flex-col gap-5'}">

      <!-- Real Revenue & Subscriber KPIs -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="surface-card p-4 flex flex-col gap-1">
          <span class="text-[11px] text-[var(--text-muted)]">Verified Revenue (INR)</span>
          <strong class="font-mono text-2xl font-bold tabular-nums" style="color:var(--ok)">₹${(sum?.totalINR ?? 0).toLocaleString('en-IN')}</strong>
          <span class="text-[11px] font-mono text-[var(--text-muted)]">$${(sum?.totalUSD ?? 0).toFixed(2)} USD</span>
        </div>
        <div class="surface-card p-4 flex flex-col gap-1">
          <span class="text-[11px] text-[var(--text-muted)]">Active Paid Subscribers</span>
          <strong class="font-mono text-2xl font-bold tabular-nums" style="color:var(--accent)">${sum?.activeCount ?? 0}</strong>
          <span class="text-[11px] text-[var(--text-muted)]">${sum?.totalRecords ?? 0} total ledger entries</span>
        </div>
        <div class="surface-card p-4 flex flex-col gap-1">
          <span class="text-[11px] text-[var(--text-muted)]">Pending UTR Approvals</span>
          <strong class="font-mono text-2xl font-bold tabular-nums" style="color:var(--warn)">${sum?.pendingCount ?? 0}</strong>
          <span class="text-[11px] font-mono text-[var(--text-muted)]">₹${(sum?.pendingINR ?? 0).toLocaleString('en-IN')} awaiting review</span>
        </div>
        <div class="surface-card p-4 flex flex-col gap-1">
          <span class="text-[11px] text-[var(--text-muted)]">Guest AI Requests</span>
          <strong class="font-mono text-2xl font-bold tabular-nums">${s?.totalGuestAiRequests ?? 0}</strong>
          <span class="text-[11px] text-[var(--text-muted)]">${s?.activeFounderSessions ?? 1} active Founder session</span>
        </div>
      </div>

      <!-- Plan Breakdown -->
      <section class="surface-card p-5 flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <h3 class="text-sm font-semibold">Revenue Breakdown by Plan</h3>
          <span class="text-[11px] text-[var(--text-muted)]">Live figures computed directly from server ledger</span>
        </div>
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
          ${(['pro-lifetime', 'cosmetics-pack', 'founder', 'free'] as SubscriberRecord['plan'][])
            .map((plan) => {
              const b = sum?.byPlan?.[plan] ?? { count: 0, revenueINR: 0, revenueUSD: 0 };
              return `
                <div class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex flex-col gap-1">
                  <div class="text-xs font-semibold">${PLAN_LABELS[plan]}</div>
                  <div class="font-mono text-lg font-bold tabular-nums">${b.count} <span class="text-[11px] font-normal text-[var(--text-muted)]">active</span></div>
                  <div class="font-mono text-[11px] text-[var(--text-muted)]">₹${b.revenueINR.toLocaleString('en-IN')} · $${b.revenueUSD.toFixed(2)}</div>
                </div>`;
            })
            .join('')}
        </div>
      </section>

      <!-- Subscribers & Plans Backend Manager -->
      <section class="surface-card p-5 flex flex-col gap-4">
        <div class="flex flex-wrap items-center justify-between gap-3">
          <h3 class="text-base font-semibold flex items-center gap-2">${icons.users}<span>Subscribers &amp; Payment Ledger</span></h3>
          <div class="flex flex-wrap items-center gap-2">
            <input
              type="text"
              data-f-sub-search
              value="${escapeHtml(state.searchQuery)}"
              placeholder="Search name, email, UTR..."
              class="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs"
            />
            <select data-f-sub-filter class="px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs">
              <option value="all" ${state.statusFilter === 'all' ? 'selected' : ''}>All Statuses</option>
              <option value="active" ${state.statusFilter === 'active' ? 'selected' : ''}>Active</option>
              <option value="pending" ${state.statusFilter === 'pending' ? 'selected' : ''}>Pending</option>
              <option value="revoked" ${state.statusFilter === 'revoked' ? 'selected' : ''}>Revoked</option>
            </select>
            <button type="button" data-f-export-csv class="btn-secondary px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1">${icons.download}<span>Export CSV</span></button>
          </div>
        </div>

        <!-- Add Subscriber / Grant Plan Form -->
        <form data-f-add-sub class="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] grid grid-cols-1 sm:grid-cols-6 gap-2 items-end">
          <input name="name" type="text" placeholder="Buyer name" required class="px-2.5 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs" />
          <input name="email" type="email" placeholder="buyer@email.com" class="px-2.5 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs" />
          <select name="plan" class="px-2.5 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] text-xs">
            <option value="pro-lifetime">Pro Lifetime (₹199)</option>
            <option value="cosmetics-pack">Personalize Pack (₹99)</option>
            <option value="founder">Founder (Comp)</option>
            <option value="free">Free Guest</option>
          </select>
          <input name="amountINR" type="number" min="0" value="199" placeholder="₹ INR" class="px-2.5 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] font-mono text-xs" />
          <input name="reference" type="text" placeholder="UTR / Ref ID" class="px-2.5 py-2 rounded-lg bg-[var(--surface)] border border-[var(--border)] font-mono text-xs" />
          <button type="submit" class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 min-h-[36px]">${icons.plus}<span>Add</span></button>
        </form>

        ${
          filteredSubs.length === 0
            ? `<p class="text-xs text-[var(--text-muted)] py-6 text-center">No subscriber entries match yet. Real UPI checkouts, itch.io keys, and manually added plans will appear here immediately.</p>`
            : `<div class="overflow-x-auto digits-scroll">
                <table class="w-full text-xs border-collapse min-w-[680px]">
                  <thead>
                    <tr class="text-left text-[var(--text-muted)] border-b border-[var(--border)]">
                      <th class="py-2 pr-3 font-medium">Subscriber</th>
                      <th class="py-2 pr-3 font-medium">Plan</th>
                      <th class="py-2 pr-3 font-medium">Method / Ref</th>
                      <th class="py-2 pr-3 font-medium">Amount</th>
                      <th class="py-2 pr-3 font-medium">Status</th>
                      <th class="py-2 font-medium text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${filteredSubs
                      .map(
                        (r) => `
                        <tr class="border-b border-[var(--border)]/60">
                          <td class="py-2.5 pr-3">
                            <div class="font-semibold">${escapeHtml(r.name)}</div>
                            <div class="text-[11px] text-[var(--text-muted)]">${escapeHtml(r.email || '—')}</div>
                          </td>
                          <td class="py-2.5 pr-3">
                            <select data-f-plan="${r.id}" class="px-2 py-1 rounded bg-[var(--bg)] border border-[var(--border)] text-[11px]">
                              ${(['pro-lifetime', 'cosmetics-pack', 'founder', 'free'] as SubscriberRecord['plan'][])
                                .map((pl) => `<option value="${pl}" ${r.plan === pl ? 'selected' : ''}>${PLAN_LABELS[pl]}</option>`)
                                .join('')}
                            </select>
                          </td>
                          <td class="py-2.5 pr-3 font-mono text-[11px]">
                            <div>${escapeHtml(r.method.toUpperCase())} · ${escapeHtml(r.edition)}</div>
                            <div class="text-[var(--text-muted)]">${escapeHtml(r.reference)}</div>
                          </td>
                          <td class="py-2.5 pr-3 font-mono tabular-nums">₹${r.amountINR} / $${r.amountUSD.toFixed(2)}</td>
                          <td class="py-2.5 pr-3">
                            <span class="px-2 py-0.5 rounded text-[10px] font-mono font-semibold ${
                              r.status === 'active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : r.status === 'pending'
                                  ? 'bg-amber-500/15 text-amber-300'
                                  : 'bg-red-500/15 text-red-300'
                            }">${r.status.toUpperCase()}</span>
                          </td>
                          <td class="py-2.5 text-right whitespace-nowrap">
                            ${
                              r.status !== 'active'
                                ? `<button type="button" data-f-status="${r.id}:active" class="px-2 py-1 rounded text-[11px] font-semibold bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25 mr-1">Approve</button>`
                                : `<button type="button" data-f-status="${r.id}:revoked" class="px-2 py-1 rounded text-[11px] font-semibold bg-amber-500/15 text-amber-300 hover:bg-amber-500/25 mr-1">Revoke</button>`
                            }
                            <button type="button" data-f-del="${r.id}" class="px-2 py-1 rounded text-[11px] text-[var(--key-danger-fg)] hover:bg-[var(--key-danger)]">Del</button>
                          </td>
                        </tr>`,
                      )
                      .join('')}
                  </tbody>
                </table>
              </div>`
        }
      </section>

      <!-- Secrets Checklist + Promo Keys + Broadcast -->
      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section class="surface-card p-5 flex flex-col gap-3">
          <div class="flex items-center justify-between gap-2">
            <h3 class="text-sm font-semibold flex items-center gap-2">${icons.shield}<span>Secrets &amp; API Keys Readiness</span></h3>
            <button type="button" data-f-test-ai class="btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-semibold">Test Server AI</button>
          </div>
          <p class="text-[11px] text-[var(--text-muted)]">Raw secret values never leave the server. Add or update keys in AI Studio Settings → Secrets.</p>
          <div class="flex flex-col gap-1.5">
            ${(s?.secrets ?? [])
              .map(
                (sec) => `
                <div class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-2 text-xs">
                  <div>
                    <code class="font-mono font-semibold">${escapeHtml(sec.name)}</code>
                    <div class="text-[10px] text-[var(--text-muted)]">${escapeHtml(sec.purpose)}</div>
                  </div>
                  <span class="px-2 py-0.5 rounded font-mono text-[10px] ${sec.set ? 'bg-emerald-500/15 text-emerald-300' : 'bg-[var(--surface)] text-[var(--text-muted)]'}">
                    ${sec.set ? 'SET' : 'UNSET'}
                  </span>
                </div>`,
              )
              .join('')}
          </div>
          ${
            state.aiTestResult
              ? `<div class="p-2.5 rounded-lg text-xs ${state.aiTestResult.ok ? 'bg-emerald-500/15 text-emerald-300' : 'bg-amber-500/15 text-amber-300'}">${escapeHtml(state.aiTestResult.message)}</div>`
              : ''
          }
        </section>

        <div class="flex flex-col gap-4">
          <section class="surface-card p-5 flex flex-col gap-3">
            <h3 class="text-sm font-semibold">Live Broadcast Banner</h3>
            <form data-f-announce class="flex gap-2">
              <input
                name="msg"
                type="text"
                maxlength="180"
                value="${escapeHtml(s?.announcement || '')}"
                placeholder="Announcement shown to all users (leave blank to hide)"
                class="flex-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs"
              />
              <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold shrink-0">Publish</button>
            </form>
          </section>

          <section class="surface-card p-5 flex flex-col gap-3">
            <h3 class="text-sm font-semibold">Supporter &amp; Promo Key Generator</h3>
            <form data-f-promo class="flex gap-2">
              <input
                name="note"
                type="text"
                maxlength="60"
                placeholder="Note (e.g. Discord Giveaway, itch.io VIP)"
                class="flex-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs"
              />
              <button type="submit" class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold shrink-0">Generate Key</button>
            </form>
            <div class="flex flex-col gap-1.5 max-h-[160px] overflow-y-auto digits-scroll">
              ${(s?.promoCodes ?? []).length === 0
                ? `<p class="text-[11px] text-[var(--text-muted)]">Generated APEX-XXXX-XXXX license keys appear here.</p>`
                : (s?.promoCodes ?? [])
                    .map(
                      (pk) => `
                      <div class="px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex items-center justify-between gap-2 text-xs">
                        <div class="min-w-0">
                          <code class="font-mono font-semibold">${escapeHtml(pk.code)}</code>
                          <span class="text-[10px] text-[var(--text-muted)] ml-1.5">${escapeHtml(pk.note)}</span>
                        </div>
                        <button type="button" data-f-copy="${escapeHtml(pk.code)}" class="text-[11px] text-[var(--accent)] hover:underline shrink-0">Copy</button>
                      </div>`,
                    )
                    .join('')}
            </div>
          </section>
        </div>
      </div>
      </div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-f-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.onSubTabChange(btn.dataset.fSubtab as 'revenue' | 'analytics');
    });
  });

  if (state.subTab === 'analytics') {
    const host = container.querySelector<HTMLElement>('[data-f-analytics-host]');
    if (host) {
      renderFounderAnalyticsPanel(
        state.analytics,
        state.analyticsRange,
        actions.onAnalyticsRangeChange,
        host,
      );
    }
  }

  container.querySelector('[data-f-personalize]')?.addEventListener('click', () => actions.onOpenPersonalize());
  container.querySelector('[data-f-refresh]')?.addEventListener('click', () => actions.onRefresh());
  container.querySelector('[data-f-logout]')?.addEventListener('click', () => actions.onLogout());
  container.querySelector('[data-f-test-ai]')?.addEventListener('click', () => actions.onTestServerAI());
  container.querySelector('[data-f-export-csv]')?.addEventListener('click', () => actions.onExportCsv());

  container.querySelector<HTMLInputElement>('[data-f-sub-search]')?.addEventListener('change', (e) => {
    actions.onFilterChange((e.target as HTMLInputElement).value, state.statusFilter);
  });
  container.querySelector<HTMLSelectElement>('[data-f-sub-filter]')?.addEventListener('change', (e) => {
    actions.onFilterChange(state.searchQuery, (e.target as HTMLSelectElement).value as FounderViewState['statusFilter']);
  });

  container.querySelector<HTMLFormElement>('[data-f-add-sub]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    const inr = Number(fd.get('amountINR')) || 0;
    actions.onAddSubscriber({
      name: String(fd.get('name') || ''),
      email: String(fd.get('email') || ''),
      plan: String(fd.get('plan') || 'pro-lifetime') as SubscriberRecord['plan'],
      method: 'manual',
      amountINR: inr,
      amountUSD: Number((inr / 84).toFixed(2)),
      reference: String(fd.get('reference') || ''),
      status: 'active',
    });
  });

  container.querySelectorAll<HTMLSelectElement>('[data-f-plan]').forEach((sel) => {
    sel.addEventListener('change', () => {
      actions.onUpdateSubscriber(sel.dataset.fPlan || '', { plan: sel.value as SubscriberRecord['plan'] });
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-f-status]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const [id, st] = (btn.dataset.fStatus || '').split(':');
      if (id && st) actions.onUpdateSubscriber(id, { status: st as SubscriberRecord['status'] });
    });
  });
  container.querySelectorAll<HTMLButtonElement>('[data-f-del]').forEach((btn) => {
    btn.addEventListener('click', () => {
      actions.onDeleteSubscriber(btn.dataset.fDel || '');
    });
  });

  container.querySelector<HTMLFormElement>('[data-f-announce]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    actions.onUpdateAnnouncement(String(fd.get('msg') || ''));
  });

  container.querySelector<HTMLFormElement>('[data-f-promo]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const fd = new FormData(e.target as HTMLFormElement);
    actions.onCreatePromo(String(fd.get('note') || 'Supporter Key'));
  });

  container.querySelectorAll<HTMLButtonElement>('[data-f-copy]').forEach((btn) => {
    btn.addEventListener('click', () => actions.onCopyText(btn.dataset.fCopy || '', 'Copied promo key'));
  });
}
