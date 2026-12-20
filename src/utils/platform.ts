import { PLATFORM_EDITIONS } from '../constants';
import type { PlatformEditionConfig, PlatformEditionId } from '../types';

declare global {
  interface Window {
    AndroidBilling?: {
      purchase?: (sku: string) => Promise<{ ok: boolean; token?: string; message?: string }>;
    };
    webkit?: {
      messageHandlers?: {
        iapBridge?: {
          postMessage?: (payload: { action: string; productId: string }) => void;
        };
      };
    };
    msStoreIAP?: {
      requestPurchase?: (productId: string) => Promise<{ ok: boolean; message?: string }>;
    };
  }
}

/** Auto-detect target storefront edition from user-agent, referrer, TWA markers, or gamepad presence. */
export function detectPlatformEdition(): PlatformEditionId {
  if (typeof window === 'undefined') return 'web';

  const ua = navigator.userAgent || '';
  const ref = document.referrer || '';

  if (ref.includes('itch.io') || ref.includes('itch.zone') || window.location.hostname.includes('itch')) {
    return 'itch';
  }
  if (/Nintendo\s+Switch/i.test(ua)) return 'console-switch';
  if (/Xbox/i.test(ua)) return 'console-xbox';
  if (/PlayStation/i.test(ua)) return 'console-ps';
  if (window.AndroidBilling || document.referrer.startsWith('android-app://')) {
    return 'google-play';
  }
  if (
    window.webkit?.messageHandlers?.iapBridge ||
    (/iPhone|iPad|iPod/i.test(ua) && /AppleWebKit/i.test(ua) && !/Safari/i.test(ua))
  ) {
    return 'apple-store';
  }
  if (window.msStoreIAP) {
    return 'microsoft-store';
  }
  return 'web';
}

export function getEditionConfig(id: PlatformEditionId): PlatformEditionConfig {
  return PLATFORM_EDITIONS.find((e) => e.id === id) ?? PLATFORM_EDITIONS[0];
}

export interface NativePurchaseResult {
  handled: boolean;
  ok: boolean;
  message: string;
}

/** Trigger native store IAP bridge hooks when running inside wrapped store builds. */
export async function invokeNativeStorePurchase(
  edition: PlatformEditionConfig,
  productId = 'infinitycalc_pro_lifetime',
): Promise<NativePurchaseResult> {
  if (edition.id === 'google-play') {
    if (window.AndroidBilling?.purchase) {
      try {
        const res = await window.AndroidBilling.purchase(productId);
        return { handled: true, ok: res.ok, message: res.message ?? 'Google Play Billing completed.' };
      } catch (err) {
        return { handled: true, ok: false, message: err instanceof Error ? err.message : 'Billing failed.' };
      }
    }
    const navWithDG = navigator as Navigator & {
      getDigitalGoodsService?: (url: string) => Promise<unknown>;
    };
    if (typeof navWithDG.getDigitalGoodsService === 'function') {
      try {
        await navWithDG.getDigitalGoodsService('https://play.google.com/billing');
        return {
          handled: true,
          ok: true,
          message: 'Connected to Google Play Digital Goods API. Complete purchase in Play Sheet.',
        };
      } catch {
        // Fall through to helpful hook status
      }
    }
    return {
      handled: false,
      ok: false,
      message:
        'Google Play Billing hook ready (window.AndroidBilling / Digital Goods API). In web preview, toggle Demo Pro Mode in Settings to test Pro unlocks.',
    };
  }

  if (edition.id === 'apple-store') {
    if (window.webkit?.messageHandlers?.iapBridge?.postMessage) {
      window.webkit.messageHandlers.iapBridge.postMessage({ action: 'purchase', productId });
      return {
        handled: true,
        ok: true,
        message: 'Sent StoreKit purchase request to iOS iapBridge handler.',
      };
    }
    return {
      handled: false,
      ok: false,
      message:
        'Apple StoreKit hook ready (window.webkit.messageHandlers.iapBridge). In web preview, toggle Demo Pro Mode in Settings to test Pro unlocks.',
    };
  }

  if (edition.id === 'microsoft-store') {
    if (window.msStoreIAP?.requestPurchase) {
      const res = await window.msStoreIAP.requestPurchase(productId);
      return { handled: true, ok: res.ok, message: res.message ?? 'Microsoft Store purchase complete.' };
    }
    return {
      handled: false,
      ok: false,
      message:
        'Windows Store IAP hook ready (window.msStoreIAP). In web preview, toggle Demo Pro Mode in Settings to test Pro unlocks.',
    };
  }

  if (edition.isConsole) {
    return {
      handled: false,
      ok: false,
      message: `${edition.bridgeLabel} ready for native SDK wrapper integration. Toggle Demo Pro Mode in Settings to preview Pro features.`,
    };
  }

  return {
    handled: false,
    ok: false,
    message: 'Use Direct UPI checkout or supporter key unlock below.',
  };
}

/** Simple Gamepad API polling controller for Console Editions (Switch / Xbox / PlayStation). */
export class GamepadNavigator {
  private rafId: number | null = null;
  private lastActionAt = 0;
  private connectedName: string | null = null;
  private onStatus?: (name: string | null) => void;
  private onAction?: (action: 'left' | 'right' | 'up' | 'down' | 'confirm' | 'back' | 'tabPrev' | 'tabNext') => void;

  start(
    onAction: (action: 'left' | 'right' | 'up' | 'down' | 'confirm' | 'back' | 'tabPrev' | 'tabNext') => void,
    onStatus?: (name: string | null) => void,
  ) {
    this.stop();
    this.onAction = onAction;
    this.onStatus = onStatus;

    window.addEventListener('gamepadconnected', this.handleConnect);
    window.addEventListener('gamepaddisconnected', this.handleDisconnect);

    const loop = () => {
      this.poll();
      this.rafId = requestAnimationFrame(loop);
    };
    this.rafId = requestAnimationFrame(loop);
  }

  stop() {
    if (this.rafId !== null) {
      cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('gamepadconnected', this.handleConnect);
    window.removeEventListener('gamepaddisconnected', this.handleDisconnect);
  }

  private handleConnect = (e: GamepadEvent) => {
    this.connectedName = e.gamepad.id;
    this.onStatus?.(this.connectedName);
  };

  private handleDisconnect = () => {
    this.connectedName = null;
    this.onStatus?.(null);
  };

  private poll() {
    if (!navigator.getGamepads) return;
    const pads = navigator.getGamepads();
    const gp = pads.find((p) => p && p.connected);
    if (!gp) return;
    if (this.connectedName !== gp.id) {
      this.connectedName = gp.id;
      this.onStatus?.(gp.id);
    }

    const now = performance.now();
    if (now - this.lastActionAt < 180) return;

    const btn = (idx: number) => gp.buttons[idx]?.pressed ?? false;
    const axX = gp.axes[0] ?? 0;
    const axY = gp.axes[1] ?? 0;

    if (btn(14) || axX < -0.6) {
      this.lastActionAt = now;
      this.onAction?.('left');
    } else if (btn(15) || axX > 0.6) {
      this.lastActionAt = now;
      this.onAction?.('right');
    } else if (btn(12) || axY < -0.6) {
      this.lastActionAt = now;
      this.onAction?.('up');
    } else if (btn(13) || axY > 0.6) {
      this.lastActionAt = now;
      this.onAction?.('down');
    } else if (btn(0)) {
      this.lastActionAt = now;
      this.onAction?.('confirm');
    } else if (btn(1)) {
      this.lastActionAt = now;
      this.onAction?.('back');
    } else if (btn(4)) {
      this.lastActionAt = now;
      this.onAction?.('tabPrev');
    } else if (btn(5)) {
      this.lastActionAt = now;
      this.onAction?.('tabNext');
    }
  }
}
