import type { FounderAnalyticsPayload } from '../utils/serverApi';
import { escapeHtml } from '../utils/format';

function renderBarList(entries: Record<string, number>, emptyLabel: string): string {
  const rows = Object.entries(entries).sort((a, b) => b[1] - a[1]);
  if (rows.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)]">${escapeHtml(emptyLabel)}</p>`;
  }
  const maxVal = Math.max(1, ...rows.map((r) => r[1]));
  return rows
    .map(([label, val]) => {
      const pct = Math.max(3, (val / maxVal) * 100);
      return `
        <div class="flex flex-col gap-1 text-xs">
          <div class="flex items-center justify-between gap-2">
            <span class="font-mono truncate">${escapeHtml(label)}</span>
            <span class="font-mono tabular-nums text-[var(--text-muted)]">${val.toLocaleString()}</span>
          </div>
          <div class="w-full h-2 rounded bg-[var(--bg)] overflow-hidden">
            <div class="h-full rounded" style="width:${pct.toFixed(1)}%;background:var(--accent)"></div>
          </div>
        </div>`;
    })
    .join('');
}

function renderDailySvgChart(daily: Array<{ day: string; visits: number; pageViews: number }>): string {
  if (daily.length === 0) {
    return `<p class="text-xs text-[var(--text-muted)] py-6 text-center">No aggregate visits recorded in this range yet.</p>`;
  }
  const w = 640;
  const h = 150;
  const padBottom = 22;
  const maxV = Math.max(1, ...daily.map((d) => Math.max(d.visits, d.pageViews)));
  const slotW = w / Math.max(1, daily.length);
  const barW = Math.max(4, Math.min(28, slotW * 0.42));

  const bars = daily
    .map((d, idx) => {
      const x = idx * slotW + slotW * 0.08;
      const pvH = (d.pageViews / maxV) * (h - padBottom - 10);
      const visH = (d.visits / maxV) * (h - padBottom - 10);
      const label = idx % Math.max(1, Math.ceil(daily.length / 6)) === 0 ? d.day.slice(5) : '';
      return `
        <rect x="${x.toFixed(1)}" y="${(h - padBottom - pvH).toFixed(1)}" width="${barW.toFixed(1)}" height="${pvH.toFixed(1)}" rx="2" fill="var(--accent)" opacity="0.55"></rect>
        <rect x="${(x + barW + 2).toFixed(1)}" y="${(h - padBottom - visH).toFixed(1)}" width="${barW.toFixed(1)}" height="${visH.toFixed(1)}" rx="2" fill="#34d399"></rect>
        ${label ? `<text x="${x.toFixed(1)}" y="${h - 5}" fill="var(--text-muted)" font-size="10" font-family="JetBrains Mono, monospace">${escapeHtml(label)}</text>` : ''}
      `;
    })
    .join('');

  return `
    <div class="overflow-x-auto digits-scroll">
      <svg viewBox="0 0 ${w} ${h}" class="w-full min-w-[360px] h-[155px]" role="img" aria-label="Daily page views and visits">
        <line x1="0" y1="${h - padBottom}" x2="${w}" y2="${h - padBottom}" stroke="var(--border)" stroke-width="1" />
        ${bars}
      </svg>
    </div>
    <div class="flex items-center gap-4 text-[11px] font-mono text-[var(--text-muted)]">
      <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:var(--accent);opacity:0.65"></span>Page Views</span>
      <span class="flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm bg-emerald-400"></span>Unique Tab Sessions</span>
    </div>
  `;
}

export function renderFounderAnalyticsPanel(
  data: FounderAnalyticsPayload | null,
  range: '7d' | '30d' | 'all',
  onRangeChange: (next: '7d' | '30d' | 'all') => void,
  container: HTMLElement,
): void {
  if (!data) {
    container.innerHTML = `<div class="surface-card p-5 text-xs text-[var(--text-muted)]">Loading real aggregate analytics...</div>`;
    return;
  }

  container.innerHTML = `
    <div class="flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 class="text-base font-semibold">Privacy-Safe Aggregate Analytics</h3>
          <p class="text-[11px] text-[var(--text-muted)]">Zero math expressions, emails, or raw IPs are logged. All counts come directly from server records.</p>
        </div>
        <div class="inline-flex p-1 rounded-lg bg-[var(--bg)] border border-[var(--border)] gap-1">
          {RANGE_BTNS}
        </div>
      </div>

      <div class="grid grid-cols-2 lg:grid-cols-4 gap-3">
        <div class="surface-card p-4">
          <span class="text-[11px] text-[var(--text-muted)]">Unique Sessions</span>
          <div class="font-mono text-2xl font-bold tabular-nums mt-1" style="color:var(--ok)">${data.totals.visits.toLocaleString()}</div>
        </div>
        <div class="surface-card p-4">
          <span class="text-[11px] text-[var(--text-muted)]">Page Views</span>
          <div class="font-mono text-2xl font-bold tabular-nums mt-1" style="color:var(--accent)">${data.totals.pageViews.toLocaleString()}</div>
        </div>
        <div class="surface-card p-4">
          <span class="text-[11px] text-[var(--text-muted)]">Reward Opt-Ins / Declines</span>
          <div class="font-mono text-2xl font-bold tabular-nums mt-1">${data.rewards.optedIn} / ${data.rewards.declined}</div>
        </div>
        <div class="surface-card p-4">
          <span class="text-[11px] text-[var(--text-muted)]">Verified Grants</span>
          <div class="font-mono text-2xl font-bold tabular-nums mt-1">${data.rewards.granted}</div>
        </div>
      </div>

      <section class="surface-card p-4 flex flex-col gap-2">
        <h4 class="text-sm font-semibold">Daily Activity</h4>
        ${renderDailySvgChart(data.daily)}
      </section>

      <div class="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <section class="surface-card p-4 flex flex-col gap-2.5">
          <h4 class="text-sm font-semibold">Tab &amp; Mode Usage</h4>
          ${renderBarList(data.modes, 'No mode events recorded yet.')}
        </section>
        <section class="surface-card p-4 flex flex-col gap-2.5">
          <h4 class="text-sm font-semibold">Math Lab Tools</h4>
          ${renderBarList(data.mathlabTools, 'No Math Lab usage recorded yet.')}
        </section>
        <section class="surface-card p-4 flex flex-col gap-2.5">
          <h4 class="text-sm font-semibold">Traffic Sources</h4>
          ${renderBarList(data.sources, 'No traffic source data yet.')}
        </section>
      </div>

      <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <section class="surface-card p-4 border-amber-400/30 flex flex-col gap-1.5 text-xs">
          <strong style="color:var(--warn)">Google AdSense Reporting — Not Connected</strong>
          <p class="text-[11px] text-[var(--text-muted)] leading-relaxed">${escapeHtml(data.adsenseReporting.note)}</p>
          <span class="font-mono text-[10px] text-[var(--text-muted)]">Publisher ID: ${escapeHtml(data.adsenseReporting.publisherId)}</span>
        </section>
        <section class="surface-card p-4 flex flex-col gap-1.5 text-xs">
          <strong style="color:${data.rewardedProvider.webhookConfigured ? 'var(--ok)' : 'var(--warn)'}">
            Rewarded Web Ad Webhook: ${data.rewardedProvider.webhookConfigured ? 'CONFIGURED' : 'NOT CONFIGURED'}
          </strong>
          <p class="text-[11px] text-[var(--text-muted)] leading-relaxed">${escapeHtml(data.rewardedProvider.note)}</p>
        </section>
      </div>
    </div>
  `.replace(
    '{RANGE_BTNS}',
    (['7d', '30d', 'all'] as const)
      .map(
        (r) => `<button type="button" data-an-range="${r}" class="px-2.5 py-1 rounded text-[11px] font-semibold ${
          range === r ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'
        }">${r === 'all' ? 'All Time' : r.toUpperCase()}</button>`,
      )
      .join(''),
  );

  container.querySelectorAll<HTMLButtonElement>('[data-an-range]').forEach((btn) => {
    btn.addEventListener('click', () => {
      onRangeChange(btn.dataset.anRange as '7d' | '30d' | 'all');
    });
  });
}
