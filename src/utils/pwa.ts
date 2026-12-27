import { registerSW } from 'virtual:pwa-register';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
}

export interface PWAState {
  isInstallable: boolean;
  isInstalled: boolean;
  isIOS: boolean;
  isOnline: boolean;
}

class PWAInstallManager {
  private deferredPrompt: BeforeInstallPromptEvent | null = null;
  private isInstalled = false;
  private isIOS = false;
  private isOnline = true;
  private listeners = new Set<(state: PWAState) => void>();
  private initialized = false;

  init() {
    if (this.initialized || typeof window === 'undefined') return;
    this.initialized = true;

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      (window.navigator as unknown as { standalone?: boolean }).standalone === true;
    this.isInstalled = standalone;
    this.isIOS = /iphone|ipad|ipod/i.test(window.navigator.userAgent);
    this.isOnline = navigator.onLine;

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.deferredPrompt = e as BeforeInstallPromptEvent;
      this.emit();
    });

    window.addEventListener('appinstalled', () => {
      this.isInstalled = true;
      this.deferredPrompt = null;
      this.emit();
    });

    window.addEventListener('online', () => {
      this.isOnline = true;
      this.emit();
    });

    window.addEventListener('offline', () => {
      this.isOnline = false;
      this.emit();
    });

    try {
      if (import.meta.env.DEV) {
        if ('serviceWorker' in navigator) {
          void navigator.serviceWorker.getRegistrations().then((regs) => {
            for (const reg of regs) {
              void reg.unregister();
            }
          });
        }
        if ('caches' in window) {
          void caches.keys().then((keys) => {
            for (const key of keys) {
              if (key.includes('workbox') || key.includes('precache') || key.includes('dev')) {
                void caches.delete(key);
              }
            }
          });
        }
      } else {
        registerSW({ immediate: true });
      }
    } catch {
      // Ignore SW registration failure in restricted iframe sandboxes
    }
  }

  getState(): PWAState {
    return {
      isInstallable: Boolean(this.deferredPrompt),
      isInstalled: this.isInstalled,
      isIOS: this.isIOS,
      isOnline: this.isOnline,
    };
  }

  subscribe(fn: (state: PWAState) => void): () => void {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  private emit() {
    const s = this.getState();
    this.listeners.forEach((fn) => fn(s));
  }

  async promptInstall(): Promise<boolean> {
    if (!this.deferredPrompt) return false;
    await this.deferredPrompt.prompt();
    const { outcome } = await this.deferredPrompt.userChoice;
    if (outcome === 'accepted') {
      this.isInstalled = true;
      this.deferredPrompt = null;
      this.emit();
      return true;
    }
    return false;
  }
}

export const pwa = new PWAInstallManager();
