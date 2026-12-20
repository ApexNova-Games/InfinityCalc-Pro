import { sound } from '../../utils/audio';
import { loadHighScores, saveHighScore } from '../../utils/storage';

interface ArcadeQuestion {
  prompt: string;
  answer: number;
  choices: number[];
}

function generateQuestion(level: number): ArcadeQuestion {
  const ops = level < 3 ? ['+', '-', '×'] : ['+', '-', '×', '÷', '^'];
  const op = ops[Math.floor(Math.random() * ops.length)];
  let prompt = '';
  let answer = 0;

  if (op === '+') {
    const a = 5 + Math.floor(Math.random() * (18 + level * 8));
    const b = 4 + Math.floor(Math.random() * (18 + level * 8));
    answer = a + b;
    prompt = `${a} + ${b}`;
  } else if (op === '-') {
    const a = 10 + Math.floor(Math.random() * (25 + level * 10));
    const b = 3 + Math.floor(Math.random() * a);
    answer = a - b;
    prompt = `${a} − ${b}`;
  } else if (op === '×') {
    const a = 2 + Math.floor(Math.random() * (8 + Math.min(10, level)));
    const b = 2 + Math.floor(Math.random() * 12);
    answer = a * b;
    prompt = `${a} × ${b}`;
  } else if (op === '÷') {
    const b = 2 + Math.floor(Math.random() * 11);
    answer = 2 + Math.floor(Math.random() * 14);
    const a = b * answer;
    prompt = `${a} ÷ ${b}`;
  } else {
    const base = 2 + Math.floor(Math.random() * 7);
    const exp = base <= 3 ? 2 + Math.floor(Math.random() * 3) : 2;
    answer = base ** exp;
    prompt = `${base}^${exp}`;
  }

  const wrong = new Set<number>();
  while (wrong.size < 3) {
    const delta = Math.max(1, Math.floor(Math.abs(answer) * 0.2) + 2);
    const offset = (Math.floor(Math.random() * delta * 2) - delta) || 1;
    const candidate = answer + offset;
    if (candidate !== answer && candidate >= 0) wrong.add(candidate);
  }
  const choices = [answer, ...Array.from(wrong)].sort(() => Math.random() - 0.5);
  return { prompt, answer, choices };
}

export interface MathArcadeInstance {
  destroy: () => void;
}

export function mountMathSpeedArcade(container: HTMLElement): MathArcadeInstance {
  let state: 'idle' | 'playing' | 'done' = 'idle';
  let timerId: number | null = null;
  let timeLeft = 60;
  let score = 0;
  let streak = 0;
  let answered = 0;
  let correctCount = 0;
  let best = loadHighScores().mathArcade;
  let current: ArcadeQuestion = generateQuestion(1);

  container.innerHTML = `
    <div class="surface-card p-5 flex flex-col gap-5">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 class="font-display text-lg font-bold tracking-tight">Math Speed Arcade</h3>
          <p class="text-xs text-[var(--text-muted)]">60-second mental reflex sprint with combo multipliers</p>
        </div>
        <div class="flex items-center gap-4 text-xs font-mono tabular-nums">
          <span>BEST <strong data-ma-best class="text-[var(--accent)]">${best}</strong></span>
          <span>TIME <strong data-ma-time>60s</strong></span>
          <span>SCORE <strong data-ma-score>0</strong></span>
        </div>
      </div>

      <div data-ma-stage class="rounded-xl border border-[var(--border)] bg-[var(--bg)] p-6 text-center min-h-[240px] flex flex-col items-center justify-center">
        <div data-ma-idle class="flex flex-col items-center gap-4">
          <p class="text-sm text-[var(--text-muted)] max-w-md">
            Answer as many rapid-fire arithmetic problems as you can in 60 seconds. Every 3 consecutive correct answers boosts your combo multiplier up to <strong class="text-[var(--text)]">5×</strong>.
          </p>
          <button type="button" data-ma-start class="btn-accent px-6 py-3 rounded-xl font-semibold text-sm min-h-[48px]">
            Start 60-Second Sprint
          </button>
        </div>

        <div data-ma-active class="hidden w-full max-w-md flex flex-col items-center gap-5">
          <div class="flex items-center justify-between w-full text-xs font-mono">
            <span data-ma-streak class="text-[var(--accent)]">Streak 0 · 1×</span>
            <span data-ma-progress class="text-[var(--text-muted)]">0 solved</span>
          </div>
          <div class="w-full h-1.5 rounded-full bg-[var(--surface-hover)] overflow-hidden">
            <div data-ma-bar class="h-full bg-[var(--accent)] transition-[width] duration-1000 linear" style="width:100%"></div>
          </div>
          <div data-ma-prompt class="font-mono text-4xl sm:text-5xl font-semibold tracking-tight tabular-nums py-2"></div>
          <div data-ma-choices class="grid grid-cols-2 gap-3 w-full"></div>
          <div data-ma-feedback class="h-5 text-xs font-medium"></div>
        </div>

        <div data-ma-done class="hidden flex flex-col items-center gap-4">
          <p class="text-xs font-mono text-[var(--accent)]">Time Up!</p>
          <div class="font-mono text-4xl font-bold tabular-nums" data-ma-final-score>0</div>
          <p class="text-xs text-[var(--text-muted)]" data-ma-summary></p>
          <button type="button" data-ma-restart class="btn-accent px-6 py-3 rounded-xl font-semibold text-sm min-h-[44px]">
            Play Again
          </button>
        </div>
      </div>
    </div>
  `;

  const idleEl = container.querySelector<HTMLDivElement>('[data-ma-idle]')!;
  const activeEl = container.querySelector<HTMLDivElement>('[data-ma-active]')!;
  const doneEl = container.querySelector<HTMLDivElement>('[data-ma-done]')!;
  const bestEl = container.querySelector<HTMLElement>('[data-ma-best]')!;
  const timeEl = container.querySelector<HTMLElement>('[data-ma-time]')!;
  const scoreEl = container.querySelector<HTMLElement>('[data-ma-score]')!;
  const streakEl = container.querySelector<HTMLElement>('[data-ma-streak]')!;
  const progressEl = container.querySelector<HTMLElement>('[data-ma-progress]')!;
  const barEl = container.querySelector<HTMLDivElement>('[data-ma-bar]')!;
  const promptEl = container.querySelector<HTMLDivElement>('[data-ma-prompt]')!;
  const choicesEl = container.querySelector<HTMLDivElement>('[data-ma-choices]')!;
  const feedbackEl = container.querySelector<HTMLDivElement>('[data-ma-feedback]')!;
  const finalScoreEl = container.querySelector<HTMLDivElement>('[data-ma-final-score]')!;
  const summaryEl = container.querySelector<HTMLParagraphElement>('[data-ma-summary]')!;

  function multiplier() {
    return Math.min(5, 1 + Math.floor(streak / 3));
  }

  function renderQuestion() {
    promptEl.textContent = current.prompt;
    streakEl.textContent = `Streak ${streak} · ${multiplier()}×`;
    progressEl.textContent = `${correctCount}/${answered} accurate`;
    choicesEl.innerHTML = current.choices
      .map(
        (c, idx) =>
          `<button type="button" data-ma-choice="${c}" class="min-h-[52px] rounded-xl border border-[var(--border)] bg-[var(--surface)] hover:border-[var(--accent)] hover:bg-[var(--surface-hover)] font-mono text-xl font-semibold tabular-nums transition-transform active:scale-[0.97]">
            <span class="sr-only">Choice ${idx + 1}: </span>${c}
          </button>`,
      )
      .join('');

    choicesEl.querySelectorAll<HTMLButtonElement>('[data-ma-choice]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (state !== 'playing') return;
        const picked = Number(btn.dataset.maChoice);
        answered++;
        if (picked === current.answer) {
          correctCount++;
          streak++;
          const pts = 10 * multiplier();
          score += pts;
          sound.correct();
          feedbackEl.textContent = `+${pts} points`;
          feedbackEl.style.color = '#22C55E';
        } else {
          streak = 0;
          sound.wrong();
          feedbackEl.textContent = `Correct answer was ${current.answer}`;
          feedbackEl.style.color = '#F59E0B';
        }
        scoreEl.textContent = String(score);
        current = generateQuestion(1 + Math.floor(correctCount / 5));
        renderQuestion();
      });
    });
  }

  function finish() {
    if (timerId !== null) {
      window.clearInterval(timerId);
      timerId = null;
    }
    state = 'done';
    best = saveHighScore('mathArcade', score).mathArcade;
    bestEl.textContent = String(best);
    activeEl.classList.add('hidden');
    doneEl.classList.remove('hidden');
    finalScoreEl.textContent = `${score} pts`;
    const acc = answered > 0 ? Math.round((correctCount / answered) * 100) : 0;
    summaryEl.textContent = `${correctCount} correct of ${answered} (${acc}% accuracy) · Best: ${best}`;
    sound.calcDone();
  }

  function start() {
    state = 'playing';
    timeLeft = 60;
    score = 0;
    streak = 0;
    answered = 0;
    correctCount = 0;
    current = generateQuestion(1);
    scoreEl.textContent = '0';
    timeEl.textContent = '60s';
    barEl.style.width = '100%';
    feedbackEl.textContent = '';
    idleEl.classList.add('hidden');
    doneEl.classList.add('hidden');
    activeEl.classList.remove('hidden');
    renderQuestion();
    sound.click();

    if (timerId !== null) window.clearInterval(timerId);
    timerId = window.setInterval(() => {
      timeLeft--;
      timeEl.textContent = `${Math.max(0, timeLeft)}s`;
      barEl.style.width = `${Math.max(0, (timeLeft / 60) * 100)}%`;
      if (timeLeft <= 0) finish();
    }, 1000);
  }

  container.querySelector('[data-ma-start]')?.addEventListener('click', start);
  container.querySelector('[data-ma-restart]')?.addEventListener('click', start);

  return {
    destroy() {
      if (timerId !== null) window.clearInterval(timerId);
    },
  };
}
