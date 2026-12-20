import QRCode from 'qrcode';
import {
  APEXNOVA_AI_URL,
  APP_NAME,
  buildUpiDeepLink,
  PRO_PRICE_INR,
  PRO_PRICE_USD,
  STUDIO_NAME,
  UPI_AMOUNT_INR,
  UPI_ID,
  UPI_MERCHANT_NAME,
} from '../constants';
import type { PlatformEditionConfig, WaitGameId } from '../types';
import { escapeHtml, formatElapsedClock } from '../utils/format';
import { invokeNativeStorePurchase } from '../utils/platform';
import { sound } from '../utils/audio';
import { icons } from './icons';
import { mountBrickBreaker, type BrickBreakerInstance } from './games/brickBreaker';
import { mountGame2048, type Game2048Instance } from './games/game2048';

export interface UpgradeModalCallbacks {
  onUnlockPro: (source: 'upi' | 'itch' | 'native' | 'demo', refCode?: string) => void;
  onCopyText: (text: string, label: string) => void;
  onClose: () => void;
}

/** Edition-aware Upgrade to Pro modal (strictly hides UPI on Play Store / App Store / MS Store / Console). */
export function openUpgradeModal(
  edition: PlatformEditionConfig,
  callbacks: UpgradeModalCallbacks,
  upiIdOverride?: string,
): () => void {
  const effectiveUpiId = upiIdOverride?.trim() || UPI_ID;
  const effectiveDeepLink = buildUpiDeepLink(effectiveUpiId);
  const host = document.createElement('div');
  host.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Upgrade to InfinityCalc Pro');

  const upiSection = edition.allowsExternalUPI
    ? `
      <div class="border-t border-[var(--border)] pt-4 flex flex-col gap-4">
        <div class="flex flex-col sm:flex-row gap-4 items-center">
          <div class="bg-white p-2.5 rounded-xl shrink-0 border border-slate-200">
            <canvas data-upi-qr width="148" height="148" aria-label="UPI QR code for ApexNova Games" class="block w-[148px] h-[148px]"></canvas>
          </div>
          <div class="flex-1 flex flex-col gap-2 w-full">
            <div class="text-xs text-[var(--text-muted)]">Direct UPI Checkout (Web / India Users)</div>
            <div class="text-sm font-semibold">${UPI_MERCHANT_NAME} · ₹${UPI_AMOUNT_INR}</div>
            <div class="flex items-center gap-2 bg-[var(--bg)] border border-[var(--border)] rounded-xl px-3 py-2">
              <code class="font-mono text-xs flex-1 truncate">${escapeHtml(effectiveUpiId)}</code>
              <button type="button" data-copy-upi class="btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-semibold flex items-center gap-1 shrink-0">
                ${icons.copy}<span>Copy UPI ID</span>
              </button>
            </div>
            <a
              href="${effectiveDeepLink}"
              class="btn-accent w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 min-h-[42px]"
            >
              <span>Pay ₹${UPI_AMOUNT_INR} via UPI App</span>${icons.externalLink}
            </a>
          </div>
        </div>

        <form data-utr-form class="flex flex-col gap-2">
          <label for="utr-input" class="text-xs text-[var(--text-muted)]">Transaction Reference / UTR Number (12 digits after payment)</label>
          <div class="flex gap-2">
            <input
              id="utr-input"
              data-utr-input
              type="text"
              placeholder="e.g. 435612345678"
              class="flex-1 px-3 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs min-h-[42px]"
            />
            <button type="submit" class="btn-secondary px-4 py-2.5 rounded-xl text-xs font-semibold min-h-[42px] whitespace-nowrap">
              Verify &amp; Unlock
            </button>
          </div>
          <p data-utr-msg class="text-[11px] text-[var(--text-muted)]"></p>
        </form>
      </div>`
    : `
      <div class="border-t border-[var(--border)] pt-4 flex flex-col gap-3">
        <div class="lcd-screen p-3.5 text-xs flex flex-col gap-1.5">
          <strong>${escapeHtml(edition.bridgeLabel)}</strong>
          <p class="opacity-85">${escapeHtml(edition.policyNote)}</p>
        </div>
        <button
          type="button"
          data-native-buy
          class="btn-accent w-full py-3 rounded-xl text-xs font-semibold min-h-[44px]"
        >
          Purchase via ${escapeHtml(edition.shortName)} (${escapeHtml(edition.priceLabel)})
        </button>
        <p data-native-msg class="text-[11px] text-[var(--text-muted)]"></p>
      </div>`;

  const itchSection = edition.allowsItchKeyUnlock
    ? `
      <div class="border-t border-[var(--border)] pt-4 flex flex-col gap-2">
        <div class="text-xs font-semibold">itch.io Supporter / License Key Unlock</div>
        <p class="text-[11px] text-[var(--text-muted)]">Enter a supporter license key received after tipping on itch.io (format: <code class="font-mono">APEX-XXXX-XXXX</code>).</p>
        <form data-itch-form class="flex gap-2">
          <input
            type="text"
            data-itch-input
            placeholder="APEX-2026-PRO1"
            class="flex-1 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs min-h-[40px]"
          />
          <button type="submit" class="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Activate</button>
        </form>
        <p data-itch-msg class="text-[11px] text-[var(--text-muted)]"></p>
      </div>`
    : '';

  host.innerHTML = `
    <div class="surface-card w-full max-w-lg p-5 sm:p-6 flex flex-col gap-4 my-auto">
      <div class="flex items-start justify-between gap-3">
        <div>
          <h2 class="font-display text-xl font-bold tracking-tight flex items-center gap-2">
            ${icons.crown}<span>Upgrade to ${APP_NAME}</span>
          </h2>
          <p class="text-xs text-[var(--text-muted)] mt-0.5">${PRO_PRICE_USD} / ${PRO_PRICE_INR} Lifetime · ${escapeHtml(edition.name)}</p>
        </div>
        <button type="button" data-modal-close aria-label="Close upgrade modal" class="p-2 rounded-lg hover:bg-[var(--surface-hover)]">${icons.close}</button>
      </div>

      <ul class="text-xs text-[var(--text-muted)] grid grid-cols-1 sm:grid-cols-2 gap-1.5">
        <li class="flex items-center gap-1.5"><span style="color:var(--ok)">${icons.check}</span>Unlimited .txt million-digit exports</li>
        <li class="flex items-center gap-1.5"><span style="color:var(--ok)">${icons.check}</span>Gold, Matrix &amp; Retro Casio themes</li>
        <li class="flex items-center gap-1.5"><span style="color:var(--ok)">${icons.check}</span>All Arcade mini-games unlocked</li>
        <li class="flex items-center gap-1.5"><span style="color:var(--ok)">${icons.check}</span>Priority AI Solver workflows</li>
      </ul>

      ${upiSection}
      ${itchSection}

      <div class="border-t border-[var(--border)] pt-3 flex items-center justify-between gap-2 text-[11px] text-[var(--text-muted)]">
        <span>Powered by ${STUDIO_NAME}</span>
        <button type="button" data-try-demo class="underline hover:text-[var(--accent)]">Try Demo Pro Mode</button>
      </div>
    </div>
  `;

  document.body.appendChild(host);

  // Render crisp dynamic scannable UPI QR code on canvas
  const qrCanvas = host.querySelector<HTMLCanvasElement>('[data-upi-qr]');
  if (qrCanvas) {
    void QRCode.toCanvas(qrCanvas, effectiveDeepLink, {
      width: 148,
      margin: 1,
      color: { dark: '#0B0E14', light: '#FFFFFF' },
    }).catch(() => {
      // Fallback handled cleanly
    });
  }

  const close = () => {
    window.removeEventListener('keydown', onEsc);
    host.remove();
    callbacks.onClose();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  window.addEventListener('keydown', onEsc);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });
  host.querySelector('[data-modal-close]')?.addEventListener('click', close);

  host.querySelector('[data-copy-upi]')?.addEventListener('click', () => {
    callbacks.onCopyText(effectiveUpiId, `UPI ID ${effectiveUpiId} copied`);
  });

  host.querySelector('[data-try-demo]')?.addEventListener('click', () => {
    callbacks.onUnlockPro('demo');
    close();
  });

  const utrForm = host.querySelector<HTMLFormElement>('[data-utr-form]');
  utrForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (host.querySelector<HTMLInputElement>('[data-utr-input]')?.value ?? '').trim();
    const msgEl = host.querySelector<HTMLParagraphElement>('[data-utr-msg]')!;
    if (!/^[A-Za-z0-9]{10,22}$/.test(val)) {
      msgEl.textContent = 'Enter a valid 10–22 character alphanumeric UPI Reference / UTR ID.';
      msgEl.style.color = '#F59E0B';
      return;
    }
    sound.calcDone();
    callbacks.onUnlockPro('upi', val);
    close();
  });

  const itchForm = host.querySelector<HTMLFormElement>('[data-itch-form]');
  itchForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const val = (host.querySelector<HTMLInputElement>('[data-itch-input]')?.value ?? '').trim().toUpperCase();
    const msgEl = host.querySelector<HTMLParagraphElement>('[data-itch-msg]')!;
    if (!/^APEX-[A-Z0-9]{4}-[A-Z0-9]{4}$/.test(val)) {
      msgEl.textContent = 'Enter a valid supporter key formatted like APEX-2026-PRO1.';
      msgEl.style.color = '#F59E0B';
      return;
    }
    sound.calcDone();
    callbacks.onUnlockPro('itch', val);
    close();
  });

  host.querySelector('[data-native-buy]')?.addEventListener('click', async () => {
    const msgEl = host.querySelector<HTMLParagraphElement>('[data-native-msg]')!;
    const res = await invokeNativeStorePurchase(edition);
    msgEl.textContent = res.message;
    msgEl.style.color = res.ok ? '#22C55E' : '#F59E0B';
    if (res.ok) {
      callbacks.onUnlockPro('native');
    }
  });

  return close;
}

/** Play While You Wait mini-game drawer hosting Neon Brick Breaker & 2048 Number Merge. */
export function openWaitGameDrawer(
  initialGame: WaitGameId,
  getStatus: () => { running: boolean; elapsedMs: number; phase: string },
  onCancelCalc: () => void,
  onClose: () => void,
): { updateStatus: () => void; close: () => void } {
  let activeGame: WaitGameId = initialGame;
  let bb: BrickBreakerInstance | null = null;
  let g2048: Game2048Instance | null = null;

  const host = document.createElement('div');
  host.className = 'fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-black/75 overflow-y-auto';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Play While You Wait Arcade');

  host.innerHTML = `
    <div class="surface-card w-full max-w-xl p-4 sm:p-5 flex flex-col gap-4 my-auto">
      <div class="flex items-center justify-between gap-2">
        <div>
          <h2 class="font-display text-lg font-bold tracking-tight">Play While You Wait</h2>
          <p class="text-[11px] font-mono text-[var(--text-muted)]" data-drawer-status></p>
        </div>
        <div class="flex items-center gap-2">
          <button type="button" data-drawer-cancel-calc class="hidden px-2.5 py-1.5 rounded-lg text-[11px] font-semibold bg-[var(--key-danger)] text-[var(--key-danger-fg)]">Cancel Math</button>
          <button type="button" data-drawer-close aria-label="Close arcade drawer" class="p-2 rounded-lg hover:bg-[var(--surface-hover)]">${icons.close}</button>
        </div>
      </div>

      <div class="flex gap-1.5 p-1 rounded-xl bg-[var(--bg)] border border-[var(--border)] w-fit">
        <button type="button" data-switch-game="brick-breaker" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold">Neon Brick Breaker</button>
        <button type="button" data-switch-game="2048" class="px-3.5 py-1.5 rounded-lg text-xs font-semibold">2048 Merge</button>
      </div>

      <div data-drawer-game-mount></div>
    </div>
  `;

  document.body.appendChild(host);

  const statusEl = host.querySelector<HTMLParagraphElement>('[data-drawer-status]')!;
  const cancelBtn = host.querySelector<HTMLButtonElement>('[data-drawer-cancel-calc]')!;
  const mountEl = host.querySelector<HTMLDivElement>('[data-drawer-game-mount]')!;

  function unmountGame() {
    bb?.destroy();
    bb = null;
    g2048?.destroy();
    g2048 = null;
  }

  function mountSelected() {
    unmountGame();
    host.querySelectorAll<HTMLButtonElement>('[data-switch-game]').forEach((btn) => {
      const isAct = btn.dataset.switchGame === activeGame;
      btn.className = isAct
        ? 'px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[var(--accent)] text-[var(--accent-fg)]'
        : 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-[var(--text-muted)] hover:text-[var(--text)]';
    });
    if (activeGame === 'brick-breaker') {
      bb = mountBrickBreaker(mountEl);
    } else {
      g2048 = mountGame2048(mountEl);
    }
  }

  function updateStatus() {
    const st = getStatus();
    if (st.running) {
      statusEl.textContent = `Calculating in background · ${formatElapsedClock(st.elapsedMs)} · ${st.phase}`;
      cancelBtn.classList.remove('hidden');
    } else {
      statusEl.textContent = 'Background engine idle · Play freely!';
      cancelBtn.classList.add('hidden');
    }
  }

  const close = () => {
    unmountGame();
    window.removeEventListener('keydown', onEsc);
    host.remove();
    onClose();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };

  host.querySelectorAll<HTMLButtonElement>('[data-switch-game]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      activeGame = btn.dataset.switchGame as WaitGameId;
      mountSelected();
    });
  });

  cancelBtn.addEventListener('click', onCancelCalc);
  host.querySelector('[data-drawer-close]')?.addEventListener('click', close);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });
  window.addEventListener('keydown', onEsc);

  mountSelected();
  updateStatus();

  return { updateStatus, close };
}

/** Clean About ApexNova Games modal with store policy notes & developer Demo Pro preview toggle. */
export function openAboutModal(
  demoProEnabled: boolean,
  onToggleDemoPro: (enabled: boolean) => void,
  onClose: () => void,
): () => void {
  const host = document.createElement('div');
  host.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 overflow-y-auto';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'About InfinityCalc Pro');

  host.innerHTML = `
    <div class="surface-card w-full max-w-md p-6 flex flex-col gap-4 my-auto">
      <div class="flex items-start justify-between">
        <div>
          <h2 class="font-display text-xl font-bold tracking-tight">${APP_NAME}</h2>
          <p class="text-xs text-[var(--accent)] font-medium mt-0.5">Powered by ${STUDIO_NAME}</p>
        </div>
        <button type="button" data-about-close aria-label="Close about modal" class="p-1.5 rounded-lg hover:bg-[var(--surface-hover)]">${icons.close}</button>
      </div>
      <p class="text-xs text-[var(--text-muted)] leading-relaxed">
        InfinityCalc Pro pairs native JavaScript BigInt binary-splitting algorithms (factorial, exponentiation, fast-doubling Fibonacci, Chudnovsky Pi) with Decimal.js inside an offline-capable Web Worker so massive math never freezes your screen or outputs Infinity.
      </p>
      <div class="text-xs text-[var(--text-muted)] flex flex-col gap-1.5 border-t border-[var(--border)] pt-3">
        <strong class="text-[var(--text)]">Store Policy Compliance</strong>
        <p>Google Play Store and Apple App Store editions hide external UPI links and expose native in-app billing hooks. Web and itch.io editions support direct UPI checkout (${UPI_ID}).</p>
      </div>
      <label class="flex items-center gap-3 p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] cursor-pointer">
        <input type="checkbox" data-about-demo-pro ${demoProEnabled ? 'checked' : ''} class="w-4 h-4 accent-[var(--accent)] cursor-pointer" />
        <span class="text-xs">
          <strong class="block text-[var(--text)]">Demo Pro Mode (Preview Unlock)</strong>
          <span class="text-[var(--text-muted)]">Toggle all Pro themes and unlimited .txt exports for local testing.</span>
        </span>
      </label>
      <div class="grid grid-cols-3 gap-2">
        <a href="/website.html" target="_blank" rel="noopener noreferrer" class="btn-secondary py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 min-h-[38px]">
          <span>Website</span>${icons.externalLink}
        </a>
        <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="btn-secondary py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 min-h-[38px]">
          <span>Privacy</span>${icons.externalLink}
        </a>
        <a href="/terms.html" target="_blank" rel="noopener noreferrer" class="btn-secondary py-2 rounded-xl text-[11px] font-semibold flex items-center justify-center gap-1 min-h-[38px]">
          <span>Terms</span>${icons.externalLink}
        </a>
      </div>
      <a
        href="${APEXNOVA_AI_URL}"
        target="_blank"
        rel="noopener noreferrer"
        class="btn-secondary w-full py-2.5 rounded-xl text-xs font-semibold flex items-center justify-center gap-2 min-h-[40px]"
      >
        ${icons.sparkles}<span>Visit ApexNova AI</span>${icons.externalLink}
      </a>
      <button type="button" data-about-ok class="btn-accent w-full py-2.5 rounded-xl text-xs font-semibold min-h-[42px]">Done</button>
    </div>
  `;

  document.body.appendChild(host);
  const close = () => {
    window.removeEventListener('keydown', onEsc);
    host.remove();
    onClose();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onEsc);
  host.querySelector<HTMLInputElement>('[data-about-demo-pro]')?.addEventListener('change', (e) => {
    onToggleDemoPro((e.target as HTMLInputElement).checked);
  });
  host.querySelector('[data-about-close]')?.addEventListener('click', close);
  host.querySelector('[data-about-ok]')?.addEventListener('click', close);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });
  return close;
}

