import {
  APEXNOVA_APPS,
  FREE_DOWNLOAD_DIGIT_LIMIT,
  GIANT_PRESETS,
} from '../constants';
import {
  computeDigitAnalysis,
  convertIntegerBases,
  paginateDigits,
  searchInDigits,
} from '../math/analysis';
import type { AppSettings, CalcMode, CalcResult, HistoryEntry, ResultSubTab } from '../types';
import { mountAdSlot } from '../ads/adsense';
import {
  escapeHtml,
  formatBytes,
  formatDigitCount,
  formatDurationShort,
  formatElapsedClock,
  formatExponentInsight,
} from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';

export interface CalcViewState {
  expression: string;
  angleMode: 'RAD' | 'DEG';
  precision: number;
  running: boolean;
  elapsedMs: number;
  phase: string;
  percent: number;
  result: CalcResult | null;
  fullText: string;
  ansAvailable: boolean;
  ansPreview: string;
  calcMode: CalcMode;
  memoryValue: string;
  isProOrFounder: boolean;
  error: string | null;
  history: HistoryEntry[];
  settings: AppSettings;
  resultSubTab: ResultSubTab;
  resultPage: number;
  searchQuery: string;
  baseInput: string;
}

export interface CalcViewActions {
  onExpressionChange: (expr: string) => void;
  onEvaluate: (expr?: string) => void;
  onCancel: () => void;
  onToggleAngleMode: () => void;
  onSetCalcMode: (mode: CalcMode) => void;
  onMemoryAction: (action: 'MC' | 'MR' | 'M+' | 'M-' | 'MS') => void;
  onPrecisionChange: (prec: number) => void;
  onDownloadFull: () => void;
  onShareCard: () => void;
  onCopyText: (text: string, label: string) => void;
  onSetSubTab: (tab: ResultSubTab) => void;
  onSetResultPage: (page: number) => void;
  onSetSearchQuery: (q: string) => void;
  onSetBaseInput: (val: string) => void;
  onCompareCosmic: (exponent: number, label: string) => void;
  onSelectHistory: (expr: string) => void;
  onTogglePinHistory: (id: string) => void;
  onClearHistory: () => void;
  onOpenArcade: () => void;
  onOpenAIAssistant: () => void;
  onOpenUpgrade: () => void;
}

const SCI_KEYS: Array<{ label: string; insert: string; aria?: string }> = [
  { label: 'ANS', insert: 'ans', aria: 'Insert previous answer ANS' },
  { label: 'n!', insert: '!', aria: 'Factorial' },
  { label: 'x^y', insert: '^', aria: 'Power' },
  { label: '√', insert: 'sqrt(', aria: 'Square root' },
  { label: 'ⁿ√', insert: 'nroot(', aria: 'Nth root nroot(x, n)' },
  { label: 'π', insert: 'pi', aria: 'Pi constant' },
  { label: 'τ', insert: 'tau', aria: 'Tau constant 2pi' },
  { label: 'pi(n)', insert: 'pi(', aria: 'Generate n digits of Pi' },
  { label: 'fib(n)', insert: 'fib(', aria: 'Fibonacci' },
  { label: 'nCr', insert: 'choose(', aria: 'Combinations choose' },
  { label: 'nPr', insert: 'perm(', aria: 'Permutations' },
  { label: 'gcd', insert: 'gcd(', aria: 'Greatest common divisor' },
  { label: 'lcm', insert: 'lcm(', aria: 'Least common multiple' },
  { label: 'eˣ', insert: 'exp(' },
  { label: 'mod', insert: '%', aria: 'Modulo' },
  { label: 'sin', insert: 'sin(' },
  { label: 'cos', insert: 'cos(' },
  { label: 'tan', insert: 'tan(' },
  { label: 'asin', insert: 'asin(' },
  { label: 'acos', insert: 'acos(' },
  { label: 'atan', insert: 'atan(' },
  { label: 'sinh', insert: 'sinh(' },
  { label: 'cosh', insert: 'cosh(' },
  { label: 'tanh', insert: 'tanh(' },
  { label: 'ln', insert: 'ln(' },
  { label: 'log₁₀', insert: 'log10(' },
  { label: 'log₂', insert: 'log2(' },
  { label: 'logᵦ', insert: 'logb(', aria: 'Logarithm base b logb(x, b)' },
  { label: 'e', insert: 'e', aria: 'Euler constant e' },
  { label: 'φ', insert: 'phi', aria: 'Golden ratio' },
];

const NUM_KEYS: Array<{ label: string; action: string; kind: 'num' | 'op' | 'danger' | 'eq' }> = [
  { label: 'AC', action: 'clear', kind: 'danger' },
  { label: '(', action: 'insert:(', kind: 'op' },
  { label: ')', action: 'insert:)', kind: 'op' },
  { label: '÷', action: 'insert:/', kind: 'op' },
  { label: '7', action: 'insert:7', kind: 'num' },
  { label: '8', action: 'insert:8', kind: 'num' },
  { label: '9', action: 'insert:9', kind: 'num' },
  { label: '×', action: 'insert:*', kind: 'op' },
  { label: '4', action: 'insert:4', kind: 'num' },
  { label: '5', action: 'insert:5', kind: 'num' },
  { label: '6', action: 'insert:6', kind: 'num' },
  { label: '−', action: 'insert:-', kind: 'op' },
  { label: '1', action: 'insert:1', kind: 'num' },
  { label: '2', action: 'insert:2', kind: 'num' },
  { label: '3', action: 'insert:3', kind: 'num' },
  { label: '+', action: 'insert:+', kind: 'op' },
  { label: '0', action: 'insert:0', kind: 'num' },
  { label: '.', action: 'insert:.', kind: 'num' },
  { label: '⌫', action: 'backspace', kind: 'op' },
  { label: '=', action: 'eval', kind: 'eq' },
];

const PAGE_SIZE = 5_000;

function renderSubTabDigits(state: CalcViewState): string {
  const r = state.result!;
  const full = state.fullText || r.previewStart;
  const page = paginateDigits(full, state.resultPage, PAGE_SIZE);
  const searchRes = state.searchQuery.trim() ? searchInDigits(full, state.searchQuery, 40) : null;

  const searchMatchesHtml = searchRes
    ? searchRes.totalFound === 0
      ? `<p class="text-[11px] text-[var(--text-muted)] pt-1">No matches for "${escapeHtml(searchRes.query)}" inside ${formatDigitCount(r.totalDigits)} digits.</p>`
      : `<div class="flex flex-col gap-1.5 pt-2 max-h-[150px] overflow-y-auto digits-scroll">
          <div class="text-[11px] font-mono text-[var(--accent)]">
            ${formatDigitCount(searchRes.totalFound)}${searchRes.capped ? '+' : ''} match${searchRes.totalFound === 1 ? '' : 'es'} found — click any match to jump to its page
          </div>
          ${searchRes.matches
            .slice(0, 12)
            .map((m) => {
              const targetPage = Math.floor(m.rawIndex / PAGE_SIZE) + 1;
              return `<button type="button" data-jump-page="${targetPage}" class="text-left px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] font-mono text-[11px] flex items-center justify-between gap-2">
                <span class="truncate">…${escapeHtml(m.before)}<mark class="px-0.5 rounded font-bold" style="background:var(--accent);color:var(--accent-fg)">${escapeHtml(m.match)}</mark>${escapeHtml(m.after)}…</span>
                <span class="shrink-0 text-[var(--text-muted)]">Pos #${formatDigitCount(m.position)}</span>
              </button>`;
            })
            .join('')}
        </div>`
    : '';

  return `
    <div class="flex flex-col gap-2.5">
      <!-- Search inside any result -->
      <form data-digit-search-form class="flex gap-2">
        <label for="digit-search-input" class="sr-only">Search digits in result</label>
        <div class="relative flex-1">
          <input
            id="digit-search-input"
            data-digit-search-input
            type="text"
            inputmode="numeric"
            value="${escapeHtml(state.searchQuery)}"
            placeholder="Search digits (e.g. 2026, 9999)"
            class="w-full pl-3 pr-8 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs outline-none focus:border-[var(--accent)]"
          />
          ${
            state.searchQuery
              ? `<button type="button" data-digit-search-clear aria-label="Clear search" class="absolute right-2 top-1/2 -translate-y-1/2 text-[var(--text-muted)] hover:text-[var(--text)] text-xs">✕</button>`
              : ''
          }
        </div>
        <button type="submit" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold flex items-center gap-1 shrink-0">
          ${icons.search}<span>Find</span>
        </button>
      </form>
      ${searchMatchesHtml}

      <!-- Paginated LCD readout -->
      <div class="lcd-screen p-3.5 relative">
        <div class="flex flex-wrap items-center justify-between gap-2 pb-2 mb-2 border-b border-[var(--border)] text-[11px] opacity-85 font-mono">
          <span>Chars ${formatDigitCount(page.startIndex)}–${formatDigitCount(page.endIndex)} of ${formatDigitCount(page.totalLength)}</span>
          ${
            page.totalPages > 1
              ? `<div class="flex items-center gap-1">
                  <button type="button" data-page-go="1" ${page.page <= 1 ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border border-[var(--border)] disabled:opacity-35">«</button>
                  <button type="button" data-page-go="${page.page - 1}" ${page.page <= 1 ? 'disabled' : ''} class="px-2 py-0.5 rounded border border-[var(--border)] disabled:opacity-35">Prev</button>
                  <span class="px-1 tabular-nums">${page.page}/${page.totalPages}</span>
                  <button type="button" data-page-go="${page.page + 1}" ${page.page >= page.totalPages ? 'disabled' : ''} class="px-2 py-0.5 rounded border border-[var(--border)] disabled:opacity-35">Next</button>
                  <button type="button" data-page-go="${page.totalPages}" ${page.page >= page.totalPages ? 'disabled' : ''} class="px-1.5 py-0.5 rounded border border-[var(--border)] disabled:opacity-35">»</button>
                </div>`
              : ''
          }
        </div>
        <div
          class="digits-scroll font-mono text-xs sm:text-[13px] leading-relaxed break-all max-h-[210px] sm:max-h-[250px] overflow-y-auto select-all tabular-nums"
          data-testid="result-output"
          tabindex="0"
          aria-label="Calculation result digits"
        >${escapeHtml(page.slice)}</div>
      </div>
    </div>
  `;
}

function renderSubTabAnalysis(state: CalcViewState): string {
  const full = state.fullText || state.result!.previewStart;
  const stats = computeDigitAnalysis(full);
  const maxPct = Math.max(12, ...stats.percentages);
  const benfordPct = stats.benfordExpectedPct[stats.leadingDigit] ?? 0;

  return `
    <div class="flex flex-col gap-3" data-testid="digit-analysis-panel">
      <div class="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
        <div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div class="text-[10px] text-[var(--text-muted)]">Leading Digit</div>
          <div class="font-mono text-lg font-bold tabular-nums" style="color:var(--accent)">${stats.leadingDigit}</div>
          <div class="text-[10px] text-[var(--text-muted)]">Benford: ${benfordPct.toFixed(1)}%</div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div class="text-[10px] text-[var(--text-muted)]">Trailing Zeros</div>
          <div class="font-mono text-lg font-bold tabular-nums">${formatDigitCount(stats.trailingZeros)}</div>
          <div class="text-[10px] text-[var(--text-muted)]">Ends in 0</div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div class="text-[10px] text-[var(--text-muted)]">Digit Sum</div>
          <div class="font-mono text-lg font-bold tabular-nums">${formatDigitCount(stats.digitSum)}</div>
          <div class="text-[10px] text-[var(--text-muted)]">Root: ${stats.digitalRoot}</div>
        </div>
        <div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          <div class="text-[10px] text-[var(--text-muted)]">Even / Odd</div>
          <div class="font-mono text-sm font-bold tabular-nums pt-1">${((stats.evenCount / Math.max(1, stats.totalDigits)) * 100).toFixed(1)}% / ${((stats.oddCount / Math.max(1, stats.totalDigits)) * 100).toFixed(1)}%</div>
          <div class="text-[10px] text-[var(--text-muted)]">Most freq: ${stats.mostFrequentDigit}</div>
        </div>
      </div>

      <div class="flex flex-col gap-1.5 pt-1">
        <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)]">
          <span>Digit Frequency Distribution (0–9)</span>
          <span class="font-mono">Uniform ref: 10.0%</span>
        </div>
        ${stats.counts
          .map((count, d) => {
            const pct = stats.percentages[d];
            const barW = Math.max(1, (pct / maxPct) * 100);
            const refPos = (10 / maxPct) * 100;
            return `
              <div class="flex items-center gap-2 text-[11px] font-mono tabular-nums">
                <span class="w-4 font-bold text-right">${d}</span>
                <div class="relative flex-1 h-4 rounded bg-[var(--bg)] overflow-hidden">
                  <div class="h-full rounded transition-[width] duration-300" style="width:${barW.toFixed(1)}%;background:var(--accent);opacity:${d === stats.mostFrequentDigit ? '1' : '0.72'}"></div>
                  <div class="absolute top-0 bottom-0 w-px bg-white/40" style="left:${Math.min(99, refPos).toFixed(1)}%" title="10% uniform baseline"></div>
                </div>
                <span class="w-12 text-right">${pct.toFixed(2)}%</span>
                <span class="w-16 text-right text-[var(--text-muted)] hidden sm:inline">${formatDigitCount(count)}</span>
              </div>`;
          })
          .join('')}
      </div>
    </div>
  `;
}

function renderBaseResultsHtml(source: string): string {
  const conv = convertIntegerBases(source);
  const row = (label: string, val: string, key: string) => {
    const preview = val.length > 420 ? `${val.slice(0, 420)}… (${formatDigitCount(val.length)} chars)` : val;
    return `
      <div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] flex flex-col gap-1">
        <div class="flex items-center justify-between gap-2 text-[11px]">
          <strong class="font-mono">${label}</strong>
          <button type="button" data-copy-base="${key}" class="text-[var(--accent)] hover:underline text-[11px]">Copy</button>
        </div>
        <div class="font-mono text-xs break-all select-all max-h-[80px] overflow-y-auto digits-scroll">${escapeHtml(preview)}</div>
      </div>`;
  };

  return conv.ok
    ? `<div class="flex flex-col gap-2">
        <div class="text-[11px] font-mono text-[var(--text-muted)]">Bit length: <strong class="text-[var(--text)]">${formatDigitCount(conv.bitLength ?? 0)} bits</strong></div>
        ${row('Binary (Base 2)', conv.binary!, 'binary')}
        ${row('Octal (Base 8)', conv.octal!, 'octal')}
        ${row('Decimal (Base 10)', conv.decimal!, 'decimal')}
        ${row('Hexadecimal (Base 16)', conv.hex!, 'hex')}
        ${row('Base64', conv.base64!, 'base64')}
      </div>`
    : `<p class="text-xs text-[var(--warn)] py-2">${escapeHtml(conv.reason ?? 'Enter an exact integer.')}</p>`;
}

function renderSubTabBases(state: CalcViewState): string {
  const source = state.baseInput || state.fullText || '';

  return `
    <div class="flex flex-col gap-3" data-testid="base-converter-panel">
      <div class="flex flex-col gap-1">
        <label for="base-conv-input" class="text-[11px] text-[var(--text-muted)]">Integer input (supports decimal, 0x hex, 0b binary, 0o octal)</label>
        <div class="flex gap-2">
          <input
            id="base-conv-input"
            data-base-input
            type="text"
            value="${escapeHtml(source.length > 120 ? '' : source)}"
            placeholder="${source.length > 120 ? `Using ${formatDigitCount(source.length)}-digit result (or type a number)` : 'e.g. 255 or 0xFF or 0b1111'}"
            class="flex-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs outline-none focus:border-[var(--accent)]"
          />
          <button type="button" data-base-use-ans class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold shrink-0">Use Result</button>
        </div>
      </div>
      <div data-base-results>
        ${renderBaseResultsHtml(source)}
      </div>
    </div>
  `;
}

export function renderCalculatorView(
  container: HTMLElement,
  state: CalcViewState,
  actions: CalcViewActions,
): void {
  const isPro = state.settings.proUnlocked || state.settings.demoProMode;
  const r = state.result;
  const downloadLocked = r ? r.totalDigits > FREE_DOWNLOAD_DIGIT_LIMIT && !isPro : false;

  // Sort pinned history entries first
  const sortedHistory = [...state.history].sort((a, b) => {
    const ap = a.pinned ? 1 : 0;
    const bp = b.pinned ? 1 : 0;
    if (ap !== bp) return bp - ap;
    return b.timestamp - a.timestamp;
  });

  const historyHtml =
    sortedHistory.length === 0
      ? `<p class="text-xs text-[var(--text-muted)] py-4 text-center">Calculations appear here automatically.</p>`
      : sortedHistory
          .slice(0, 15)
          .map(
            (h) => `
          <div class="flex items-center gap-1 rounded-lg hover:bg-[var(--surface-hover)] border border-transparent hover:border-[var(--border)] pr-1.5 transition-colors">
            <button
              type="button"
              data-history-expr="${escapeHtml(h.expression)}"
              class="flex-1 min-w-0 text-left py-2 px-3 flex flex-col gap-0.5"
            >
              <div class="flex items-center justify-between gap-2">
                <span class="font-mono text-xs font-medium truncate">${h.pinned ? '📌 ' : ''}${escapeHtml(h.expression)}</span>
                <span class="font-mono text-[11px] text-[var(--text-muted)] whitespace-nowrap shrink-0 tabular-nums">${formatDigitCount(h.totalDigits)} digits</span>
              </div>
              <div class="flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)] font-mono">
                <span class="truncate">${escapeHtml(h.previewStart.slice(0, 34))}${h.previewStart.length > 34 ? '…' : ''}</span>
                <span class="shrink-0 tabular-nums">${formatDurationShort(h.elapsedMs)}</span>
              </div>
            </button>
            <button
              type="button"
              data-history-pin="${escapeHtml(h.id)}"
              aria-label="${h.pinned ? 'Unpin' : 'Pin'} ${escapeHtml(h.expression)}"
              title="${h.pinned ? 'Unpin item' : 'Pin to top'}"
              class="p-2 rounded-md hover:bg-[var(--bg)] shrink-0 ${h.pinned ? 'text-[var(--accent)]' : 'text-[var(--text-muted)]'}"
            >${icons.pin}</button>
          </div>`,
          )
          .join('');

  const resultBodyHtml = state.running
    ? `
      <div class="flex flex-col gap-3 py-4" data-calc-running>
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p class="text-sm font-semibold">Calculating in background...</p>
            <p class="text-xs text-[var(--text-muted)] font-mono mt-0.5" data-calc-phase>${escapeHtml(state.phase || 'Running zero-timeout Web Worker...')}</p>
          </div>
          <div class="font-mono text-xl font-semibold tabular-nums" data-calc-elapsed>
            Elapsed time: ${formatElapsedClock(state.elapsedMs)}
          </div>
        </div>
        <div class="w-full h-1.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
          <div class="h-full bg-[var(--accent)] transition-[width] duration-200" style="width:${Math.max(6, Math.min(100, state.percent || 12))}%"></div>
        </div>
        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" data-calc-cancel class="px-4 py-2 rounded-lg text-xs font-semibold bg-[var(--key-danger)] text-[var(--key-danger-fg)] min-h-[40px]">
            Cancel Calculation
          </button>
          <button type="button" data-calc-play class="btn-secondary px-4 py-2 rounded-lg text-xs font-semibold min-h-[40px] flex items-center gap-1.5">
            ${icons.gamepad}<span>Play While You Wait</span>
          </button>
        </div>
      </div>`
    : state.error
      ? `
      <div class="py-4 flex flex-col gap-1" role="alert">
        <p class="text-sm font-semibold text-amber-400">Could not evaluate expression</p>
        <p class="text-xs font-mono text-[var(--text-muted)]">${escapeHtml(state.error)}</p>
      </div>`
      : r
        ? `
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <div class="flex items-baseline gap-2.5 flex-wrap">
            <span class="text-xs text-[var(--text-muted)]">Total Digits</span>
            <strong class="font-mono text-2xl sm:text-3xl font-bold tabular-nums tracking-tight" data-testid="total-digits" style="color:var(--accent)">${formatDigitCount(r.totalDigits)}</strong>
            <span class="text-xs text-[var(--text-muted)] font-mono">· ${r.isScientificTower ? 'Scientific Tower (Approx)' : r.isExact ? 'Exact Result' : 'Approximate'} · ${formatDurationShort(r.elapsedMs)}</span>
          </div>
          <span class="text-[11px] text-[var(--text-muted)] font-mono">${escapeHtml(r.method)}</span>
        </div>

        ${r.note ? `<p class="text-xs text-[var(--warn)]">${escapeHtml(r.note)}</p>` : ''}

        <!-- Result Explorer Sub-Tabs -->
        <div class="flex items-center gap-1 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)] w-fit" role="tablist" aria-label="Result inspector views">
          ${(['digits', 'analysis', 'bases'] as ResultSubTab[])
            .map(
              (tab) => `
              <button
                type="button"
                role="tab"
                aria-selected="${state.resultSubTab === tab}"
                data-result-subtab="${tab}"
                class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
                  state.resultSubTab === tab
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-muted)] hover:text-[var(--text)]'
                }"
              >${tab === 'digits' ? 'Digits & Search' : tab === 'analysis' ? 'Analysis' : 'Bases'}</button>`,
            )
            .join('')}
        </div>

        ${
          state.resultSubTab === 'digits'
            ? renderSubTabDigits(state)
            : state.resultSubTab === 'analysis'
              ? renderSubTabAnalysis(state)
              : renderSubTabBases(state)
        }

        <p class="text-xs text-[var(--text-muted)]">${escapeHtml(formatExponentInsight(r.exponentEstimate))}</p>

        <div class="flex flex-wrap items-center gap-2 pt-1">
          <button
            type="button"
            data-calc-download
            class="${downloadLocked ? 'btn-secondary' : 'btn-accent'} px-3.5 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            ${downloadLocked ? icons.lock : icons.download}
            <span>${downloadLocked ? `Unlock .txt (${formatBytes(r.byteSize)})` : `Download .txt (${formatBytes(r.byteSize)})`}</span>
          </button>
          <button
            type="button"
            data-calc-share-card
            class="btn-secondary px-3.5 py-2.5 rounded-xl text-xs font-medium min-h-[42px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            ${icons.share}<span>Share Card</span>
          </button>
          <button
            type="button"
            data-calc-copy
            class="btn-secondary px-3 py-2.5 rounded-xl text-xs font-medium min-h-[42px] flex items-center gap-1.5 whitespace-nowrap shrink-0"
          >
            ${icons.copy}<span>Copy</span>
          </button>
          <button
            type="button"
            data-calc-cosmic
            class="btn-secondary px-3 py-2.5 rounded-xl text-xs font-medium min-h-[42px] flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <span>Scale</span>${icons.arrowRight}
          </button>
        </div>
      </div>`
        : `
      <div class="py-6 flex flex-col gap-2">
        <p class="text-sm font-medium">Zero-Timeout Big-Number Engine ready</p>
        <p class="text-xs text-[var(--text-muted)] max-w-lg">
          Runs Decimal.js and native BigInt offline in a background Web Worker. Try <button type="button" data-preset="100000!" class="underline font-mono hover:text-[var(--accent)]">100000!</button>, <button type="button" data-preset="2^1000000" class="underline font-mono hover:text-[var(--accent)]">2^1000000</button>, or <button type="button" data-preset="pi(50000)" class="underline font-mono hover:text-[var(--accent)]">pi(50000)</button> — never returns Infinity.
        </p>
      </div>`;

  container.innerHTML = `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
      <!-- Left Column: Expression + Keypad -->
      <section class="lg:col-span-6 flex flex-col gap-4" aria-label="Calculator keypad">
        <div class="surface-card p-4 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div class="flex flex-wrap items-center gap-2 min-w-0">
              <div class="inline-flex p-0.5 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)]" role="group" aria-label="Calculator mode">
                <button
                  type="button"
                  data-calc-mode="standard"
                  class="px-2 py-0.5 rounded text-[11px] font-semibold ${state.calcMode === 'standard' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'}"
                >Std</button>
                <button
                  type="button"
                  data-calc-mode="scientific"
                  class="px-2 py-0.5 rounded text-[11px] font-semibold ${state.calcMode === 'scientific' ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'}"
                >Sci</button>
              </div>
              <button
                type="button"
                data-toggle-angle
                class="px-2.5 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] font-mono text-[11px] font-semibold hover:border-[var(--accent)] min-h-[30px] shrink-0"
                aria-label="Toggle angle mode"
              >${state.angleMode}</button>
              <label class="flex items-center gap-1.5 text-[11px] text-[var(--text-muted)] shrink-0">
                <span>Prec</span>
                <select data-precision-select class="bg-[var(--bg-elevated)] border border-[var(--border)] rounded-md px-1.5 py-1 text-[var(--text)] font-mono text-[11px]">
                  <option value="50" ${state.precision === 50 ? 'selected' : ''}>50</option>
                  <option value="100" ${state.precision === 100 ? 'selected' : ''}>100</option>
                  <option value="250" ${state.precision === 250 ? 'selected' : ''}>250</option>
                  <option value="500" ${state.precision === 500 ? 'selected' : ''}>500</option>
                  <option value="1000" ${state.precision === 1000 ? 'selected' : ''}>1,000</option>
                  <option value="2000" ${state.precision === 2000 ? 'selected' : ''}>2,000</option>
                  <option value="5000" ${state.precision === 5000 ? 'selected' : ''}>5,000</option>
                </select>
              </label>
              ${
                state.ansAvailable
                  ? `<span class="text-[11px] font-mono text-[var(--text-muted)] truncate hidden sm:inline">ANS: ${escapeHtml(state.ansPreview)}</span>`
                  : ''
              }
            </div>
            <button type="button" data-calc-clear-expr class="text-[11px] text-[var(--text-muted)] hover:text-[var(--text)] shrink-0">Clear</button>
          </div>

          <!-- Memory Register Bar -->
          <div class="flex flex-wrap items-center justify-between gap-1.5" aria-label="Memory controls">
            <div class="flex items-center gap-1">
              ${(['MC', 'MR', 'M+', 'M-', 'MS'] as const)
                .map(
                  (m) => `<button type="button" data-mem-action="${m}" class="px-2 py-1 rounded-md border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] font-mono text-[11px] font-semibold min-h-[28px]">${m}</button>`,
                )
                .join('')}
            </div>
            ${
              state.memoryValue
                ? `<span class="text-[11px] font-mono text-[var(--accent)] truncate max-w-[160px]" data-testid="memory-indicator">M: ${escapeHtml(state.memoryValue.length > 14 ? `${state.memoryValue.slice(0, 12)}…` : state.memoryValue)}</span>`
                : `<span class="text-[10px] font-mono text-[var(--text-muted)]">M: empty</span>`
            }
          </div>

          <div class="lcd-screen p-3">
            <label for="calc-expr-input" class="sr-only">Mathematical expression</label>
            <textarea
              id="calc-expr-input"
              data-calc-input
              rows="2"
              spellcheck="false"
              placeholder="Enter expression, e.g. 100000!, ans+1, or pi(50000)"
              class="w-full bg-transparent border-0 resize-none outline-none font-mono text-lg sm:text-xl font-medium leading-snug placeholder:opacity-45"
            >${escapeHtml(state.expression)}</textarea>
          </div>

          <!-- Quick Giant Formula Presets -->
          <div class="flex flex-wrap gap-1.5" aria-label="Preset giant formulas">
            ${GIANT_PRESETS.map(
              (p) => `
              <button
                type="button"
                data-preset="${escapeHtml(p.expr)}"
                title="${escapeHtml(p.hint)}"
                class="px-2.5 py-1.5 rounded-lg text-[11px] font-mono border border-[var(--border)] bg-[var(--bg-elevated)] hover:border-[var(--accent)] hover:text-[var(--accent)] transition-colors whitespace-nowrap shrink-0"
              >${escapeHtml(p.label)}</button>`,
            ).join('')}
          </div>

          <!-- Scientific Row (expanded in Scientific mode) -->
          ${
            state.calcMode === 'scientific'
              ? `<div class="grid grid-cols-5 gap-1.5" aria-label="Scientific functions">
                  ${SCI_KEYS.map(
                    (k) => `
                    <button
                      type="button"
                      data-insert="${escapeHtml(k.insert)}"
                      aria-label="${escapeHtml(k.aria ?? k.label)}"
                      class="calc-key calc-key-fn font-mono min-h-[38px] text-[11px] ${k.label === 'ANS' && state.ansAvailable ? 'text-[var(--accent)] border-[var(--accent)]/40' : ''}"
                    >${escapeHtml(k.label)}</button>`,
                  ).join('')}
                </div>`
              : ''
          }

          <!-- Core Numeric Keypad -->
          <div class="grid grid-cols-4 gap-2" aria-label="Number keypad">
            ${NUM_KEYS.map(
              (k) => `
              <button
                type="button"
                data-key-action="${escapeHtml(k.action)}"
                class="calc-key calc-key-${k.kind} ${k.kind === 'num' ? 'font-mono text-lg' : 'text-base'}"
                ${k.action === 'backspace' ? 'aria-label="Backspace"' : k.action === 'clear' ? 'aria-label="All Clear"' : k.action === 'eval' ? 'aria-label="Calculate result"' : ''}
              >${k.action === 'backspace' ? icons.backspace : escapeHtml(k.label)}</button>`,
            ).join('')}
          </div>
        </div>
      </section>

      <!-- Right Column: Result Explorer & Pinned History -->
      <section class="lg:col-span-6 flex flex-col gap-4" aria-label="Calculation output and history">
        <div class="surface-card p-4 sm:p-5">
          ${resultBodyHtml}
        </div>

        <div class="surface-card p-4 flex flex-col gap-2">
          <div class="flex items-center justify-between">
            <h2 class="text-sm font-semibold">Recent Calculations</h2>
            ${
              state.history.some((h) => !h.pinned)
                ? `<button type="button" data-history-clear class="text-xs text-[var(--text-muted)] hover:text-[var(--text)] flex items-center gap-1">${icons.trash}<span>Clear unpinned</span></button>`
                : ''
            }
          </div>
          <div class="flex flex-col gap-0.5 max-h-[260px] overflow-y-auto digits-scroll">
            ${historyHtml}
          </div>
        </div>

        <div class="surface-card p-4 flex flex-col gap-3">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 class="text-sm font-semibold">AI Assistant &amp; ApexNova Apps</h2>
              <p class="text-[11px] text-[var(--text-muted)]">Solve word problems, chat, or launch companion apps.</p>
            </div>
            <button
              type="button"
              data-calc-open-ai
              class="btn-accent px-3 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1.5 whitespace-nowrap shrink-0 min-h-[34px]"
            >
              ${icons.sparkles}<span>Open AI Assistant</span>
            </button>
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-2">
            ${APEXNOVA_APPS.map(
              (app) => `
              <a
                href="${escapeHtml(app.url)}"
                target="_blank"
                rel="noopener noreferrer"
                class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)] transition-colors flex items-center justify-between gap-2 text-xs min-w-0"
              >
                <span class="font-medium truncate">${escapeHtml(app.name)}</span>
                <span class="text-[var(--text-muted)] shrink-0">${icons.externalLink}</span>
              </a>`,
            ).join('')}
          </div>
        </div>
      </section>
    </div>
    <div data-calc-ad-slot class="mt-4" hidden></div>
  `;

  // Wire events
  const inputEl = container.querySelector<HTMLTextAreaElement>('[data-calc-input]')!;
  inputEl.addEventListener('input', () => actions.onExpressionChange(inputEl.value));
  inputEl.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      actions.onEvaluate(inputEl.value);
    }
  });

  const insertText = (snippet: string) => {
    sound.click();
    const start = inputEl.selectionStart ?? inputEl.value.length;
    const end = inputEl.selectionEnd ?? inputEl.value.length;
    const next = inputEl.value.slice(0, start) + snippet + inputEl.value.slice(end);
    inputEl.value = next;
    const pos = start + snippet.length;
    inputEl.setSelectionRange(pos, pos);
    inputEl.focus();
    actions.onExpressionChange(next);
  };

  container.querySelectorAll<HTMLButtonElement>('[data-insert]').forEach((btn) => {
    btn.addEventListener('click', () => insertText(btn.dataset.insert || ''));
  });

  container.querySelectorAll<HTMLButtonElement>('[data-key-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const act = btn.dataset.keyAction || '';
      if (act.startsWith('insert:')) {
        insertText(act.slice(7));
      } else if (act === 'clear') {
        sound.click();
        inputEl.value = '';
        actions.onExpressionChange('');
        inputEl.focus();
      } else if (act === 'backspace') {
        sound.click();
        const start = inputEl.selectionStart ?? inputEl.value.length;
        const end = inputEl.selectionEnd ?? inputEl.value.length;
        let next = inputEl.value;
        let nextPos = start;
        if (start !== end) {
          next = inputEl.value.slice(0, start) + inputEl.value.slice(end);
        } else if (start > 0) {
          next = inputEl.value.slice(0, start - 1) + inputEl.value.slice(start);
          nextPos = start - 1;
        }
        inputEl.value = next;
        inputEl.setSelectionRange(nextPos, nextPos);
        inputEl.focus();
        actions.onExpressionChange(next);
      } else if (act === 'eval') {
        sound.click();
        actions.onEvaluate(inputEl.value);
      }
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const expr = btn.dataset.preset || '';
      sound.click();
      actions.onExpressionChange(expr);
      actions.onEvaluate(expr);
    });
  });

  container.querySelector('[data-calc-clear-expr]')?.addEventListener('click', () => {
    sound.click();
    inputEl.value = '';
    actions.onExpressionChange('');
    inputEl.focus();
  });

  container.querySelector('[data-toggle-angle]')?.addEventListener('click', () => {
    sound.click();
    actions.onToggleAngleMode();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-calc-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSetCalcMode(btn.dataset.calcMode as CalcMode);
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-mem-action]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onMemoryAction(btn.dataset.memAction as 'MC' | 'MR' | 'M+' | 'M-' | 'MS');
    });
  });

  container.querySelector<HTMLSelectElement>('[data-precision-select]')?.addEventListener('change', (e) => {
    actions.onPrecisionChange(Number((e.target as HTMLSelectElement).value));
  });

  container.querySelector('[data-calc-cancel]')?.addEventListener('click', () => actions.onCancel());
  container.querySelector('[data-calc-play]')?.addEventListener('click', () => actions.onOpenArcade());
  container.querySelector('[data-calc-open-ai]')?.addEventListener('click', () => actions.onOpenAIAssistant());
  container.querySelector('[data-calc-download]')?.addEventListener('click', () => {
    if (downloadLocked) actions.onOpenUpgrade();
    else actions.onDownloadFull();
  });
  container.querySelector('[data-calc-share-card]')?.addEventListener('click', () => actions.onShareCard());
  container.querySelector('[data-calc-copy]')?.addEventListener('click', () => {
    if (r) {
      const page = paginateDigits(state.fullText || r.previewStart, state.resultPage, PAGE_SIZE);
      actions.onCopyText(page.slice, `Copied ${formatDigitCount(page.slice.length)} characters`);
    }
  });
  container.querySelector('[data-calc-cosmic]')?.addEventListener('click', () => {
    if (r) actions.onCompareCosmic(r.exponentEstimate, r.expression);
  });

  container.querySelectorAll<HTMLButtonElement>('[data-result-subtab]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSetSubTab(btn.dataset.resultSubtab as ResultSubTab);
    });
  });

  // Pagination & search handlers
  container.querySelectorAll<HTMLButtonElement>('[data-page-go], [data-jump-page]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const p = Number(btn.dataset.pageGo || btn.dataset.jumpPage || 1);
      actions.onSetResultPage(p);
    });
  });

  const searchForm = container.querySelector<HTMLFormElement>('[data-digit-search-form]');
  searchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const q = container.querySelector<HTMLInputElement>('[data-digit-search-input]')?.value || '';
    actions.onSetSearchQuery(q);
  });
  container.querySelector('[data-digit-search-clear]')?.addEventListener('click', () => {
    actions.onSetSearchQuery('');
  });

  // Base converter handlers (live update on input without losing focus)
  const baseInp = container.querySelector<HTMLInputElement>('[data-base-input]');
  const bindBaseCopyButtons = () => {
    container.querySelectorAll<HTMLButtonElement>('[data-copy-base]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const src = (baseInp?.value.trim() ? baseInp.value : state.baseInput) || state.fullText || '';
        const conv = convertIntegerBases(src);
        const key = btn.dataset.copyBase as 'binary' | 'octal' | 'decimal' | 'hex' | 'base64';
        const val = conv[key];
        if (val) actions.onCopyText(val, `Copied ${key.toUpperCase()} value`);
      });
    });
  };
  baseInp?.addEventListener('input', () => {
    state.baseInput = baseInp.value;
    const target = container.querySelector<HTMLElement>('[data-base-results]');
    if (target) {
      target.innerHTML = renderBaseResultsHtml(baseInp.value || state.fullText || '');
      bindBaseCopyButtons();
    }
  });
  baseInp?.addEventListener('change', () => actions.onSetBaseInput(baseInp.value));
  container.querySelector('[data-base-use-ans]')?.addEventListener('click', () => {
    actions.onSetBaseInput('');
  });
  bindBaseCopyButtons();

  // History handlers
  container.querySelectorAll<HTMLButtonElement>('[data-history-expr]').forEach((btn) => {
    btn.addEventListener('click', () => actions.onSelectHistory(btn.dataset.historyExpr || ''));
  });
  container.querySelectorAll<HTMLButtonElement>('[data-history-pin]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onTogglePinHistory(btn.dataset.historyPin || '');
    });
  });
  container.querySelector('[data-history-clear]')?.addEventListener('click', () => actions.onClearHistory());

  // Non-obstructive Web-only ad slot strictly below the calculator (hidden during active calculations or for Pro/Founder)
  mountAdSlot(container.querySelector<HTMLElement>('[data-calc-ad-slot]'), 'calculator-footer', {
    isComputing: state.running,
    isProOrFounder: state.isProOrFounder,
  });
}
