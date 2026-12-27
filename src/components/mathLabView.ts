import {
  UNIT_CATEGORIES,
  binomialProbability,
  complexAbs,
  complexAdd,
  complexArg,
  complexConj,
  complexDiv,
  complexMul,
  complexPowReal,
  complexSqrt,
  complexSub,
  computeSeries,
  computeStatistics,
  convertUnit,
  eigenvalues2x2,
  formatComplex,
  formatRational,
  linearRegression,
  matrixAdd,
  matrixDeterminant,
  matrixInverse,
  matrixMul,
  matrixRank,
  matrixSub,
  matrixTrace,
  matrixTranspose,
  normalDistribution,
  numericalDerivative,
  numericalIntegral,
  parseComplex,
  parseMatrix,
  parseRational,
  parseVector,
  rationalAdd,
  rationalDiv,
  rationalMul,
  rationalSub,
  rationalToDecimal,
  rationalToMixed,
  solveLinear,
  solveLinearInequality,
  solveLinearSystem,
  solvePolynomialRoots,
  solveQuadratic,
  symbolicPolynomialDerivative,
  vectorOps,
} from '../math/advanced';
import { compileRealFunction, findIntersections } from '../math/graphing';
import { mountAdSlot } from '../ads/adsense';
import type { MathLabToolId } from '../types';
import { escapeHtml } from '../utils/format';
import { sound } from '../utils/audio';

export interface MathLabState {
  activeTool: MathLabToolId;
  isProOrFounder: boolean;
  graphMode: 'cartesian' | 'polar' | 'parametric';
  fn1: string;
  fn2: string;
  fn3: string;
  paramX: string;
  paramY: string;
  viewCenterX: number;
  viewCenterY: number;
  viewScale: number; // pixels per unit
}

export interface MathLabActions {
  onSelectTool: (tool: MathLabToolId) => void;
  onSendToCalculator: (expr: string) => void;
  onCopyText: (text: string, label: string) => void;
  onGraphStateChange: (patch: Partial<MathLabState>) => void;
}

const TOOL_TABS: Array<{ id: MathLabToolId; label: string }> = [
  { id: 'graphing', label: 'Graphing' },
  { id: 'equations', label: 'Equations & Calculus' },
  { id: 'matrices', label: 'Matrices & Vectors' },
  { id: 'fractions', label: 'Fractions & Complex' },
  { id: 'statistics', label: 'Statistics & Prob.' },
  { id: 'units', label: 'Unit Converter' },
];

const CURVE_COLORS = ['#38bdf8', '#f472b6', '#34d399'];

function formatMatrixTable(m: number[][]): string {
  return `<div class="overflow-x-auto digits-scroll"><table class="font-mono text-xs border-collapse">
    ${m
      .map(
        (row) =>
          `<tr>${row
            .map(
              (v) =>
                `<td class="px-2.5 py-1.5 border border-[var(--border)] text-right tabular-nums">${Number.isInteger(v) ? v : Number(v.toPrecision(8))}</td>`,
            )
            .join('')}</tr>`,
      )
      .join('')}
  </table></div>`;
}

export function renderMathLabView(
  container: HTMLElement,
  state: MathLabState,
  actions: MathLabActions,
): void {
  const navHtml = `
    <div class="flex flex-wrap gap-1.5 p-1 rounded-xl bg-[var(--surface)] border border-[var(--border)]" role="tablist" aria-label="Math Lab tools">
      ${TOOL_TABS.map(
        (t) => `
        <button
          type="button"
          role="tab"
          aria-selected="${state.activeTool === t.id}"
          data-ml-tool="${t.id}"
          class="px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap ${
            state.activeTool === t.id
              ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
              : 'text-[var(--text-muted)] hover:text-[var(--text)]'
          }"
        >${t.label}</button>`,
      ).join('')}
    </div>
  `;

  let bodyHtml = '';
  if (state.activeTool === 'graphing') {
    bodyHtml = renderGraphingMarkup(state);
  } else if (state.activeTool === 'equations') {
    bodyHtml = renderEquationsMarkup();
  } else if (state.activeTool === 'matrices') {
    bodyHtml = renderMatricesMarkup();
  } else if (state.activeTool === 'fractions') {
    bodyHtml = renderFractionsMarkup();
  } else if (state.activeTool === 'statistics') {
    bodyHtml = renderStatsMarkup();
  } else {
    bodyHtml = renderUnitsMarkup();
  }

  container.innerHTML = `
    <div class="max-w-6xl mx-auto flex flex-col gap-4">
      <div class="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 class="font-display text-2xl font-bold tracking-tight">Advanced Math Lab</h2>
          <p class="text-xs text-[var(--text-muted)]">Safe deterministic solvers, graphing canvas, matrices, exact BigInt fractions, statistics, and SI unit conversions.</p>
        </div>
        ${navHtml}
      </div>
      ${bodyHtml}
      <div data-ml-ad-slot class="pt-1" hidden></div>
    </div>
  `;

  container.querySelectorAll<HTMLButtonElement>('[data-ml-tool]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      actions.onSelectTool(btn.dataset.mlTool as MathLabToolId);
    });
  });

  if (state.activeTool === 'graphing') wireGraphing(container, state, actions);
  else if (state.activeTool === 'equations') wireEquations(container, actions);
  else if (state.activeTool === 'matrices') wireMatrices(container);
  else if (state.activeTool === 'fractions') wireFractions(container);
  else if (state.activeTool === 'statistics') wireStats(container);
  else wireUnits(container);

  mountAdSlot(container.querySelector<HTMLElement>('[data-ml-ad-slot]'), 'mathlab-footer', {
    isProOrFounder: state.isProOrFounder,
  });
}

// =========================================================================
// 1. GRAPHING (Cartesian, Polar, Parametric — zero eval)
// =========================================================================
function renderGraphingMarkup(state: MathLabState): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
      <div class="lg:col-span-4 surface-card p-4 flex flex-col gap-3">
        <div class="flex items-center gap-1 p-1 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
          ${(['cartesian', 'polar', 'parametric'] as const)
            .map(
              (m) => `
              <button type="button" data-g-mode="${m}" class="flex-1 px-2 py-1 rounded-md text-[11px] font-semibold capitalize ${
                state.graphMode === m ? 'bg-[var(--accent)] text-[var(--accent-fg)]' : 'text-[var(--text-muted)]'
              }">${m}</button>`,
            )
            .join('')}
        </div>

        ${
          state.graphMode === 'cartesian'
            ? `
          <label class="flex flex-col gap-1 text-xs">
            <span class="flex items-center gap-2 font-mono"><span class="w-2.5 h-2.5 rounded-full" style="background:${CURVE_COLORS[0]}"></span>f₁(x)</span>
            <input data-g-fn1 type="text" value="${escapeHtml(state.fn1)}" placeholder="e.g. sin(x)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>
          <label class="flex flex-col gap-1 text-xs">
            <span class="flex items-center gap-2 font-mono"><span class="w-2.5 h-2.5 rounded-full" style="background:${CURVE_COLORS[1]}"></span>f₂(x)</span>
            <input data-g-fn2 type="text" value="${escapeHtml(state.fn2)}" placeholder="e.g. 0.25*x^2 - 1" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>
          <label class="flex flex-col gap-1 text-xs">
            <span class="flex items-center gap-2 font-mono"><span class="w-2.5 h-2.5 rounded-full" style="background:${CURVE_COLORS[2]}"></span>f₃(x) (optional)</span>
            <input data-g-fn3 type="text" value="${escapeHtml(state.fn3)}" placeholder="e.g. cos(2*x)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>`
            : state.graphMode === 'polar'
              ? `
          <label class="flex flex-col gap-1 text-xs">
            <span class="font-mono">r(theta) =</span>
            <input data-g-fn1 type="text" value="${escapeHtml(state.fn1)}" placeholder="e.g. 3*cos(4*theta)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>
          <p class="text-[11px] text-[var(--text-muted)]">Plots θ from 0 to 2π. Try <code>2+2*cos(theta)</code> or <code>4*sin(5*theta)</code>.</p>`
              : `
          <label class="flex flex-col gap-1 text-xs">
            <span class="font-mono">x(t) =</span>
            <input data-g-px type="text" value="${escapeHtml(state.paramX)}" placeholder="e.g. 4*sin(3*t)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>
          <label class="flex flex-col gap-1 text-xs">
            <span class="font-mono">y(t) =</span>
            <input data-g-py type="text" value="${escapeHtml(state.paramY)}" placeholder="e.g. 4*cos(2*t)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
          </label>
          <p class="text-[11px] text-[var(--text-muted)]">Plots t from 0 to 2π (Lissajous, ellipses, spirals).</p>`
        }

        <div class="flex flex-wrap gap-1.5 pt-1">
          <button type="button" data-g-plot class="btn-accent px-4 py-2 rounded-lg text-xs font-semibold flex-1">Plot Graph</button>
          <button type="button" data-g-zoom="in" class="btn-secondary px-2.5 py-2 rounded-lg text-xs font-mono" aria-label="Zoom in">+</button>
          <button type="button" data-g-zoom="out" class="btn-secondary px-2.5 py-2 rounded-lg text-xs font-mono" aria-label="Zoom out">−</button>
          <button type="button" data-g-zoom="reset" class="btn-secondary px-2.5 py-2 rounded-lg text-xs">Reset</button>
        </div>

        <div data-g-error class="text-xs text-amber-400 font-mono empty:hidden"></div>
        <div data-g-intersections class="flex flex-col gap-1.5 text-xs"></div>
      </div>

      <div class="lg:col-span-8 surface-card p-3 flex flex-col gap-2">
        <div class="flex items-center justify-between text-[11px] font-mono text-[var(--text-muted)] px-1">
          <span data-g-coords>Move pointer over graph to inspect (x, y) · Drag to pan</span>
          <span>Safe parser (zero eval)</span>
        </div>
        <div class="relative w-full aspect-[16/10] min-h-[280px] rounded-xl overflow-hidden border border-[var(--border)] bg-[#090c12]">
          <canvas data-g-canvas class="w-full h-full block cursor-crosshair touch-none"></canvas>
        </div>
      </div>
    </div>
  `;
}

function wireGraphing(container: HTMLElement, state: MathLabState, actions: MathLabActions): void {
  const canvas = container.querySelector<HTMLCanvasElement>('[data-g-canvas]');
  const errEl = container.querySelector<HTMLElement>('[data-g-error]');
  const interEl = container.querySelector<HTMLElement>('[data-g-intersections]');
  const coordsEl = container.querySelector<HTMLElement>('[data-g-coords]');
  if (!canvas) return;

  const readInputs = () => {
    const fn1 = container.querySelector<HTMLInputElement>('[data-g-fn1]')?.value ?? state.fn1;
    const fn2 = container.querySelector<HTMLInputElement>('[data-g-fn2]')?.value ?? state.fn2;
    const fn3 = container.querySelector<HTMLInputElement>('[data-g-fn3]')?.value ?? state.fn3;
    const paramX = container.querySelector<HTMLInputElement>('[data-g-px]')?.value ?? state.paramX;
    const paramY = container.querySelector<HTMLInputElement>('[data-g-py]')?.value ?? state.paramY;
    state.fn1 = fn1;
    state.fn2 = fn2;
    state.fn3 = fn3;
    state.paramX = paramX;
    state.paramY = paramY;
    actions.onGraphStateChange({ fn1, fn2, fn3, paramX, paramY });
  };

  const draw = () => {
    const rect = canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = Math.max(300, Math.round(rect.width));
    const h = Math.max(220, Math.round(rect.height));
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    ctx.fillStyle = '#090c12';
    ctx.fillRect(0, 0, w, h);

    const cx = w / 2 - state.viewCenterX * state.viewScale;
    const cy = h / 2 + state.viewCenterY * state.viewScale;
    const scale = state.viewScale;

    // Grid spacing adapts to zoom
    let step = 1;
    while (step * scale < 38) step *= 2;
    while (step * scale > 120) step /= 2;

    const xMin = state.viewCenterX - w / (2 * scale);
    const xMax = state.viewCenterX + w / (2 * scale);
    const yMin = state.viewCenterY - h / (2 * scale);
    const yMax = state.viewCenterY + h / (2 * scale);

    ctx.strokeStyle = 'rgba(148,163,184,0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = Math.floor(xMin / step) * step; x <= xMax; x += step) {
      const px = cx + x * scale;
      ctx.moveTo(px, 0);
      ctx.lineTo(px, h);
    }
    for (let y = Math.floor(yMin / step) * step; y <= yMax; y += step) {
      const py = cy - y * scale;
      ctx.moveTo(0, py);
      ctx.lineTo(w, py);
    }
    ctx.stroke();

    // Axes
    ctx.strokeStyle = 'rgba(226,232,240,0.45)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.moveTo(0, cy);
    ctx.lineTo(w, cy);
    ctx.moveTo(cx, 0);
    ctx.lineTo(cx, h);
    ctx.stroke();

    ctx.fillStyle = 'rgba(148,163,184,0.75)';
    ctx.font = '10px JetBrains Mono, monospace';
    for (let x = Math.floor(xMin / step) * step; x <= xMax; x += step) {
      if (Math.abs(x) < 1e-9) continue;
      const px = cx + x * scale;
      ctx.fillText(Number(x.toPrecision(3)).toString(), px + 3, Math.min(h - 4, Math.max(12, cy + 12)));
    }
    for (let y = Math.floor(yMin / step) * step; y <= yMax; y += step) {
      if (Math.abs(y) < 1e-9) continue;
      const py = cy - y * scale;
      ctx.fillText(Number(y.toPrecision(3)).toString(), Math.min(w - 28, Math.max(4, cx + 4)), py - 3);
    }

    const errors: string[] = [];
    if (interEl) interEl.innerHTML = '';

    if (state.graphMode === 'cartesian') {
      const exprs = [state.fn1, state.fn2, state.fn3];
      const compiled: Array<((v: number) => number) | null> = exprs.map((e, i) => {
        if (!e.trim()) return null;
        try {
          return compileRealFunction(e, 'x');
        } catch (err) {
          errors.push(`f${i + 1}: ${err instanceof Error ? err.message : 'Invalid syntax'}`);
          return null;
        }
      });

      compiled.forEach((fn, idx) => {
        if (!fn) return;
        ctx.strokeStyle = CURVE_COLORS[idx];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let started = false;
        let prevY = 0;
        for (let px = 0; px <= w; px += 1.5) {
          const x = (px - cx) / scale;
          const y = fn(x);
          if (!Number.isFinite(y) || Math.abs(y) > 1e6) {
            started = false;
            continue;
          }
          const py = cy - y * scale;
          if (!started || Math.abs(py - prevY) > h * 1.1) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
          prevY = py;
        }
        ctx.stroke();
      });

      if (compiled[0] && compiled[1]) {
        const pts = findIntersections(compiled[0], compiled[1], xMin, xMax, 450);
        ctx.fillStyle = '#fbbf24';
        for (const p of pts) {
          const px = cx + p.x * scale;
          const py = cy - p.y * scale;
          ctx.beginPath();
          ctx.arc(px, py, 4.5, 0, Math.PI * 2);
          ctx.fill();
        }
        if (interEl) {
          interEl.innerHTML =
            pts.length > 0
              ? `<div class="p-2.5 rounded-lg bg-[var(--bg)] border border-[var(--border)]">
                  <div class="font-semibold text-[11px] text-amber-300 mb-1">Intersections (f₁ = f₂)</div>
                  <div class="font-mono text-[11px] flex flex-col gap-0.5">
                    ${pts
                      .slice(0, 8)
                      .map((p) => `<div>(${p.x.toFixed(4)}, ${p.y.toFixed(4)})</div>`)
                      .join('')}
                  </div>
                </div>`
              : `<div class="text-[11px] text-[var(--text-muted)]">No f₁/f₂ intersections in current view window.</div>`;
        }
      }
    } else if (state.graphMode === 'polar') {
      try {
        const fn = compileRealFunction(state.fn1, 'theta');
        ctx.strokeStyle = CURVE_COLORS[0];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let started = false;
        const steps = 720;
        for (let i = 0; i <= steps; i++) {
          const theta = (i / steps) * Math.PI * 2;
          const r = fn(theta);
          if (!Number.isFinite(r) || Math.abs(r) > 1e5) {
            started = false;
            continue;
          }
          const px = cx + r * Math.cos(theta) * scale;
          const py = cy - r * Math.sin(theta) * scale;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Invalid polar equation.');
      }
    } else {
      try {
        const fx = compileRealFunction(state.paramX, 't');
        const fy = compileRealFunction(state.paramY, 't');
        ctx.strokeStyle = CURVE_COLORS[2];
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        let started = false;
        const steps = 720;
        for (let i = 0; i <= steps; i++) {
          const t = (i / steps) * Math.PI * 2;
          const x = fx(t);
          const y = fy(t);
          if (!Number.isFinite(x) || !Number.isFinite(y)) {
            started = false;
            continue;
          }
          const px = cx + x * scale;
          const py = cy - y * scale;
          if (!started) {
            ctx.moveTo(px, py);
            started = true;
          } else {
            ctx.lineTo(px, py);
          }
        }
        ctx.stroke();
      } catch (err) {
        errors.push(err instanceof Error ? err.message : 'Invalid parametric equations.');
      }
    }

    if (errEl) errEl.textContent = errors.join(' | ');
  };

  container.querySelectorAll<HTMLButtonElement>('[data-g-mode]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const m = btn.dataset.gMode as MathLabState['graphMode'];
      const patch: Partial<MathLabState> = { graphMode: m };
      if (m === 'polar' && !state.fn1.includes('theta')) patch.fn1 = '3*cos(4*theta)';
      if (m === 'cartesian' && state.fn1.includes('theta')) patch.fn1 = 'sin(x)';
      actions.onGraphStateChange(patch);
    });
  });

  container.querySelector('[data-g-plot]')?.addEventListener('click', () => {
    sound.click();
    readInputs();
    draw();
  });

  container.querySelectorAll<HTMLButtonElement>('[data-g-zoom]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const z = btn.dataset.gZoom;
      if (z === 'in') state.viewScale = Math.min(280, state.viewScale * 1.35);
      else if (z === 'out') state.viewScale = Math.max(8, state.viewScale / 1.35);
      else {
        state.viewCenterX = 0;
        state.viewCenterY = 0;
        state.viewScale = 44;
      }
      actions.onGraphStateChange({
        viewCenterX: state.viewCenterX,
        viewCenterY: state.viewCenterY,
        viewScale: state.viewScale,
      });
      draw();
    });
  });

  let dragging = false;
  let lastX = 0;
  let lastY = 0;
  canvas.addEventListener('pointerdown', (e) => {
    dragging = true;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    const cx = rect.width / 2 - state.viewCenterX * state.viewScale;
    const cy = rect.height / 2 + state.viewCenterY * state.viewScale;
    const gx = (e.clientX - rect.left - cx) / state.viewScale;
    const gy = (cy - (e.clientY - rect.top)) / state.viewScale;
    if (coordsEl) coordsEl.textContent = `x = ${gx.toFixed(3)}, y = ${gy.toFixed(3)} · Drag to pan`;
    if (!dragging) return;
    state.viewCenterX -= (e.clientX - lastX) / state.viewScale;
    state.viewCenterY += (e.clientY - lastY) / state.viewScale;
    lastX = e.clientX;
    lastY = e.clientY;
    draw();
  });
  canvas.addEventListener('pointerup', () => {
    dragging = false;
    actions.onGraphStateChange({ viewCenterX: state.viewCenterX, viewCenterY: state.viewCenterY });
  });

  draw();
}

// =========================================================================
// 2. EQUATIONS & CALCULUS
// =========================================================================
function renderEquationsMarkup(): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Linear &amp; Quadratic Solver</h3>
        <div class="grid grid-cols-3 gap-2 text-xs">
          <label>a <input data-eq-a type="number" step="any" value="1" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>b <input data-eq-b type="number" step="any" value="-5" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>c <input data-eq-c type="number" step="any" value="6" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-eq-solve="quad" class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold">Solve ax² + bx + c = 0</button>
          <button type="button" data-eq-solve="lin" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold">Solve ax + b = c</button>
          <button type="button" data-eq-solve="ineq" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold">ax + b ≤ c</button>
        </div>
        <div data-eq-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Roots and step breakdown appear here.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Polynomial Roots &amp; Symbolic Derivative</h3>
        <label class="text-xs flex flex-col gap-1">
          <span>Coefficients (highest degree first, comma-separated)</span>
          <input data-poly-coeffs type="text" value="1, -6, 11, -6" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
        </label>
        <button type="button" data-poly-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Find Roots &amp; Derivative</button>
        <div data-poly-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Supports up to degree 12 via Durand-Kerner complex iteration.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Linear System Solver (2×2 or 3×3)</h3>
        <textarea data-sys-input rows="3" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" aria-label="Augmented matrix">2, 1, 5
1, -1, 1</textarea>
        <p class="text-[11px] text-[var(--text-muted)]">Enter augmented matrix [A | b], one row per line (e.g. 2x + y = 5, x − y = 1).</p>
        <button type="button" data-sys-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Solve System</button>
        <div data-sys-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Gaussian elimination with partial pivoting.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Calculus (Derivative, Integral &amp; Series Σ/Π)</h3>
        <label class="text-xs flex flex-col gap-1">
          <span>Expression in x (or k for Σ/Π)</span>
          <input data-calc-fn type="text" value="x^2 + sin(x)" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
        </label>
        <div class="grid grid-cols-3 gap-2 text-xs">
          <label>x₀ / a <input data-calc-a type="number" step="any" value="0" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>b (upper) <input data-calc-b type="number" step="any" value="3.14159" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Steps / N <input data-calc-n type="number" step="1" value="200" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-calculus="deriv" class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold">f′(x₀)</button>
          <button type="button" data-calculus="int" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold">∫ₐᵇ f(x) dx</button>
          <button type="button" data-calculus="sum" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold">Σ f(k)</button>
          <button type="button" data-calculus="prod" class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold">Π f(k)</button>
        </div>
        <div data-calc-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">5-point stencil derivative, Simpson's rule integral, and Σ/Π series.</div>
      </section>
    </div>
  `;
}

function wireEquations(container: HTMLElement, _actions: MathLabActions): void {
  const eqOut = container.querySelector<HTMLElement>('[data-eq-out]')!;
  container.querySelectorAll<HTMLButtonElement>('[data-eq-solve]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      const a = Number(container.querySelector<HTMLInputElement>('[data-eq-a]')?.value || 0);
      const b = Number(container.querySelector<HTMLInputElement>('[data-eq-b]')?.value || 0);
      const c = Number(container.querySelector<HTMLInputElement>('[data-eq-c]')?.value || 0);
      try {
        const mode = btn.dataset.eqSolve;
        if (mode === 'quad') {
          const r = solveQuadratic(a, b, c);
          eqOut.textContent = `${r.summary} (${r.kind})\nRoots:\n${r.roots.map((rt, i) => `  x${i + 1} = ${rt}`).join('\n')}\nSteps:\n${r.steps.map((s) => `  • ${s}`).join('\n')}`;
        } else if (mode === 'lin') {
          const r = solveLinear(a, b, c);
          eqOut.textContent = `${r.summary}\n${r.roots.join(', ')}\n${r.steps.join('\n')}`;
        } else {
          const r = solveLinearInequality(a, b, '<=', c);
          eqOut.textContent = `${r.summary}\n${r.roots.join(', ')}\n${r.steps.join('\n')}`;
        }
      } catch (err) {
        eqOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid input'}`;
      }
    });
  });

  const polyOut = container.querySelector<HTMLElement>('[data-poly-out]')!;
  container.querySelector('[data-poly-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const coeffs = (container.querySelector<HTMLInputElement>('[data-poly-coeffs]')?.value || '')
        .split(',')
        .map((v) => Number(v.trim()))
        .filter((v) => Number.isFinite(v));
      const sol = solvePolynomialRoots(coeffs);
      const deriv = symbolicPolynomialDerivative(coeffs);
      polyOut.textContent = `f'(x) = ${deriv.terms}\n${sol.summary}\nRoots (${sol.roots.length}):\n${sol.roots.map((rt, i) => `  r${i + 1} = ${rt}`).join('\n')}`;
    } catch (err) {
      polyOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid coefficients'}`;
    }
  });

  const sysOut = container.querySelector<HTMLElement>('[data-sys-out]')!;
  container.querySelector('[data-sys-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const aug = parseMatrix(container.querySelector<HTMLTextAreaElement>('[data-sys-input]')?.value || '');
      const A = aug.map((row) => row.slice(0, -1));
      const b = aug.map((row) => row[row.length - 1]);
      const sol = solveLinearSystem(A, b);
      sysOut.textContent = `${sol.summary}\n${sol.roots.join('\n')}\n${sol.steps.join('\n')}`;
    } catch (err) {
      sysOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid system'}`;
    }
  });

  const calcOut = container.querySelector<HTMLElement>('[data-calc-out]')!;
  container.querySelectorAll<HTMLButtonElement>('[data-calculus]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      try {
        const expr = container.querySelector<HTMLInputElement>('[data-calc-fn]')?.value || '';
        const a = Number(container.querySelector<HTMLInputElement>('[data-calc-a]')?.value || 0);
        const b = Number(container.querySelector<HTMLInputElement>('[data-calc-b]')?.value || 1);
        const n = Math.max(1, Math.min(2000, Math.round(Number(container.querySelector<HTMLInputElement>('[data-calc-n]')?.value || 200))));
        const kind = btn.dataset.calculus;
        if (kind === 'deriv') {
          const fn = compileRealFunction(expr, 'x');
          const d = numericalDerivative(fn, a);
          calcOut.textContent = `Approximate f'(${a}) ≈ ${d.toPrecision(10)}\nMethod: 5-point central stencil`;
        } else if (kind === 'int') {
          const fn = compileRealFunction(expr, 'x');
          const val = numericalIntegral(fn, a, b, n);
          calcOut.textContent = `Approximate ∫[${a}, ${b}] f(x) dx ≈ ${val.toPrecision(10)}\nMethod: Composite Simpson's Rule`;
        } else {
          const fn = compileRealFunction(expr, 'k');
          const start = Math.round(a);
          const end = Math.min(start + 1000, Math.round(b));
          const val = computeSeries(fn, start, end, kind === 'sum' ? 'sum' : 'prod');
          calcOut.textContent = `${kind === 'sum' ? 'Σ' : 'Π'} (k=${start}..${end}) = ${val.toPrecision(12)}`;
        }
      } catch (err) {
        calcOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid expression'}`;
      }
    });
  });
}

// =========================================================================
// 3. MATRICES & VECTORS
// =========================================================================
function renderMatricesMarkup(): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Matrix Operations (up to 10×10)</h3>
        <div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
          <label class="text-xs flex flex-col gap-1">Matrix A
            <textarea data-mat-a rows="3" class="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs">4, 7
2, 6</textarea>
          </label>
          <label class="text-xs flex flex-col gap-1">Matrix B
            <textarea data-mat-b rows="3" class="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs">1, 2
3, 4</textarea>
          </label>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" data-mat-op="add" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">A + B</button>
          <button type="button" data-mat-op="sub" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">A − B</button>
          <button type="button" data-mat-op="mul" class="btn-accent px-2.5 py-1.5 rounded-lg text-xs font-semibold">A × B</button>
          <button type="button" data-mat-op="det" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">det(A)</button>
          <button type="button" data-mat-op="inv" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">A⁻¹</button>
          <button type="button" data-mat-op="trans" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">Aᵀ</button>
          <button type="button" data-mat-op="stats" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">Rank / Trace / λ</button>
        </div>
        <div data-mat-out class="lcd-screen p-3 text-xs font-mono">Select an operation above.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Vector Lab (Dot, Cross, Magnitude, Angle)</h3>
        <label class="text-xs flex flex-col gap-1">Vector u (comma-separated)
          <input data-vec-u type="text" value="1, 2, 3" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
        </label>
        <label class="text-xs flex flex-col gap-1">Vector v (comma-separated)
          <input data-vec-v type="text" value="4, 5, 6" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs" />
        </label>
        <button type="button" data-vec-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Compute Vector Metrics</button>
        <div data-vec-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Dot product, 3D cross product, norms, and angle in degrees.</div>
      </section>
    </div>
  `;
}

function wireMatrices(container: HTMLElement): void {
  const out = container.querySelector<HTMLElement>('[data-mat-out]')!;
  container.querySelectorAll<HTMLButtonElement>('[data-mat-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      try {
        const A = parseMatrix(container.querySelector<HTMLTextAreaElement>('[data-mat-a]')?.value || '');
        const B = parseMatrix(container.querySelector<HTMLTextAreaElement>('[data-mat-b]')?.value || '');
        const op = btn.dataset.matOp;
        if (op === 'add') out.innerHTML = formatMatrixTable(matrixAdd(A, B));
        else if (op === 'sub') out.innerHTML = formatMatrixTable(matrixSub(A, B));
        else if (op === 'mul') out.innerHTML = formatMatrixTable(matrixMul(A, B));
        else if (op === 'trans') out.innerHTML = formatMatrixTable(matrixTranspose(A));
        else if (op === 'inv') out.innerHTML = formatMatrixTable(matrixInverse(A));
        else if (op === 'det') out.textContent = `det(A) = ${Number(matrixDeterminant(A).toPrecision(12))}`;
        else {
          const rank = matrixRank(A);
          const trace = A.length === A[0].length ? matrixTrace(A) : null;
          const ev = A.length === 2 && A[0].length === 2 ? eigenvalues2x2(A) : null;
          out.textContent = [
            `rank(A) = ${rank}`,
            trace !== null ? `trace(A) = ${trace}` : 'trace(A) = N/A (not square)',
            ev ? `eigenvalues λ = ${ev.map(formatComplex).join(', ')}` : 'eigenvalues: supported for 2×2 matrices',
          ].join('\n');
        }
      } catch (err) {
        out.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid matrix'}`;
      }
    });
  });

  const vOut = container.querySelector<HTMLElement>('[data-vec-out]')!;
  container.querySelector('[data-vec-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const u = parseVector(container.querySelector<HTMLInputElement>('[data-vec-u]')?.value || '');
      const v = parseVector(container.querySelector<HTMLInputElement>('[data-vec-v]')?.value || '');
      const res = vectorOps(u, v);
      vOut.textContent = [
        `u · v = ${res.dot}`,
        `|u| = ${res.magA.toPrecision(8)}`,
        `|v| = ${res.magB.toPrecision(8)}`,
        `angle(u, v) = ${res.angleDeg.toFixed(4)}°`,
        res.cross ? `u × v = (${res.cross.join(', ')})` : 'u × v = (available for 3D vectors)',
      ].join('\n');
    } catch (err) {
      vOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid vector'}`;
    }
  });
}

// =========================================================================
// 4. EXACT FRACTIONS & COMPLEX NUMBERS
// =========================================================================
function renderFractionsMarkup(): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Exact BigInt Rational Arithmetic</h3>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <label>Fraction 1 <input data-fr-a type="text" value="5/12" class="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Fraction 2 <input data-fr-b type="text" value="7/18" class="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <div class="flex flex-wrap gap-2">
          <button type="button" data-fr-op="add" class="btn-accent px-3 py-1.5 rounded-lg text-xs font-semibold">a + b</button>
          <button type="button" data-fr-op="sub" class="btn-secondary px-3 py-1.5 rounded-lg text-xs">a − b</button>
          <button type="button" data-fr-op="mul" class="btn-secondary px-3 py-1.5 rounded-lg text-xs">a × b</button>
          <button type="button" data-fr-op="div" class="btn-secondary px-3 py-1.5 rounded-lg text-xs">a ÷ b</button>
        </div>
        <div data-fr-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Exact simplified fractions with zero floating-point drift.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Complex Number Workbench</h3>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <label>z₁ <input data-cx-a type="text" value="3+4i" class="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>z₂ <input data-cx-b type="text" value="1-2i" class="w-full mt-1 px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <div class="flex flex-wrap gap-1.5">
          <button type="button" data-cx-op="add" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">z₁ + z₂</button>
          <button type="button" data-cx-op="sub" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">z₁ − z₂</button>
          <button type="button" data-cx-op="mul" class="btn-accent px-2.5 py-1.5 rounded-lg text-xs font-semibold">z₁ × z₂</button>
          <button type="button" data-cx-op="div" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">z₁ ÷ z₂</button>
          <button type="button" data-cx-op="props" class="btn-secondary px-2.5 py-1.5 rounded-lg text-xs">|z₁|, arg, √z₁, z₁²</button>
        </div>
        <div data-cx-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Supports a+bi, a-bi, bi, or real numbers.</div>
      </section>
    </div>
  `;
}

function wireFractions(container: HTMLElement): void {
  const fOut = container.querySelector<HTMLElement>('[data-fr-out]')!;
  container.querySelectorAll<HTMLButtonElement>('[data-fr-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      try {
        const a = parseRational(container.querySelector<HTMLInputElement>('[data-fr-a]')?.value || '0');
        const b = parseRational(container.querySelector<HTMLInputElement>('[data-fr-b]')?.value || '0');
        const op = btn.dataset.frOp;
        const res = op === 'add' ? rationalAdd(a, b) : op === 'sub' ? rationalSub(a, b) : op === 'mul' ? rationalMul(a, b) : rationalDiv(a, b);
        fOut.textContent = `Exact: ${formatRational(res)}\nMixed: ${rationalToMixed(res)}\nDecimal (24 places): ${rationalToDecimal(res, 24)}`;
      } catch (err) {
        fOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid fraction'}`;
      }
    });
  });

  const cOut = container.querySelector<HTMLElement>('[data-cx-out]')!;
  container.querySelectorAll<HTMLButtonElement>('[data-cx-op]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      try {
        const z1 = parseComplex(container.querySelector<HTMLInputElement>('[data-cx-a]')?.value || '0');
        const z2 = parseComplex(container.querySelector<HTMLInputElement>('[data-cx-b]')?.value || '0');
        const op = btn.dataset.cxOp;
        if (op === 'add') cOut.textContent = `z₁ + z₂ = ${formatComplex(complexAdd(z1, z2))}`;
        else if (op === 'sub') cOut.textContent = `z₁ − z₂ = ${formatComplex(complexSub(z1, z2))}`;
        else if (op === 'mul') cOut.textContent = `z₁ × z₂ = ${formatComplex(complexMul(z1, z2))}`;
        else if (op === 'div') cOut.textContent = `z₁ ÷ z₂ = ${formatComplex(complexDiv(z1, z2))}`;
        else {
          cOut.textContent = [
            `|z₁| = ${complexAbs(z1).toPrecision(10)}`,
            `arg(z₁) = ${(complexArg(z1) * 180 / Math.PI).toFixed(4)}° (${complexArg(z1).toFixed(6)} rad)`,
            `conj(z₁) = ${formatComplex(complexConj(z1))}`,
            `z₁² = ${formatComplex(complexPowReal(z1, 2))}`,
            `√z₁ = ${formatComplex(complexSqrt(z1))}`,
          ].join('\n');
        }
      } catch (err) {
        cOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid complex number'}`;
      }
    });
  });
}

// =========================================================================
// 5. STATISTICS & PROBABILITY
// =========================================================================
function renderStatsMarkup(): string {
  return `
    <div class="grid grid-cols-1 lg:grid-cols-2 gap-4">
      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Descriptive Statistics</h3>
        <textarea data-st-data rows="3" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-xs">10, 12, 14, 15, 18, 21, 21, 24, 30</textarea>
        <button type="button" data-st-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Analyze Dataset</button>
        <div data-st-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Mean, median, mode, variance, std dev, quartiles &amp; IQR.</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3">
        <h3 class="text-sm font-semibold">Linear Regression (y = mx + b)</h3>
        <div class="grid grid-cols-2 gap-2 text-xs">
          <label>X values <input data-reg-x type="text" value="1, 2, 3, 4, 5" class="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Y values <input data-reg-y type="text" value="2.1, 4.0, 5.8, 8.2, 10.1" class="w-full mt-1 px-2.5 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <button type="button" data-reg-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Fit Line</button>
        <div data-reg-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">Slope, intercept, and coefficient of determination R².</div>
      </section>

      <section class="surface-card p-4 flex flex-col gap-3 lg:col-span-2">
        <h3 class="text-sm font-semibold">Normal &amp; Binomial Probability</h3>
        <div class="grid grid-cols-2 sm:grid-cols-6 gap-2 text-xs">
          <label>Normal x <input data-pr-x type="number" step="any" value="1.96" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Mean μ <input data-pr-mu type="number" step="any" value="0" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Std Dev σ <input data-pr-sd type="number" step="any" value="1" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Binomial n <input data-pr-n type="number" step="1" value="10" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Successes k <input data-pr-k type="number" step="1" value="5" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
          <label>Prob p <input data-pr-p type="number" step="0.01" min="0" max="1" value="0.5" class="w-full mt-1 px-2 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono" /></label>
        </div>
        <button type="button" data-pr-run class="btn-accent px-3 py-2 rounded-lg text-xs font-semibold w-fit">Compute Probabilities</button>
        <div data-pr-out class="lcd-screen p-3 text-xs font-mono whitespace-pre-wrap">PDF, CDF, and exact BigInt Binomial probabilities.</div>
      </section>
    </div>
  `;
}

function wireStats(container: HTMLElement): void {
  const sOut = container.querySelector<HTMLElement>('[data-st-out]')!;
  container.querySelector('[data-st-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const vals = (container.querySelector<HTMLTextAreaElement>('[data-st-data]')?.value || '')
        .split(/[\s,;]+/)
        .map(Number)
        .filter((v) => Number.isFinite(v));
      const r = computeStatistics(vals);
      sOut.textContent = [
        `n = ${r.count}   sum = ${r.sum}   mean = ${r.mean.toPrecision(8)}`,
        `median = ${r.median}   mode = ${r.modes.length ? r.modes.join(', ') : 'none'}`,
        `min = ${r.min}   Q1 = ${r.q1}   Q3 = ${r.q3}   max = ${r.max}   IQR = ${r.iqr}`,
        `sample s = ${r.stdDevSample.toPrecision(8)}   pop σ = ${r.stdDevPop.toPrecision(8)}`,
      ].join('\n');
    } catch (err) {
      sOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid dataset'}`;
    }
  });

  const rOut = container.querySelector<HTMLElement>('[data-reg-out]')!;
  container.querySelector('[data-reg-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const xs = (container.querySelector<HTMLInputElement>('[data-reg-x]')?.value || '').split(/[\s,;]+/).map(Number).filter(Number.isFinite);
      const ys = (container.querySelector<HTMLInputElement>('[data-reg-y]')?.value || '').split(/[\s,;]+/).map(Number).filter(Number.isFinite);
      const res = linearRegression(xs, ys);
      rOut.textContent = `y = ${res.slope.toPrecision(6)}x + ${res.intercept.toPrecision(6)}\nR² = ${res.r2.toFixed(6)}`;
    } catch (err) {
      rOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid pairs'}`;
    }
  });

  const pOut = container.querySelector<HTMLElement>('[data-pr-out]')!;
  container.querySelector('[data-pr-run]')?.addEventListener('click', () => {
    sound.click();
    try {
      const x = Number(container.querySelector<HTMLInputElement>('[data-pr-x]')?.value || 0);
      const mu = Number(container.querySelector<HTMLInputElement>('[data-pr-mu]')?.value || 0);
      const sd = Number(container.querySelector<HTMLInputElement>('[data-pr-sd]')?.value || 1);
      const n = Number(container.querySelector<HTMLInputElement>('[data-pr-n]')?.value || 10);
      const k = Number(container.querySelector<HTMLInputElement>('[data-pr-k]')?.value || 5);
      const p = Number(container.querySelector<HTMLInputElement>('[data-pr-p]')?.value || 0.5);
      const norm = normalDistribution(x, mu, sd);
      const bin = binomialProbability(n, k, p);
      pOut.textContent = [
        `Normal(μ=${mu}, σ=${sd}):  PDF(x) = ${norm.pdf.toFixed(6)}   CDF(x) = ${(norm.cdf * 100).toFixed(4)}%   z = ${norm.z.toFixed(4)}`,
        `Binomial(n=${n}, p=${p}):  P(X = ${k}) = ${(bin.pmf * 100).toFixed(4)}%   P(X ≤ ${k}) = ${(bin.cdf * 100).toFixed(4)}%`,
      ].join('\n');
    } catch (err) {
      pOut.textContent = `Error: ${err instanceof Error ? err.message : 'Invalid parameters'}`;
    }
  });
}

// =========================================================================
// 6. UNIT CONVERTER (10 Categories)
// =========================================================================
function renderUnitsMarkup(): string {
  const first = UNIT_CATEGORIES[0];
  return `
    <section class="surface-card p-5 max-w-2xl flex flex-col gap-4">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <h3 class="text-sm font-semibold">Precision Unit Converter (10 Categories)</h3>
        <select data-u-cat class="px-3 py-1.5 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs font-semibold">
          ${UNIT_CATEGORIES.map((c) => `<option value="${c.id}">${c.label}</option>`).join('')}
        </select>
      </div>
      <div class="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
        <label class="sm:col-span-4 text-xs flex flex-col gap-1">Value
          <input data-u-val type="number" step="any" value="1" class="px-3 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] font-mono text-sm" />
        </label>
        <label class="sm:col-span-3 text-xs flex flex-col gap-1">From
          <select data-u-from class="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs">
            ${first.units.map((u) => `<option value="${u.id}">${u.label}</option>`).join('')}
          </select>
        </label>
        <div class="sm:col-span-2 flex justify-center">
          <button type="button" data-u-swap class="btn-secondary px-3 py-2 rounded-lg text-xs font-semibold w-full">⇄ Swap</button>
        </div>
        <label class="sm:col-span-3 text-xs flex flex-col gap-1">To
          <select data-u-to class="px-2.5 py-2 rounded-lg bg-[var(--bg)] border border-[var(--border)] text-xs">
            ${first.units.map((u, idx) => `<option value="${u.id}" ${idx === 1 ? 'selected' : ''}>${u.label}</option>`).join('')}
          </select>
        </label>
      </div>
      <div data-u-out class="lcd-screen p-4 font-mono text-base font-semibold">1 m = 0.001 km</div>
    </section>
  `;
}

function wireUnits(container: HTMLElement): void {
  const catSel = container.querySelector<HTMLSelectElement>('[data-u-cat]')!;
  const valInp = container.querySelector<HTMLInputElement>('[data-u-val]')!;
  const fromSel = container.querySelector<HTMLSelectElement>('[data-u-from]')!;
  const toSel = container.querySelector<HTMLSelectElement>('[data-u-to]')!;
  const out = container.querySelector<HTMLElement>('[data-u-out]')!;

  const update = () => {
    try {
      const cat = catSel.value;
      const num = Number(valInp.value);
      if (!Number.isFinite(num)) {
        out.textContent = 'Enter a valid finite number.';
        return;
      }
      const res = convertUnit(cat, num, fromSel.value, toSel.value);
      out.textContent = `${num} ${fromSel.value} = ${Number(res.toPrecision(12))} ${toSel.value}`;
    } catch (err) {
      out.textContent = `Error: ${err instanceof Error ? err.message : 'Conversion failed'}`;
    }
  };

  catSel.addEventListener('change', () => {
    const cfg = UNIT_CATEGORIES.find((c) => c.id === catSel.value) ?? UNIT_CATEGORIES[0];
    fromSel.innerHTML = cfg.units.map((u) => `<option value="${u.id}">${u.label}</option>`).join('');
    toSel.innerHTML = cfg.units.map((u, idx) => `<option value="${u.id}" ${idx === 1 ? 'selected' : ''}>${u.label}</option>`).join('');
    update();
  });
  valInp.addEventListener('input', update);
  fromSel.addEventListener('change', update);
  toSel.addEventListener('change', update);
  container.querySelector('[data-u-swap]')?.addEventListener('click', () => {
    sound.click();
    const tmp = fromSel.value;
    fromSel.value = toSel.value;
    toSel.value = tmp;
    update();
  });
  update();
}
