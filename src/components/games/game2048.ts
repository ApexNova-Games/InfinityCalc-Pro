import { sound } from '../../utils/audio';
import { loadHighScores, saveHighScore } from '../../utils/storage';
import {
  applyMove,
  canMoveAny,
  cloneGrid,
  createEmptyGrid,
  spawnRandomTile,
  type Direction,
  type Grid2048,
} from './game2048Rules';

const TILE_STYLES: Record<number, { bg: string; fg: string }> = {
  0: { bg: 'rgba(255,255,255,0.04)', fg: 'transparent' },
  2: { bg: '#1E293B', fg: '#F8FAFC' },
  4: { bg: '#27354A', fg: '#F8FAFC' },
  8: { bg: '#0EA5E9', fg: '#04121C' },
  16: { bg: '#0284C7', fg: '#FFFFFF' },
  32: { bg: '#6366F1', fg: '#FFFFFF' },
  64: { bg: '#4F46E5', fg: '#FFFFFF' },
  128: { bg: '#F59E0B', fg: '#1A1102' },
  256: { bg: '#D97706', fg: '#FFFFFF' },
  512: { bg: '#10B981', fg: '#041F14' },
  1024: { bg: '#059669', fg: '#FFFFFF' },
  2048: { bg: '#FACC15', fg: '#1F1802' },
};

export interface Game2048Instance {
  destroy: () => void;
}

export function mountGame2048(container: HTMLElement): Game2048Instance {
  let grid: Grid2048 = spawnRandomTile(spawnRandomTile(createEmptyGrid()));
  let prevGrid: Grid2048 | null = null;
  let prevScore = 0;
  let score = 0;
  let best = loadHighScores().game2048;
  let wonShown = false;
  let isOver = false;

  container.innerHTML = `
    <div class="flex flex-col gap-3 w-full max-w-[360px] mx-auto select-none">
      <div class="flex items-center justify-between text-xs font-mono tabular-nums">
        <div class="flex items-center gap-4">
          <span>SCORE <strong data-2048-score class="text-[var(--accent)]">0</strong></span>
          <span>BEST <strong data-2048-best>${best}</strong></span>
        </div>
        <div class="flex items-center gap-1.5">
          <button type="button" data-2048-undo class="px-2.5 py-1.5 rounded border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[11px] disabled:opacity-40" disabled>Undo</button>
          <button type="button" data-2048-reset class="px-2.5 py-1.5 rounded border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[11px]">New</button>
        </div>
      </div>

      <div class="relative rounded-xl p-2.5 border border-[var(--border)] bg-[#0B0F17] touch-none" data-2048-board>
        <div data-2048-grid class="grid grid-cols-4 gap-2"></div>
        <div data-2048-overlay class="hidden absolute inset-0 rounded-xl bg-[#0B0F17]/88 flex flex-col items-center justify-center p-4 text-center">
          <h4 data-2048-ov-title class="font-display text-xl font-bold text-white">Game Over</h4>
          <p data-2048-ov-sub class="text-xs text-slate-300 mt-1 mb-4">Score: 0</p>
          <button type="button" data-2048-ov-btn class="btn-accent px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]">Play Again</button>
        </div>
      </div>

      <div class="grid grid-cols-3 gap-1.5 w-[180px] mx-auto sm:hidden">
        <div></div>
        <button type="button" data-dir="up" aria-label="Move up" class="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-bold">↑</button>
        <div></div>
        <button type="button" data-dir="left" aria-label="Move left" class="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-bold">←</button>
        <button type="button" data-dir="down" aria-label="Move down" class="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-bold">↓</button>
        <button type="button" data-dir="right" aria-label="Move right" class="h-10 rounded-lg border border-[var(--border)] bg-[var(--surface)] text-sm font-bold">→</button>
      </div>
      <p class="text-center text-[11px] text-[var(--text-muted)]">Arrow keys, WASD, or swipe to merge tiles</p>
    </div>
  `;

  const gridEl = container.querySelector<HTMLDivElement>('[data-2048-grid]')!;
  const boardEl = container.querySelector<HTMLDivElement>('[data-2048-board]')!;
  const scoreEl = container.querySelector<HTMLElement>('[data-2048-score]')!;
  const bestEl = container.querySelector<HTMLElement>('[data-2048-best]')!;
  const undoBtn = container.querySelector<HTMLButtonElement>('[data-2048-undo]')!;
  const resetBtn = container.querySelector<HTMLButtonElement>('[data-2048-reset]')!;
  const overlay = container.querySelector<HTMLDivElement>('[data-2048-overlay]')!;
  const ovTitle = container.querySelector<HTMLHeadingElement>('[data-2048-ov-title]')!;
  const ovSub = container.querySelector<HTMLParagraphElement>('[data-2048-ov-sub]')!;
  const ovBtn = container.querySelector<HTMLButtonElement>('[data-2048-ov-btn]')!;

  function render() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    undoBtn.disabled = !prevGrid;
    gridEl.innerHTML = grid
      .flat()
      .map((val) => {
        const st = TILE_STYLES[val] ?? { bg: '#EAB308', fg: '#0F0D02' };
        const sizeCls = val >= 1024 ? 'text-base' : val >= 128 ? 'text-lg' : 'text-xl';
        return `<div class="aspect-square rounded-lg flex items-center justify-center font-mono font-semibold tabular-nums transition-transform duration-150 ${sizeCls}" style="background:${st.bg};color:${st.fg}">${val > 0 ? val : ''}</div>`;
      })
      .join('');
  }

  function move(dir: Direction) {
    if (isOver) return;
    const res = applyMove(grid, dir);
    if (!res.moved) return;
    prevGrid = cloneGrid(grid);
    prevScore = score;
    grid = spawnRandomTile(res.grid);
    score += res.scoreGained;
    if (score > best) {
      best = saveHighScore('game2048', score).game2048;
    }
    if (res.mergedValues.length > 0) {
      sound.merge(Math.max(...res.mergedValues));
    } else {
      sound.click();
    }
    render();

    if (res.maxTile >= 2048 && !wonShown) {
      wonShown = true;
      ovTitle.textContent = 'You reached 2048!';
      ovSub.textContent = `Score: ${score}. Keep playing or start a new game.`;
      ovBtn.textContent = 'Continue';
      overlay.classList.remove('hidden');
      sound.calcDone();
      return;
    }

    if (!canMoveAny(grid)) {
      isOver = true;
      ovTitle.textContent = 'No Moves Left';
      ovSub.textContent = `Final score: ${score} · Best: ${best}`;
      ovBtn.textContent = 'Play Again';
      overlay.classList.remove('hidden');
      sound.gameOver();
    }
  }

  function reset() {
    grid = spawnRandomTile(spawnRandomTile(createEmptyGrid()));
    prevGrid = null;
    score = 0;
    wonShown = false;
    isOver = false;
    overlay.classList.add('hidden');
    sound.click();
    render();
  }

  const onKeyDown = (e: KeyboardEvent) => {
    const activeTag = document.activeElement?.tagName;
    if (activeTag === 'INPUT' || activeTag === 'TEXTAREA' || activeTag === 'SELECT') return;
    if (e.code === 'ArrowLeft' || e.code === 'KeyA') {
      e.preventDefault();
      move('left');
    } else if (e.code === 'ArrowRight' || e.code === 'KeyD') {
      e.preventDefault();
      move('right');
    } else if (e.code === 'ArrowUp' || e.code === 'KeyW') {
      e.preventDefault();
      move('up');
    } else if (e.code === 'ArrowDown' || e.code === 'KeyS') {
      e.preventDefault();
      move('down');
    }
  };

  let touchStartX = 0;
  let touchStartY = 0;
  const onTouchStart = (e: TouchEvent) => {
    if (!e.touches[0]) return;
    touchStartX = e.touches[0].clientX;
    touchStartY = e.touches[0].clientY;
  };
  const onTouchEnd = (e: TouchEvent) => {
    if (!e.changedTouches[0]) return;
    const dx = e.changedTouches[0].clientX - touchStartX;
    const dy = e.changedTouches[0].clientY - touchStartY;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) move(dx > 0 ? 'right' : 'left');
    else move(dy > 0 ? 'down' : 'up');
  };

  container.querySelectorAll<HTMLButtonElement>('[data-dir]').forEach((btn) => {
    btn.addEventListener('click', () => move(btn.dataset.dir as Direction));
  });

  undoBtn.addEventListener('click', () => {
    if (!prevGrid) return;
    grid = prevGrid;
    score = prevScore;
    prevGrid = null;
    isOver = false;
    overlay.classList.add('hidden');
    sound.click();
    render();
  });
  resetBtn.addEventListener('click', reset);
  ovBtn.addEventListener('click', () => {
    if (isOver) reset();
    else overlay.classList.add('hidden');
  });
  window.addEventListener('keydown', onKeyDown);
  boardEl.addEventListener('touchstart', onTouchStart, { passive: true });
  boardEl.addEventListener('touchend', onTouchEnd, { passive: true });

  render();

  return {
    destroy() {
      window.removeEventListener('keydown', onKeyDown);
      boardEl.removeEventListener('touchstart', onTouchStart);
      boardEl.removeEventListener('touchend', onTouchEnd);
    },
  };
}
