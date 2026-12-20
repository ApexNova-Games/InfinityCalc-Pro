import type {
  AppIconId,
  AppSettings,
  FontStyleId,
  KeyDensityId,
  KeyShapeId,
  PersonalizationSettings,
  SoundPackId,
  WallpaperId,
} from '../types';
import {
  ACCENT_SWATCHES,
  APP_ICONS,
  FONT_STYLES,
  isSafeImageDataUrl,
  KEY_DENSITIES,
  KEY_SHAPES,
  renderAppIconHtml,
  SOUND_PACKS,
  STATUS_PRESETS,
  WALLPAPERS,
} from '../utils/personalization';
import { escapeHtml } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';

export interface PersonalizeModalCallbacks {
  getSettings: () => AppSettings;
  isUnlocked: () => boolean;
  isFounder: () => boolean;
  onUpdate: (patch: Partial<PersonalizationSettings>) => void;
  onReset: () => void;
  onOpenUpgrade: () => void;
  onToast: (msg: string) => void;
  onClose: () => void;
}

/** Interactive WhatsApp-style Personalization Studio modal (Wallpapers, Icon Packs, Keypad Bubbles, Accent, Fonts, Sound Packs & Status Bio). */
export function openPersonalizeModal(callbacks: PersonalizeModalCallbacks): () => void {
  const host = document.createElement('div');
  host.className = 'fixed inset-0 z-50 flex items-center justify-center p-2.5 sm:p-4 bg-black/75 overflow-y-auto';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Personalization Studio');

  const render = () => {
    const p = callbacks.getSettings().personalization;
    const unlocked = callbacks.isUnlocked();
    const founder = callbacks.isFounder();

    const lockPill = (isPro: boolean) =>
      isPro && !unlocked
        ? `<span class="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded text-[9px] font-mono bg-amber-500/20 text-amber-300 border border-amber-400/25">${icons.lock}PRO</span>`
        : '';

    const activeWp = WALLPAPERS.find((w) => w.id === p.wallpaper) ?? WALLPAPERS[0];
    const previewWpCss =
      p.wallpaper === 'custom' && p.customWallpaperDataUrl && isSafeImageDataUrl(p.customWallpaperDataUrl)
        ? `linear-gradient(rgba(10,12,16,${p.wallpaperDim / 100}),rgba(10,12,16,${p.wallpaperDim / 100})), url("${p.customWallpaperDataUrl}") center / cover no-repeat`
        : activeWp.previewCss;

    host.innerHTML = `
      <div class="surface-card w-full max-w-3xl p-4 sm:p-6 flex flex-col gap-5 my-auto max-h-[92vh] overflow-y-auto digits-scroll">
        <div class="flex items-start justify-between gap-3 py-1 border-b border-[var(--border)] shrink-0">
          <div class="flex items-center gap-2.5">
            ${renderAppIconHtml(p.iconId, 34)}
            <div>
              <h2 class="font-display text-lg sm:text-xl font-bold tracking-tight flex items-center gap-2">
                <span>Personalize Studio</span>
                ${
                  founder
                    ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-amber-500/20 text-amber-300 border border-amber-400/30">FOUNDER ALL-ACCESS</span>`
                    : unlocked
                      ? `<span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/20 text-emerald-300">PRO UNLOCKED</span>`
                      : ''
                }
              </h2>
              <p class="text-[11px] text-[var(--text-muted)]">WhatsApp-style wallpapers, custom app icons, keypad shapes, accents, fonts, sound packs &amp; status bio.</p>
            </div>
          </div>
          <div class="flex items-center gap-2 shrink-0">
            ${
              !unlocked
                ? `<button type="button" data-pz-upgrade class="btn-accent px-3 py-1.5 rounded-lg text-[11px] font-semibold whitespace-nowrap">Unlock All</button>`
                : ''
            }
            <button type="button" data-pz-close aria-label="Close personalization studio" class="p-2 rounded-lg hover:bg-[var(--surface-hover)]">${icons.close}</button>
          </div>
        </div>

        <!-- Live Interactive Preview -->
        <div class="rounded-2xl border border-[var(--border-strong)] p-4 flex flex-col gap-3 shrink-0" style="background:${previewWpCss}">
          <div class="flex items-center justify-between gap-3">
            <div class="flex items-center gap-2.5 min-w-0">
              ${renderAppIconHtml(p.iconId, 30)}
              <div class="min-w-0">
                <div class="text-xs font-bold flex items-center gap-1.5 truncate">
                  <span>${escapeHtml(p.displayName || 'Guest')}</span>
                  ${founder ? `<span class="text-amber-300" title="Verified Founder">${icons.crown}</span>` : ''}
                </div>
                <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(p.statusBio || 'Zero-timeout big-number explorer')}</div>
              </div>
            </div>
            <span class="text-[10px] font-mono px-2 py-1 rounded-lg border border-[var(--border)] bg-[var(--surface)]/80 shrink-0">Live Preview</span>
          </div>
          <div class="grid grid-cols-4 gap-2 max-w-xs">
            <div class="calc-key calc-key-num text-xs">7</div>
            <div class="calc-key calc-key-num text-xs">8</div>
            <div class="calc-key calc-key-op text-xs">×</div>
            <div class="calc-key calc-key-eq text-xs">=</div>
          </div>
        </div>

        <!-- Profile & Status Bio (WhatsApp-style About) -->
        <section class="flex flex-col gap-2.5">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Profile Name &amp; Status Bio</h3>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              data-pz-name
              value="${escapeHtml(p.displayName)}"
              maxlength="28"
              placeholder="Display name"
              class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs outline-none focus:border-[var(--accent)]"
            />
            <input
              type="text"
              data-pz-bio
              value="${escapeHtml(p.statusBio)}"
              maxlength="70"
              placeholder="Custom status bio"
              class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs outline-none focus:border-[var(--accent)]"
            />
          </div>
          <div class="flex flex-wrap gap-1.5">
            ${STATUS_PRESETS.map(
              (s) =>
                `<button type="button" data-pz-bio-preset="${escapeHtml(s)}" class="px-2.5 py-1 rounded-lg text-[11px] bg-[var(--bg)] border border-[var(--border)] hover:border-[var(--accent)]">${escapeHtml(s)}</button>`,
            ).join('')}
          </div>
        </section>

        <!-- Wallpapers -->
        <section class="flex flex-col gap-2.5">
          <div class="flex flex-wrap items-center justify-between gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Chat-Style Wallpapers</h3>
            <label class="btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] font-semibold cursor-pointer inline-flex items-center gap-1">
              ${icons.upload}<span>Upload Photo ${!unlocked ? '(Pro)' : ''}</span>
              <input type="file" accept="image/png,image/jpeg,image/webp" data-pz-upload class="sr-only" />
            </label>
          </div>
          <div class="grid grid-cols-2 sm:grid-cols-3 gap-2">
            ${WALLPAPERS.map((w) => {
              const active = p.wallpaper === w.id;
              return `
                <button
                  type="button"
                  data-pz-wp="${w.id}"
                  data-pz-pro="${w.isPro ? '1' : '0'}"
                  class="text-left rounded-xl overflow-hidden border transition-all ${
                    active ? 'border-[var(--accent)] ring-1 ring-[var(--accent)]' : 'border-[var(--border)] hover:border-[var(--border-strong)]'
                  }"
                >
                  <div class="h-12 w-full" style="background:${w.previewCss}"></div>
                  <div class="p-2 bg-[var(--bg)] flex items-center justify-between gap-1">
                    <div class="min-w-0">
                      <div class="text-[11px] font-semibold truncate">${escapeHtml(w.name)}</div>
                      <div class="text-[10px] text-[var(--text-muted)] truncate">${escapeHtml(w.subtitle)}</div>
                    </div>
                    ${lockPill(w.isPro)}
                  </div>
                </button>`;
            }).join('')}
          </div>
          <div class="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label class="flex flex-col gap-1 text-[11px] text-[var(--text-muted)]">
              <span class="flex justify-between"><span>Wallpaper Dimming</span><strong class="font-mono text-[var(--text)]">${p.wallpaperDim}%</strong></span>
              <input type="range" min="0" max="85" value="${p.wallpaperDim}" data-pz-dim class="accent-[var(--accent)]" />
            </label>
            <label class="flex flex-col gap-1 text-[11px] text-[var(--text-muted)]">
              <span class="flex justify-between"><span>Card Glass Blur</span><strong class="font-mono text-[var(--text)]">${p.surfaceBlur}px</strong></span>
              <input type="range" min="0" max="20" value="${p.surfaceBlur}" data-pz-blur class="accent-[var(--accent)]" />
            </label>
          </div>
        </section>

        <!-- App Icon Packs -->
        <section class="flex flex-col gap-2.5">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">App &amp; Tab Icon Packs</h3>
          <div class="grid grid-cols-3 sm:grid-cols-6 gap-2">
            ${APP_ICONS.map((ic) => {
              const active = p.iconId === ic.id;
              return `
                <button
                  type="button"
                  data-pz-icon="${ic.id}"
                  data-pz-pro="${ic.isPro ? '1' : '0'}"
                  class="p-2.5 rounded-xl border flex flex-col items-center gap-1.5 transition-colors ${
                    active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg)] hover:border-[var(--border-strong)]'
                  }"
                >
                  ${renderAppIconHtml(ic.id, 34)}
                  <span class="text-[10px] font-semibold text-center leading-tight">${escapeHtml(ic.name)}</span>
                  ${lockPill(ic.isPro)}
                </button>`;
            }).join('')}
          </div>
        </section>

        <!-- Keypad Shape, Accent & Density -->
        <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex flex-col gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Keypad Bubble Shape</h3>
            <div class="grid grid-cols-2 gap-2">
              ${KEY_SHAPES.map((ks) => {
                const active = p.keyShape === ks.id;
                return `
                  <button
                    type="button"
                    data-pz-shape="${ks.id}"
                    data-pz-pro="${ks.isPro ? '1' : '0'}"
                    class="px-3 py-2 border text-xs font-semibold flex items-center justify-between gap-1 ${
                      active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg)]'
                    }"
                    style="border-radius:${ks.radius === '999px' ? '999px' : ks.radius}"
                  >
                    <span>${escapeHtml(ks.name)}</span>
                    ${lockPill(ks.isPro)}
                  </button>`;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Accent Color</h3>
            <div class="flex flex-wrap items-center gap-2">
              ${ACCENT_SWATCHES.map((sw) => {
                const active = p.accentOverride === sw.value;
                return `
                  <button
                    type="button"
                    data-pz-accent="${sw.value}"
                    title="${escapeHtml(sw.label)}"
                    aria-label="${escapeHtml(sw.label)}"
                    class="w-7 h-7 rounded-full border-2 transition-transform hover:scale-110 ${
                      active ? 'border-white scale-110' : 'border-white/25'
                    }"
                    style="background:${sw.value || 'linear-gradient(135deg,#38bdf8,#1d4ed8)'}"
                  ></button>`;
              }).join('')}
              <label class="inline-flex items-center gap-1.5 text-[10px] font-mono text-[var(--text-muted)] ml-1 cursor-pointer">
                <input type="color" data-pz-color-pick value="${p.accentOverride || '#25d366'}" class="w-7 h-7 rounded border-0 bg-transparent cursor-pointer" />
                <span>Custom</span>
              </label>
            </div>
          </div>
        </section>

        <!-- Fonts & Density -->
        <section class="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div class="flex flex-col gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Typography</h3>
            <div class="grid grid-cols-2 gap-2">
              ${FONT_STYLES.map((f) => {
                const active = p.fontStyle === f.id;
                return `
                  <button
                    type="button"
                    data-pz-font="${f.id}"
                    data-pz-pro="${f.isPro ? '1' : '0'}"
                    class="px-3 py-2 rounded-xl border text-xs font-semibold flex items-center justify-between gap-1 ${
                      active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg)]'
                    }"
                    style="font-family:${f.family}"
                  >
                    <span>${escapeHtml(f.name)}</span>
                    ${lockPill(f.isPro)}
                  </button>`;
              }).join('')}
            </div>
          </div>

          <div class="flex flex-col gap-2">
            <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Keypad Size</h3>
            <div class="grid grid-cols-3 gap-2">
              ${KEY_DENSITIES.map(
                (d) => `
                  <button
                    type="button"
                    data-pz-density="${d.id}"
                    class="px-2 py-2.5 rounded-xl border text-xs font-semibold ${
                      p.keyDensity === d.id ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg)]'
                    }"
                  >${escapeHtml(d.name)}</button>`,
              ).join('')}
            </div>
          </div>
        </section>

        <!-- Sound Packs -->
        <section class="flex flex-col gap-2">
          <h3 class="text-xs font-semibold uppercase tracking-wider text-[var(--text-muted)]">Keypad Click Sound Packs</h3>
          <div class="grid grid-cols-2 sm:grid-cols-5 gap-2">
            ${SOUND_PACKS.map((sp) => {
              const active = p.soundPack === sp.id;
              return `
                <button
                  type="button"
                  data-pz-sound="${sp.id}"
                  data-pz-pro="${sp.isPro ? '1' : '0'}"
                  class="p-2.5 rounded-xl border text-left flex flex-col gap-0.5 ${
                    active ? 'border-[var(--accent)] bg-[var(--accent-soft)]' : 'border-[var(--border)] bg-[var(--bg)]'
                  }"
                >
                  <div class="flex items-center justify-between gap-1">
                    <span class="text-[11px] font-semibold truncate">${escapeHtml(sp.name)}</span>
                    ${lockPill(sp.isPro)}
                  </div>
                  <span class="text-[10px] text-[var(--text-muted)] truncate">${escapeHtml(sp.subtitle)}</span>
                </button>`;
            }).join('')}
          </div>
        </section>

        <div class="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[var(--border)]">
          <button type="button" data-pz-reset class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold">Reset Defaults</button>
          <button type="button" data-pz-done class="btn-accent px-5 py-2 rounded-xl text-xs font-semibold">Done</button>
        </div>
      </div>
    `;

    bindEvents();
  };

  const guardPro = (isProItem: boolean, label: string): boolean => {
    if (isProItem && !callbacks.isUnlocked()) {
      callbacks.onToast(`${label} is part of InfinityCalc Pro — unlock Pro or sign in as Founder!`);
      callbacks.onOpenUpgrade();
      return false;
    }
    return true;
  };

  const bindEvents = () => {
    host.querySelector('[data-pz-close]')?.addEventListener('click', close);
    host.querySelector('[data-pz-done]')?.addEventListener('click', close);
    host.querySelector('[data-pz-upgrade]')?.addEventListener('click', () => {
      close();
      callbacks.onOpenUpgrade();
    });
    host.querySelector('[data-pz-reset]')?.addEventListener('click', () => {
      callbacks.onReset();
      render();
    });

    const nameInp = host.querySelector<HTMLInputElement>('[data-pz-name]');
    nameInp?.addEventListener('change', () => {
      callbacks.onUpdate({ displayName: nameInp.value.trim() || 'Guest' });
      render();
    });
    const bioInp = host.querySelector<HTMLInputElement>('[data-pz-bio]');
    bioInp?.addEventListener('change', () => {
      callbacks.onUpdate({ statusBio: bioInp.value.trim() });
      render();
    });
    host.querySelectorAll<HTMLButtonElement>('[data-pz-bio-preset]').forEach((b) => {
      b.addEventListener('click', () => {
        sound.click();
        callbacks.onUpdate({ statusBio: b.dataset.pzBioPreset || '' });
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-wp]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!guardPro(b.dataset.pzPro === '1', 'This wallpaper')) return;
        sound.click();
        callbacks.onUpdate({ wallpaper: b.dataset.pzWp as WallpaperId });
        render();
      });
    });

    host.querySelector<HTMLInputElement>('[data-pz-upload]')?.addEventListener('change', (e) => {
      const input = e.target as HTMLInputElement;
      const file = input.files?.[0];
      if (!file) return;
      if (!guardPro(true, 'Custom wallpaper upload')) {
        input.value = '';
        return;
      }
      if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
        callbacks.onToast('Please upload a PNG, JPG, or WebP image.');
        return;
      }
      if (file.size > 2 * 1024 * 1024) {
        callbacks.onToast('Wallpaper image must be under 2 MB.');
        return;
      }
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        if (!isSafeImageDataUrl(result)) return;
        callbacks.onUpdate({ wallpaper: 'custom', customWallpaperDataUrl: result });
        callbacks.onToast('Custom wallpaper applied!');
        render();
      };
      reader.readAsDataURL(file);
    });

    host.querySelector<HTMLInputElement>('[data-pz-dim]')?.addEventListener('input', (e) => {
      callbacks.onUpdate({ wallpaperDim: Number((e.target as HTMLInputElement).value) });
    });
    host.querySelector<HTMLInputElement>('[data-pz-dim]')?.addEventListener('change', () => render());

    host.querySelector<HTMLInputElement>('[data-pz-blur]')?.addEventListener('input', (e) => {
      callbacks.onUpdate({ surfaceBlur: Number((e.target as HTMLInputElement).value) });
    });
    host.querySelector<HTMLInputElement>('[data-pz-blur]')?.addEventListener('change', () => render());

    host.querySelectorAll<HTMLButtonElement>('[data-pz-icon]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!guardPro(b.dataset.pzPro === '1', 'This icon pack')) return;
        sound.click();
        callbacks.onUpdate({ iconId: b.dataset.pzIcon as AppIconId });
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-shape]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!guardPro(b.dataset.pzPro === '1', 'This keypad style')) return;
        sound.click();
        callbacks.onUpdate({ keyShape: b.dataset.pzShape as KeyShapeId });
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-accent]').forEach((b) => {
      b.addEventListener('click', () => {
        sound.click();
        callbacks.onUpdate({ accentOverride: b.dataset.pzAccent || '' });
        render();
      });
    });

    host.querySelector<HTMLInputElement>('[data-pz-color-pick]')?.addEventListener('input', (e) => {
      const hex = (e.target as HTMLInputElement).value;
      if (!callbacks.isUnlocked()) {
        callbacks.onToast('Custom hex colors unlock with Pro or Founder!');
        return;
      }
      callbacks.onUpdate({ accentOverride: hex });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-font]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!guardPro(b.dataset.pzPro === '1', 'This font pairing')) return;
        sound.click();
        callbacks.onUpdate({ fontStyle: b.dataset.pzFont as FontStyleId });
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-density]').forEach((b) => {
      b.addEventListener('click', () => {
        sound.click();
        callbacks.onUpdate({ keyDensity: b.dataset.pzDensity as KeyDensityId });
        render();
      });
    });

    host.querySelectorAll<HTMLButtonElement>('[data-pz-sound]').forEach((b) => {
      b.addEventListener('click', () => {
        if (!guardPro(b.dataset.pzPro === '1', 'This sound pack')) return;
        const id = b.dataset.pzSound as SoundPackId;
        sound.setSoundPack(id);
        sound.click(id);
        callbacks.onUpdate({ soundPack: id });
        render();
      });
    });
  };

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

  document.body.appendChild(host);
  render();
  return close;
}
