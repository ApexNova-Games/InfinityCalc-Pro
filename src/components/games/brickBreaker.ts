import { sound } from '../../utils/audio';
import { loadHighScores, saveHighScore } from '../../utils/storage';

interface Brick {
  x: number;
  y: number;
  w: number;
  h: number;
  hp: number;
  maxHp: number;
  color: string;
  flash: number;
}

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  active: boolean;
}

export interface BrickBreakerInstance {
  destroy: () => void;
  setPaused: (paused: boolean) => void;
}

export function mountBrickBreaker(container: HTMLElement): BrickBreakerInstance {
  const highScore = loadHighScores().brickBreaker;

  container.innerHTML = `
    <div class="flex flex-col gap-3 w-full max-w-[460px] mx-auto">
      <div class="flex items-center justify-between text-xs font-mono tabular-nums px-1">
        <div class="flex items-center gap-3">
          <span>SCORE <strong data-bb-score class="text-[var(--accent)]">0</strong></span>
          <span>BEST <strong data-bb-best>${highScore}</strong></span>
          <span>LVL <strong data-bb-level>1</strong></span>
        </div>
        <div class="flex items-center gap-2">
          <span data-bb-lives aria-label="Lives">♥♥♥</span>
          <button type="button" data-bb-pause class="px-2 py-1 rounded border border-[var(--border)] hover:bg-[var(--surface-hover)] text-[11px]">Pause</button>
        </div>
      </div>

      <div class="relative rounded-xl overflow-hidden border border-[var(--border)] bg-[#090D14] select-none touch-none">
        <canvas data-bb-canvas data-testid="brick-breaker-canvas" width="420" height="320" class="block w-full h-auto"></canvas>
        <div data-bb-overlay class="absolute inset-0 flex flex-col items-center justify-center bg-[#090D14]/80 p-4 text-center">
          <h4 data-bb-title class="font-display text-xl font-bold text-white tracking-tight">Neon Brick Breaker</h4>
          <p data-bb-sub class="text-xs text-slate-300 mt-1 mb-4">Move paddle with mouse, touch, or ← / → keys</p>
          <button type="button" data-bb-start data-start="true" class="btn-accent px-5 py-2.5 rounded-lg text-sm font-semibold min-h-[44px]">
            Start Game
          </button>
        </div>
      </div>

      <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)] px-1">
        <span>← / → or Drag to move · P to pause</span>
        <span data-bb-combo class="font-mono text-[var(--accent)]"></span>
      </div>
    </div>
  `;

  const canvas = container.querySelector<HTMLCanvasElement>('[data-bb-canvas]')!;
  const ctx = canvas.getContext('2d')!;
  const overlay = container.querySelector<HTMLDivElement>('[data-bb-overlay]')!;
  const titleEl = container.querySelector<HTMLHeadingElement>('[data-bb-title]')!;
  const subEl = container.querySelector<HTMLParagraphElement>('[data-bb-sub]')!;
  const startBtn = container.querySelector<HTMLButtonElement>('[data-bb-start]')!;
  const pauseBtn = container.querySelector<HTMLButtonElement>('[data-bb-pause]')!;
  const scoreEl = container.querySelector<HTMLElement>('[data-bb-score]')!;
  const bestEl = container.querySelector<HTMLElement>('[data-bb-best]')!;
  const levelEl = container.querySelector<HTMLElement>('[data-bb-level]')!;
  const livesEl = container.querySelector<HTMLElement>('[data-bb-lives]')!;
  const comboEl = container.querySelector<HTMLElement>('[data-bb-combo]')!;

  const W = 420;
  const H = 320;

  let mode: 'title' | 'playing' | 'paused' | 'gameover' = 'title';
  let score = 0;
  let best = highScore;
  let lives = 3;
  let level = 1;
  let combo = 0;
  let paddleX = W / 2 - 42;
  let paddleW = 84;
  const paddleH = 10;
  const paddleY = H - 24;
  let paddleSquash = 1;

  let ballX = W / 2;
  let ballY = paddleY - 12;
  let ballVX = 175;
  let ballVY = -210;
  const ballR = 6;

  let shake = 0;
  let hitstop = 0;
  let bricks: Brick[] = [];

  const particles: Particle[] = Array.from({ length: 120 }, () => ({
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    life: 0,
    maxLife: 1,
    color: '#fff',
    size: 2,
    active: false,
  }));
  let particleCursor = 0;

  const held = new Set<string>();
  let rafId = 0;
  let lastTime = performance.now();

  const ROW_COLORS = ['#38BDF8', '#2DD4BF', '#A78BFA', '#F59E0B', '#FB7185'];

  function spawnBurst(x: number, y: number, color: string, count = 12) {
    for (let i = 0; i < count; i++) {
      const p = particles[particleCursor++ % particles.length];
      const angle = Math.random() * Math.PI * 2;
      const spd = 45 + Math.random() * 145;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * spd;
      p.vy = Math.sin(angle) * spd;
      p.life = 0.25 + Math.random() * 0.35;
      p.maxLife = p.life;
      p.color = color;
      p.size = 2 + Math.random() * 3;
      p.active = true;
    }
  }

  function buildLevel(lvl: number) {
    bricks = [];
    const cols = 7;
    const rows = Math.min(6, 3 + lvl);
    const padX = 16;
    const gap = 6;
    const brickW = (W - padX * 2 - gap * (cols - 1)) / cols;
    const brickH = 16;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hp = r === 0 && lvl >= 2 ? 2 : 1;
        bricks.push({
          x: padX + c * (brickW + gap),
          y: 36 + r * (brickH + gap),
          w: brickW,
          h: brickH,
          hp,
          maxHp: hp,
          color: ROW_COLORS[r % ROW_COLORS.length],
          flash: 0,
        });
      }
    }
    paddleW = Math.max(64, 88 - lvl * 4);
  }

  function resetBall() {
    ballX = paddleX + paddleW / 2;
    ballY = paddleY - 12;
    const speed = 200 + level * 18;
    const dir = Math.random() < 0.5 ? -1 : 1;
    ballVX = dir * speed * 0.65;
    ballVY = -speed * 0.85;
    combo = 0;
  }

  function syncHud() {
    scoreEl.textContent = String(score);
    bestEl.textContent = String(best);
    levelEl.textContent = String(level);
    livesEl.textContent = '♥'.repeat(Math.max(0, lives)) + '♡'.repeat(Math.max(0, 3 - lives));
    comboEl.textContent = combo >= 2 ? `${combo}x Combo` : '';
  }

  function startGame() {
    score = 0;
    lives = 3;
    level = 1;
    combo = 0;
    paddleX = W / 2 - paddleW / 2;
    buildLevel(level);
    resetBall();
    mode = 'playing';
    overlay.classList.add('hidden');
    pauseBtn.textContent = 'Pause';
    syncHud();
    sound.click();
  }

  function togglePause() {
    if (mode === 'playing') {
      mode = 'paused';
      titleEl.textContent = 'Paused';
      subEl.textContent = `Score: ${score} · Level ${level}`;
      startBtn.textContent = 'Resume';
      overlay.classList.remove('hidden');
      pauseBtn.textContent = 'Resume';
    } else if (mode === 'paused') {
      mode = 'playing';
      overlay.classList.add('hidden');
      pauseBtn.textContent = 'Pause';
      lastTime = performance.now();
    }
  }

  function gameOver(victory = false) {
    mode = 'gameover';
    best = saveHighScore('brickBreaker', score).brickBreaker;
    syncHud();
    titleEl.textContent = victory ? 'Board Cleared!' : 'Game Over';
    subEl.textContent = `Final score: ${score} · Best: ${best}`;
    startBtn.textContent = 'Play Again';
    overlay.classList.remove('hidden');
    sound.gameOver();
  }

  function update(dt: number) {
    shake = Math.max(0, shake - dt * 28);
    paddleSquash += (1 - paddleSquash) * Math.min(1, dt * 16);

    for (const p of particles) {
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += 120 * dt;
    }

    if (mode !== 'playing') return;
    if (hitstop > 0) {
      hitstop -= dt;
      return;
    }

    const paddleSpeed = 320;
    if (held.has('ArrowLeft') || held.has('KeyA')) paddleX -= paddleSpeed * dt;
    if (held.has('ArrowRight') || held.has('KeyD')) paddleX += paddleSpeed * dt;
    paddleX = Math.max(0, Math.min(W - paddleW, paddleX));

    ballX += ballVX * dt;
    ballY += ballVY * dt;

    if (ballX - ballR < 0) {
      ballX = ballR;
      ballVX = Math.abs(ballVX);
    } else if (ballX + ballR > W) {
      ballX = W - ballR;
      ballVX = -Math.abs(ballVX);
    }
    if (ballY - ballR < 0) {
      ballY = ballR;
      ballVY = Math.abs(ballVY);
    }

    // Paddle bounce
    if (
      ballVY > 0 &&
      ballY + ballR >= paddleY &&
      ballY - ballR <= paddleY + paddleH &&
      ballX >= paddleX - 4 &&
      ballX <= paddleX + paddleW + 4
    ) {
      const hitPos = (ballX - (paddleX + paddleW / 2)) / (paddleW / 2);
      const speed = Math.min(390, Math.hypot(ballVX, ballVY) * 1.015);
      const angle = hitPos * (Math.PI / 3);
      ballVX = Math.sin(angle) * speed;
      ballVY = -Math.abs(Math.cos(angle) * speed);
      ballY = paddleY - ballR;
      combo = 0;
      paddleSquash = 1.24;
      spawnBurst(ballX, paddleY, '#38BDF8', 6);
      sound.paddleBounce();
      syncHud();
    }

    // Brick collisions
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      if (b.flash > 0) b.flash = Math.max(0, b.flash - dt);
      if (
        ballX + ballR > b.x &&
        ballX - ballR < b.x + b.w &&
        ballY + ballR > b.y &&
        ballY - ballR < b.y + b.h
      ) {
        const overlapX = Math.min(ballX + ballR - b.x, b.x + b.w - (ballX - ballR));
        const overlapY = Math.min(ballY + ballR - b.y, b.y + b.h - (ballY - ballR));
        if (overlapX < overlapY) ballVX = -ballVX;
        else ballVY = -ballVY;

        b.hp -= 1;
        b.flash = 0.1;
        combo++;
        const pts = (b.hp <= 0 ? 10 : 5) * Math.min(5, Math.max(1, combo));
        score += pts;
        if (score > best) best = score;
        shake = b.hp <= 0 ? 4 : 2;
        if (b.hp <= 0) {
          hitstop = 0.025;
          spawnBurst(b.x + b.w / 2, b.y + b.h / 2, b.color, 14);
        } else {
          spawnBurst(ballX, ballY, '#FFFFFF', 5);
        }
        sound.brickHit(combo);
        syncHud();
        break;
      }
    }

    if (bricks.every((b) => b.hp <= 0)) {
      level++;
      score += 100;
      if (score > best) best = score;
      saveHighScore('brickBreaker', best);
      buildLevel(level);
      resetBall();
      syncHud();
      sound.calcDone();
    }

    // Ball drop
    if (ballY - ballR > H) {
      lives--;
      shake = 6;
      sound.wrong();
      syncHud();
      if (lives <= 0) {
        gameOver(false);
      } else {
        resetBall();
      }
    }
  }

  function render() {
    ctx.save();
    ctx.clearRect(0, 0, W, H);

    // Subtle deep grid background
    ctx.fillStyle = '#090D14';
    ctx.fillRect(0, 0, W, H);
    ctx.strokeStyle = 'rgba(255,255,255,0.035)';
    ctx.lineWidth = 1;
    for (let x = 28; x < W; x += 28) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, H);
      ctx.stroke();
    }
    for (let y = 28; y < H; y += 28) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(W, y);
      ctx.stroke();
    }

    if (shake > 0.1) {
      const sx = (Math.random() - 0.5) * shake;
      const sy = (Math.random() - 0.5) * shake;
      ctx.translate(sx, sy);
    }

    // Bricks
    for (const b of bricks) {
      if (b.hp <= 0) continue;
      ctx.fillStyle = b.flash > 0 ? '#FFFFFF' : b.color;
      ctx.globalAlpha = b.hp === 2 ? 1 : 0.9;
      ctx.beginPath();
      ctx.roundRect(b.x, b.y, b.w, b.h, 3);
      ctx.fill();
      if (b.hp === 2) {
        ctx.strokeStyle = '#FFFFFF';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
    ctx.globalAlpha = 1;

    // Particles
    for (const p of particles) {
      if (!p.active) continue;
      ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
      ctx.fillStyle = p.color;
      ctx.fillRect(p.x - p.size / 2, p.y - p.size / 2, p.size, p.size);
    }
    ctx.globalAlpha = 1;

    // Paddle
    const pw = paddleW * paddleSquash;
    const ph = paddleH / Math.sqrt(paddleSquash);
    const px = paddleX + (paddleW - pw) / 2;
    const py = paddleY + (paddleH - ph) / 2;
    ctx.fillStyle = '#E2E8F0';
    ctx.beginPath();
    ctx.roundRect(px, py, pw, ph, 5);
    ctx.fill();
    ctx.fillStyle = '#38BDF8';
    ctx.fillRect(px + 10, py + 2, pw - 20, 2);

    // Ball
    ctx.fillStyle = '#FFFFFF';
    ctx.beginPath();
    ctx.arc(ballX, ballY, ballR, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function loop(now: number) {
    const dt = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    update(dt);
    render();
    rafId = requestAnimationFrame(loop);
  }

  const movePointer = (clientX: number) => {
    const rect = canvas.getBoundingClientRect();
    if (rect.width <= 0) return;
    const x = ((clientX - rect.left) / rect.width) * W;
    paddleX = Math.max(0, Math.min(W - paddleW, x - paddleW / 2));
  };

  const onMouseMove = (e: MouseEvent) => {
    if (mode === 'playing') movePointer(e.clientX);
  };
  const onTouchMove = (e: TouchEvent) => {
    if (mode === 'playing' && e.touches[0]) {
      movePointer(e.touches[0].clientX);
    }
  };
  const onKeyDown = (e: KeyboardEvent) => {
    if (['ArrowLeft', 'ArrowRight', 'KeyA', 'KeyD'].includes(e.code)) held.add(e.code);
    if (e.code === 'KeyP' && (mode === 'playing' || mode === 'paused')) togglePause();
  };
  const onKeyUp = (e: KeyboardEvent) => held.delete(e.code);
  const onBlur = () => held.clear();

  buildLevel(1);
  syncHud();
  render();
  rafId = requestAnimationFrame(loop);

  startBtn.addEventListener('click', () => {
    if (mode === 'paused') togglePause();
    else startGame();
  });
  pauseBtn.addEventListener('click', togglePause);
  canvas.addEventListener('mousemove', onMouseMove);
  canvas.addEventListener('touchmove', onTouchMove, { passive: true });
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', onBlur);

  return {
    setPaused(paused: boolean) {
      if (paused && mode === 'playing') togglePause();
    },
    destroy() {
      cancelAnimationFrame(rafId);
      canvas.removeEventListener('mousemove', onMouseMove);
      canvas.removeEventListener('touchmove', onTouchMove);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', onBlur);
    },
  };
}
