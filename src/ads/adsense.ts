import { IS_WEB_BUILD } from './platformBuild';

export type ConsentChoice = 'accepted' | 'essential' | 'unset';
export type AdPlacement = 'calculator-footer' | 'mathlab-footer' | 'content-footer';

const CONSENT_STORAGE_KEY = 'infinitycalc.consent.v1';

const PUBLISHER_CLIENT = IS_WEB_BUILD
  ? ['ca', 'pub', '3576465233830947'].join('-')
  : '';

const SLOT_ENV_MAP: Record<AdPlacement, () => string> = {
  'calculator-footer': () => (import.meta.env.VITE_ADSENSE_SLOT_CALC || '').trim(),
  'mathlab-footer': () => (import.meta.env.VITE_ADSENSE_SLOT_MATHLAB || '').trim(),
  'content-footer': () => (import.meta.env.VITE_ADSENSE_SLOT_CONTENT || '').trim(),
};

declare global {
  interface Window {
    adsbygoogle?: Array<Record<string, unknown>>;
  }
}

export function getConsentChoice(): ConsentChoice {
  if (!IS_WEB_BUILD || typeof window === 'undefined') return 'essential';
  try {
    const val = window.localStorage.getItem(CONSENT_STORAGE_KEY);
    if (val === 'accepted' || val === 'essential') return val;
    return 'unset';
  } catch {
    return 'unset';
  }
}

export function setConsentChoice(choice: 'accepted' | 'essential'): void {
  if (!IS_WEB_BUILD || typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {
    // Ignore storage errors
  }
}

export function getConfiguredSlotId(placement: AdPlacement): string {
  if (!IS_WEB_BUILD) return '';
  return SLOT_ENV_MAP[placement]();
}

export function hasRealAdSlot(placement: AdPlacement): boolean {
  const slot = getConfiguredSlotId(placement);
  return /^\d{8,14}$/.test(slot);
}

/**
 * Ensures the AdSense tag is present at most once in the DOM (Web builds only).
 * Note: Web production builds already inject the official script via Vite transformIndexHtml.
 */
export function ensureAdSenseScriptLoaded(): boolean {
  if (!IS_WEB_BUILD || typeof document === 'undefined') return false;
  if (getConsentChoice() !== 'accepted') return false;
  const selector = 'script[src*="pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]';
  return Boolean(document.querySelector(selector));
}

/**
 * Renders a clearly labeled, non-obstructive responsive AdSense placement strictly
 * when running the Web build, the user consented to personalized/ad scripts, AND a real
 * numeric AdSense ad-unit slot ID has been configured via VITE_ADSENSE_SLOT_*.
 *
 * Never invents slot IDs, never renders in account/payment/security screens,
 * and never overlays calculator keys or active calculations.
 */
export function mountAdSlot(
  container: HTMLElement | null,
  placement: AdPlacement,
  options?: { isComputing?: boolean; isProOrFounder?: boolean },
): void {
  if (!container) return;
  if (!IS_WEB_BUILD || options?.isComputing || options?.isProOrFounder) {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }

  const consent = getConsentChoice();
  const slotId = getConfiguredSlotId(placement);
  const validSlot = /^\d{8,14}$/.test(slotId);

  if (consent !== 'accepted') {
    container.innerHTML = '';
    container.hidden = true;
    return;
  }

  if (!validSlot) {
    // Honest empty state — no fake ad, no invented slot ID.
    container.innerHTML = `
      <div class="rounded-xl border border-dashed border-[var(--border)] bg-[var(--surface)]/50 px-3 py-2 text-[10px] text-[var(--text-muted)] flex items-center justify-between gap-2">
        <span>Advertisement area (Web only) · Waiting for verified AdSense ad-unit slot ID</span>
        <span class="font-mono opacity-75">AdSense pending review</span>
      </div>`;
    container.hidden = false;
    return;
  }

  const existing = container.querySelector<HTMLElement>(`ins[data-ad-slot="${slotId}"]`);
  if (existing) {
    container.hidden = false;
    return;
  }

  ensureAdSenseScriptLoaded();
  container.hidden = false;
  container.innerHTML = `
    <div class="rounded-xl border border-[var(--border)] bg-[var(--surface)]/60 p-2">
      <div class="text-[9px] font-mono uppercase tracking-wider text-[var(--text-muted)] mb-1">Advertisement</div>
      <ins
        class="adsbygoogle"
        style="display:block"
        data-ad-client="${PUBLISHER_CLIENT}"
        data-ad-slot="${slotId}"
        data-ad-format="auto"
        data-full-width-responsive="true"
      ></ins>
    </div>`;
  try {
    (window.adsbygoogle = window.adsbygoogle || []).push({});
  } catch {
    // AdSense script blocked by ad-blocker or not ready yet — degrade silently.
  }
}

export function getAdSenseRuntimeStatus() {
  return {
    isWebBuild: IS_WEB_BUILD,
    consent: getConsentChoice(),
    publisherConfigured: Boolean(PUBLISHER_CLIENT),
    slots: {
      calculator: hasRealAdSlot('calculator-footer'),
      mathlab: hasRealAdSlot('mathlab-footer'),
      content: hasRealAdSlot('content-footer'),
    },
  };
}
