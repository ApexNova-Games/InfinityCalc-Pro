import { COSMIC_QUANTITIES } from '../constants';
import type { FunZoneToolId, PiMatch } from '../types';
import { escapeHtml, formatDigitCount, formatDurationShort, formatElapsedClock } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';
import { mountMathSpeedArcade, type MathArcadeInstance } from './games/mathSpeedArcade';

export interface FunZoneState {
  activeTool: FunZoneToolId;
  cosmicExponent: number;
  cosmicLabel: string;
  // Prime Hunter
  primeTargetDigits: number;
  primeStart: string;
  primeRunning: boolean;
  primePhase: string;
  primeElapsedMs: number;
  primeResult: { prime: string; digits: number; tested: number; elapsedMs: number } | null;
  primeError: string | null;
  // Birthday in Pi
  piBirthDate: string;
  piCustomDigits: string;
  piDepth: number;
  piRunning: boolean;
  piPhase: string;
  piElapsedMs: number;
  piResult: { matches: PiMatch[]; totalPiDigits: number; elapsedMs: number } | null;
  piError: string | null;
}

export interface FunZoneActions {
  onSelectTool: (tool: FunZoneToolId) => void;
  onCosmicExponentChange: (exp: number, label: string) => void;
  onStartPrimeHunt: (digits: number, startFrom: string) => void;
  onCancelPrimeHunt: () => void;
  onStartPiSearch: (dateIso: string, customDigits: string, depth: number) => void;
  onCancelPiSearch: () => void;
  onSendToCalculator: (expr: string) => void;
  onCopyText: (text: string, label: string) => void;
}

let activeArcade: MathArcadeInstance | null = null;

export function destroyFunZoneGames() {
  if (activeArcade) {
    activeArcade.destroy();
    activeArcade = null;
  }
}

export function renderFunZoneView(
  container: HTMLElement,
  state: FunZoneState,
  actions: FunZoneActions,
): void {
  destroyFunZoneGames();

  const tools: Array<{ id: FunZoneToolId; label: string }> = [
    { id: 'cosmic-scale', label: 'Scale of the Universe' },
    { id: 'prime-hunter', label: 'Prime Hunter' },
    { id: 'birthday-pi', label: 'Birthday in Pi' },
    { id: 'math-arcade', label: 'Math Speed Arcade' },
  ];

  let bodyHtml = '';

  if (state.activeTool === 'cosmic-scale') {
    const userExp = Math.max(0, state.cosmicExponent);
    const maxScale = Math.max(220, userExp * 1.12);
    const pct = (e: number) => Math.max(2, Math.min(100, (Math.log10(e + 1) / Math.log10(maxScale + 1)) * 100));

    bodyHtml = `
      <div class="surface-card p-5 flex flex-col gap-5">
        <div class="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h3 class="font-display text-lg font-bold tracking-tight">Scale of the Universe Comparator</h3>
            <p class="text-xs text-[var(--text-muted)]">Compare giant numbers against physical cosmic quantities on a log-of-exponent bar.</p>
          </div>
          <span class="font-mono text-xs text-[var(--accent)] tabular-nums">${escapeHtml(state.cosmicLabel)} · ~10^${formatDigitCount(Math.round(userExp))}</span>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div class="sm:col-span-6">
            <label for="cosmic-exp-input" class="block text-xs text-[var(--text-muted)] mb-1">Exponent (power of 10)</label>
            <input
              id="cosmic-exp-input"
              data-cosmic-input
              type="number"
              min="0"
              max="100000000"
              value="${Math.round(userExp)}"
              class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm tabular-nums"
            />
          </div>
          <div class="sm:col-span-6 flex flex-wrap gap-1.5">
            <button type="button" data-cosmic-preset="80" data-cosmic-name="Atoms in universe" class="btn-secondary px-2.5 py-2 rounded-lg text-[11px] font-mono">10^80</button>
            <button type="button" data-cosmic-preset="100" data-cosmic-name="Googol" class="btn-secondary px-2.5 py-2 rounded-lg text-[11px] font-mono">Googol</button>
            <button type="button" data-cosmic-preset="186" data-cosmic-name="Planck volumes" class="btn-secondary px-2.5 py-2 rounded-lg text-[11px] font-mono">10^186</button>
            <button type="button" data-cosmic-preset="301029" data-cosmic-name="2^1,000,000" class="btn-secondary px-2.5 py-2 rounded-lg text-[11px] font-mono">2^1M</button>
            <button type="button" data-cosmic-preset="456573" data-cosmic-name="100,000!" class="btn-secondary px-2.5 py-2 rounded-lg text-[11px] font-mono">100k!</button>
          </div>
        </div>

        <div class="flex flex-col gap-3 pt-1">
          <!-- User's Number Bar -->
          <div class="flex flex-col gap-1">
            <div class="flex items-center justify-between text-xs">
              <strong>Your number (${escapeHtml(state.cosmicLabel)})</strong>
              <span class="font-mono text-[var(--accent)] tabular-nums">10^${formatDigitCount(Math.round(userExp))} (${formatDigitCount(Math.round(userExp) + 1)} digits)</span>
            </div>
            <div class="w-full h-3 rounded-full bg-[var(--bg)] border border-[var(--border)] overflow-hidden">
              <div class="h-full bg-[var(--accent)] rounded-full transition-[width] duration-300" style="width:${pct(userExp)}%"></div>
            </div>
          </div>

          <div class="border-t border-[var(--border)] my-1"></div>

          ${COSMIC_QUANTITIES.map((q) => {
            const diff = Math.round(userExp - q.exponent);
            const relation =
              diff > 0
                ? `${formatDigitCount(diff)} orders larger`
                : diff < 0
                  ? `${formatDigitCount(Math.abs(diff))} orders smaller`
                  : 'Same order of magnitude';
            return `
              <div class="flex flex-col gap-1">
                <div class="flex flex-wrap items-baseline justify-between gap-2 text-xs">
                  <span><strong class="font-medium">${escapeHtml(q.label)}</strong> <span class="text-[var(--text-muted)]">· ${escapeHtml(q.display)}</span></span>
                  <span class="font-mono text-[11px] text-[var(--text-muted)] tabular-nums">${relation}</span>
                </div>
                <div class="w-full h-2 rounded-full bg-[var(--bg)] overflow-hidden">
                  <div class="h-full rounded-full ${diff >= 0 ? 'bg-slate-400/70' : 'bg-amber-400/80'}" style="width:${pct(q.exponent)}%"></div>
                </div>
                <p class="text-[11px] text-[var(--text-muted)]">${escapeHtml(q.description)}</p>
              </div>`;
          }).join('')}
        </div>
      </div>
    `;
  } else if (state.activeTool === 'prime-hunter') {
    bodyHtml = `
      <div class="surface-card p-5 flex flex-col gap-5">
        <div>
          <h3 class="font-display text-lg font-bold tracking-tight">Prime Number Hunter</h3>
          <p class="text-xs text-[var(--text-muted)]">Finds large probable primes in a background Web Worker using Miller-Rabin primality testing.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div class="sm:col-span-4">
            <label for="prime-digits" class="block text-xs text-[var(--text-muted)] mb-1">Target Digit Length</label>
            <select id="prime-digits" data-prime-digits class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm">
              ${[20, 40, 60, 80, 100, 150, 200]
                .map((d) => `<option value="${d}" ${state.primeTargetDigits === d ? 'selected' : ''}>${d} digits</option>`)
                .join('')}
            </select>
          </div>
          <div class="sm:col-span-5">
            <label for="prime-start" class="block text-xs text-[var(--text-muted)] mb-1">Optional Starting Seed</label>
            <input id="prime-start" data-prime-start type="text" inputmode="numeric" value="${escapeHtml(state.primeStart)}" placeholder="Leave blank for random" class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm" />
          </div>
          <div class="sm:col-span-3">
            ${
              state.primeRunning
                ? `<button type="button" data-prime-cancel class="w-full min-h-[44px] rounded-xl font-semibold text-xs bg-[var(--key-danger)] text-[var(--key-danger-fg)]">Cancel</button>`
                : `<button type="button" data-prime-go class="w-full btn-accent min-h-[44px] rounded-xl font-semibold text-xs">Hunt Prime</button>`
            }
          </div>
        </div>

        ${
          state.primeRunning
            ? `<div class="lcd-screen p-4 flex items-center justify-between gap-3">
                <p class="text-xs font-mono" data-prime-phase>${escapeHtml(state.primePhase)}</p>
                <span class="font-mono text-sm font-semibold tabular-nums" data-prime-elapsed>${formatElapsedClock(state.primeElapsedMs)}</span>
              </div>`
            : state.primeError
              ? `<p class="text-xs text-amber-400">${escapeHtml(state.primeError)}</p>`
              : state.primeResult
                ? `<div class="lcd-screen p-4 flex flex-col gap-3">
                    <div class="flex flex-wrap items-center justify-between gap-2 text-xs font-mono">
                      <span><strong>${state.primeResult.digits}-digit Prime Found</strong> · ${state.primeResult.tested.toLocaleString()} candidates checked</span>
                      <span>${formatDurationShort(state.primeResult.elapsedMs)}</span>
                    </div>
                    <div class="font-mono text-xs sm:text-sm break-all select-all leading-relaxed" data-testid="prime-output">${escapeHtml(state.primeResult.prime)}</div>
                    <div class="flex flex-wrap gap-2">
                      <button type="button" data-prime-copy class="btn-secondary px-3 py-2 rounded-lg text-xs font-medium flex items-center gap-1.5">${icons.copy}<span>Copy Prime</span></button>
                      <button type="button" data-prime-send class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1.5"><span>Send to Calculator</span>${icons.arrowRight}</button>
                    </div>
                  </div>`
                : `<p class="text-xs text-[var(--text-muted)]">Choose a digit length and press Hunt Prime to search using 12-base Miller-Rabin verification.</p>`
        }
      </div>
    `;
  } else if (state.activeTool === 'birthday-pi') {
    bodyHtml = `
      <div class="surface-card p-5 flex flex-col gap-5">
        <div>
          <h3 class="font-display text-lg font-bold tracking-tight">Birthday in Pi Finder</h3>
          <p class="text-xs text-[var(--text-muted)]">Generates exact digits of Pi via the Chudnovsky algorithm inside the Web Worker and locates your birthdate.</p>
        </div>

        <div class="grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
          <div class="sm:col-span-4">
            <label for="pi-date" class="block text-xs text-[var(--text-muted)] mb-1">Birthdate</label>
            <input id="pi-date" data-pi-date type="date" value="${escapeHtml(state.piBirthDate)}" class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm" />
          </div>
          <div class="sm:col-span-3">
            <label for="pi-custom" class="block text-xs text-[var(--text-muted)] mb-1">Or Custom Digits</label>
            <input id="pi-custom" data-pi-custom type="text" inputmode="numeric" value="${escapeHtml(state.piCustomDigits)}" placeholder="e.g. 14159" class="w-full px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm" />
          </div>
          <div class="sm:col-span-2">
            <label for="pi-depth" class="block text-xs text-[var(--text-muted)] mb-1">Pi Depth</label>
            <select id="pi-depth" data-pi-depth class="w-full px-2.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-sm">
              <option value="10000" ${state.piDepth === 10000 ? 'selected' : ''}>10,000</option>
              <option value="50000" ${state.piDepth === 50000 ? 'selected' : ''}>50,000</option>
              <option value="100000" ${state.piDepth === 100000 ? 'selected' : ''}>100,000</option>
            </select>
          </div>
          <div class="sm:col-span-3">
            ${
              state.piRunning
                ? `<button type="button" data-pi-cancel class="w-full min-h-[44px] rounded-xl font-semibold text-xs bg-[var(--key-danger)] text-[var(--key-danger-fg)]">Cancel</button>`
                : `<button type="button" data-pi-go class="w-full btn-accent min-h-[44px] rounded-xl font-semibold text-xs">Search in Pi</button>`
            }
          </div>
        </div>

        ${
          state.piRunning
            ? `<div class="lcd-screen p-4 flex items-center justify-between gap-3">
                <p class="text-xs font-mono" data-pi-phase>${escapeHtml(state.piPhase)}</p>
                <span class="font-mono text-sm font-semibold tabular-nums" data-pi-elapsed>${formatElapsedClock(state.piElapsedMs)}</span>
              </div>`
            : state.piError
              ? `<p class="text-xs text-amber-400">${escapeHtml(state.piError)}</p>`
              : state.piResult
                ? `<div class="flex flex-col gap-2.5">
                    <p class="text-xs text-[var(--text-muted)] font-mono">Searched ${formatDigitCount(state.piResult.totalPiDigits)} fractional digits of π in ${formatDurationShort(state.piResult.elapsedMs)} · ${state.piResult.matches.length} format match${state.piResult.matches.length === 1 ? '' : 'es'}</p>
                    ${
                      state.piResult.matches.length === 0
                        ? `<p class="text-sm text-[var(--text-muted)] py-3">No match found within the first ${formatDigitCount(state.piResult.totalPiDigits)} digits. Try increasing Pi Depth to 100,000.</p>`
                        : state.piResult.matches
                            .map(
                              (m) => `
                            <div class="lcd-screen p-3.5 flex flex-col gap-1">
                              <div class="flex items-center justify-between gap-2 text-xs">
                                <strong>${escapeHtml(m.label)}: <span class="font-mono">${escapeHtml(m.query)}</span></strong>
                                <span class="font-mono font-semibold tabular-nums" style="color:var(--accent)">Position #${formatDigitCount(m.position)}</span>
                              </div>
                              <div class="font-mono text-xs break-all opacity-85">
                                …${escapeHtml(m.snippetBefore)}<mark class="px-1 rounded font-bold" style="background:var(--accent);color:var(--accent-fg)">${escapeHtml(m.query)}</mark>${escapeHtml(m.snippetAfter)}…
                              </div>
                            </div>`,
                            )
                            .join('')
                    }
                  </div>`
                : `<p class="text-xs text-[var(--text-muted)]">Pick a birthdate or enter a digit sequence to search inside freshly computed Pi digits.</p>`
        }
      </div>
    `;
  } else {
    bodyHtml = `<div data-math-arcade-mount></div>`;
  }

  container.innerHTML = `
    <div class="flex flex-col gap-5">
      <div class="flex flex-col gap-1">
        <h2 class="font-display text-2xl font-bold tracking-tight">Fun Zone</h2>
        <p class="text-xs text-[var(--text-muted)]">Interactive cosmic scale comparisons, prime hunting, Pi secrets, and mental math reflexes.</p>
      </div>

      <div class="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)] w-fit max-w-full" role="tablist" aria-label="Fun Zone tools">
        ${tools
          .map(
            (t) => `
          <button
            type="button"
            role="tab"
            aria-selected="${state.activeTool === t.id}"
            data-fun-tool="${t.id}"
            class="px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 min-h-[40px] ${
              state.activeTool === t.id
                ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text)] hover:bg-[var(--surface-hover)]'
            }"
          >${escapeHtml(t.label)}</button>`,
          )
          .join('')}
      </div>

      ${bodyHtml}
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-fun-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectTool(btn.dataset.funTool as FunZoneToolId);
    });
  });

  if (state.activeTool === 'cosmic-scale') {
    const inp = container.querySelector<HTMLInputElement>('[data-cosmic-input]');
    inp?.addEventListener('change', () => {
      const val = Math.max(0, Number(inp.value) || 0);
      actions.onCosmicExponentChange(val, `Custom 10^${formatDigitCount(val)}`);
    });
    container.querySelectorAll<HTMLButtonElement>('[data-cosmic-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        sound.click();
        actions.onCosmicExponentChange(Number(btn.dataset.cosmicPreset), btn.dataset.cosmicName || 'Preset');
      });
    });
  } else if (state.activeTool === 'prime-hunter') {
    container.querySelector('[data-prime-go]')?.addEventListener('click', () => {
      const digits = Number(container.querySelector<HTMLSelectElement>('[data-prime-digits]')?.value || 40);
      const start = container.querySelector<HTMLInputElement>('[data-prime-start]')?.value || '';
      actions.onStartPrimeHunt(digits, start);
    });
    container.querySelector('[data-prime-cancel]')?.addEventListener('click', () => actions.onCancelPrimeHunt());
    container.querySelector('[data-prime-copy]')?.addEventListener('click', () => {
      if (state.primeResult) actions.onCopyText(state.primeResult.prime, 'Prime number copied');
    });
    container.querySelector('[data-prime-send]')?.addEventListener('click', () => {
      if (state.primeResult) actions.onSendToCalculator(state.primeResult.prime);
    });
  } else if (state.activeTool === 'birthday-pi') {
    container.querySelector('[data-pi-go]')?.addEventListener('click', () => {
      const d = container.querySelector<HTMLInputElement>('[data-pi-date]')?.value || '';
      const c = container.querySelector<HTMLInputElement>('[data-pi-custom]')?.value || '';
      const depth = Number(container.querySelector<HTMLSelectElement>('[data-pi-depth]')?.value || 50000);
      actions.onStartPiSearch(d, c, depth);
    });
    container.querySelector('[data-pi-cancel]')?.addEventListener('click', () => actions.onCancelPiSearch());
  } else if (state.activeTool === 'math-arcade') {
    const mount = container.querySelector<HTMLDivElement>('[data-math-arcade-mount]');
    if (mount) {
      activeArcade = mountMathSpeedArcade(mount);
    }
  }
}
