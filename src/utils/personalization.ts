import type {
  AppIconId,
  FontStyleId,
  KeyDensityId,
  KeyShapeId,
  PersonalizationSettings,
  SoundPackId,
  WallpaperId,
} from '../types';

export interface WallpaperOption {
  id: WallpaperId;
  name: string;
  subtitle: string;
  isPro: boolean;
  previewCss: string;
}

export interface IconOption {
  id: AppIconId;
  name: string;
  isPro: boolean;
  bg: string;
  fg: string;
  svgInner: string;
}

export interface KeyShapeOption {
  id: KeyShapeId;
  name: string;
  radius: string;
  isPro: boolean;
}

export interface FontStyleOption {
  id: FontStyleId;
  name: string;
  family: string;
  isPro: boolean;
}

export interface SoundPackOption {
  id: SoundPackId;
  name: string;
  subtitle: string;
  isPro: boolean;
}

export const ACCENT_SWATCHES = [
  { label: 'Theme Default', value: '' },
  { label: 'WhatsApp Emerald', value: '#25D366' },
  { label: 'Electric Cyan', value: '#38BDF8' },
  { label: 'Sovereign Gold', value: '#D4AF37' },
  { label: 'Royal Indigo', value: '#818CF8' },
  { label: 'Sunset Coral', value: '#FB7185' },
  { label: 'Amber Spark', value: '#F59E0B' },
  { label: 'Teal Precision', value: '#2DD4BF' },
];

// WhatsApp-inspired mathematical doodles inline SVG pattern
const MATH_DOODLES_SVG = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="220" height="220" viewBox="0 0 220 220" fill="none" stroke="rgba(148,163,184,0.34)" stroke-width="1.5">
  <text x="14" y="34" font-family="serif" font-size="24" fill="rgba(148,163,184,0.28)" stroke="none">π</text>
  <text x="86" y="28" font-family="serif" font-size="20" fill="rgba(148,163,184,0.26)" stroke="none">∑</text>
  <text x="158" y="40" font-family="serif" font-size="24" fill="rgba(148,163,184,0.28)" stroke="none">∞</text>
  <text x="42" y="92" font-family="monospace" font-size="14" fill="rgba(56,189,248,0.28)" stroke="none">e^(iπ)+1=0</text>
  <text x="152" y="106" font-family="serif" font-size="26" fill="rgba(148,163,184,0.28)" stroke="none">∫</text>
  <text x="14" y="148" font-family="serif" font-size="22" fill="rgba(148,163,184,0.28)" stroke="none">√x</text>
  <text x="90" y="162" font-family="serif" font-size="20" fill="rgba(148,163,184,0.26)" stroke="none">φ</text>
  <text x="172" y="168" font-family="monospace" font-size="16" fill="rgba(37,211,102,0.28)" stroke="none">n!</text>
  <text x="32" y="206" font-family="monospace" font-size="13" fill="rgba(148,163,184,0.26)" stroke="none">2^1000</text>
  <text x="128" y="208" font-family="serif" font-size="22" fill="rgba(148,163,184,0.28)" stroke="none">Δθ</text>
  <circle cx="72" cy="50" r="10" />
  <polygon points="196,68 210,92 182,92" />
  <path d="M114 118 L134 100 L144 124" />
  <circle cx="192" cy="196" r="12" stroke-dasharray="3 3" />
</svg>`);

const EMERALD_LATTICE_SVG = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64" fill="none" stroke="rgba(37,211,102,0.34)" stroke-width="1.2">
  <path d="M32 0 L64 32 L32 64 L0 32 Z"/>
  <circle cx="32" cy="32" r="13"/>
  <path d="M0 0 L64 64 M64 0 L0 64" stroke-opacity="0.5"/>
</svg>`);

const BLUEPRINT_SVG = encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  <path d="M64 0H0V64" fill="none" stroke="rgba(56,189,248,0.36)" stroke-width="1.1"/>
  <path d="M16 0V64M32 0V64M48 0V64M0 16H64M0 32H64M0 48H64" fill="none" stroke="rgba(56,189,248,0.16)" stroke-width="0.7"/>
</svg>`);

export const WALLPAPERS: WallpaperOption[] = [
  {
    id: 'solid',
    name: 'Solid Canvas',
    subtitle: 'Clean studio background',
    isPro: false,
    previewCss: 'var(--bg)',
  },
  {
    id: 'dots',
    name: 'Dot Grid',
    subtitle: 'Minimal tactile matrix',
    isPro: false,
    previewCss: 'radial-gradient(rgba(148,163,184,0.22) 1px, transparent 1px) 0 0 / 22px 22px, var(--bg)',
  },
  {
    id: 'graph',
    name: 'Graph Paper',
    subtitle: 'Precision notebook grid',
    isPro: false,
    previewCss:
      'linear-gradient(rgba(148,163,184,0.08) 1px, transparent 1px) 0 0 / 28px 28px, linear-gradient(90deg, rgba(148,163,184,0.08) 1px, transparent 1px) 0 0 / 28px 28px, var(--bg)',
  },
  {
    id: 'math-doodles',
    name: 'Math Doodles',
    subtitle: 'WhatsApp-style π ∑ ∫ ∞ wall',
    isPro: true,
    previewCss: `url('data:image/svg+xml,${MATH_DOODLES_SVG}') 0 0 / 160px 160px, var(--bg)`,
  },
  {
    id: 'emerald-lattice',
    name: 'Emerald Lattice',
    subtitle: 'Geometric woven tile pattern',
    isPro: true,
    previewCss: `url('data:image/svg+xml,${EMERALD_LATTICE_SVG}') 0 0 / 48px 48px, radial-gradient(circle at 80% 10%, rgba(16,185,129,0.22), transparent 55%), var(--bg)`,
  },
  {
    id: 'aurora',
    name: 'Midnight Aurora',
    subtitle: 'Layered cosmic glow gradients',
    isPro: true,
    previewCss:
      'radial-gradient(ellipse at 12% 14%, rgba(56,189,248,0.24), transparent 48%), radial-gradient(ellipse at 88% 18%, rgba(139,92,246,0.22), transparent 45%), radial-gradient(ellipse at 50% 92%, rgba(16,185,129,0.18), transparent 48%), var(--bg)',
  },
  {
    id: 'starfield',
    name: 'Deep Starfield',
    subtitle: 'Subtle astronomical constellation',
    isPro: true,
    previewCss:
      'radial-gradient(1.5px 1.5px at 24px 36px, rgba(255,255,255,0.45), transparent), radial-gradient(1px 1px at 90px 14px, rgba(255,255,255,0.35), transparent), radial-gradient(1.2px 1.2px at 140px 110px, rgba(56,189,248,0.45), transparent), radial-gradient(1px 1px at 60px 150px, rgba(255,255,255,0.32), transparent), var(--bg)',
  },
  {
    id: 'blueprint',
    name: 'Blueprint Draft',
    subtitle: 'Architect drafting grid',
    isPro: true,
    previewCss: `url('data:image/svg+xml,${BLUEPRINT_SVG}') 0 0 / 48px 48px, linear-gradient(180deg, rgba(14,42,71,0.55), rgba(8,22,40,0.75)), var(--bg)`,
  },
  {
    id: 'warm-paper',
    name: 'Warm Stationery',
    subtitle: 'Soft golden linen sheen',
    isPro: true,
    previewCss:
      'radial-gradient(circle at 18% 20%, rgba(212,175,55,0.14), transparent 52%), radial-gradient(circle at 82% 80%, rgba(245,158,11,0.11), transparent 52%), var(--bg)',
  },
];

export const APP_ICONS: IconOption[] = [
  {
    id: 'classic',
    name: 'Classic ∞',
    isPro: false,
    bg: '#151a22',
    fg: '#38bdf8',
    svgInner: `<path d="M9.5 16c-1.9 0-3.5-1.6-3.5-3.5S7.6 9 9.5 9c2.2 0 3.7 3.5 5 3.5s2.8 3.5 5 3.5" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/><path d="M18.5 9c1.9 0 3.5 1.6 3.5 3.5S20.4 16 18.5 16c-2.2 0-3.7-3.5-5-3.5S10.7 9 8.5 9" stroke="currentColor" stroke-width="2.4" fill="none" stroke-linecap="round"/>`,
  },
  {
    id: 'gold-emblem',
    name: 'Sovereign Gold',
    isPro: true,
    bg: 'linear-gradient(135deg,#1f190c,#3b2d12)',
    fg: '#facc15',
    svgInner: `<path d="M5 17L7 9l5 4 5-4 2 8z" fill="currentColor"/><rect x="6" y="18" width="12" height="2" rx="1" fill="currentColor"/>`,
  },
  {
    id: 'neon-prism',
    name: 'Neon Prism',
    isPro: true,
    bg: 'linear-gradient(135deg,#0f172a,#312e81)',
    fg: '#38bdf8',
    svgInner: `<polygon points="12,4 21,19 3,19" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round"/><circle cx="12" cy="14" r="2.2" fill="#e879f9"/>`,
  },
  {
    id: 'retro-lcd',
    name: 'Retro LCD',
    isPro: true,
    bg: '#c7ceb2',
    fg: '#182015',
    svgInner: `<rect x="5" y="5" width="14" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="2"/><path d="M8 9h8M8 14h3M13 14h3M8 17h8" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>`,
  },
  {
    id: 'emerald-crest',
    name: 'Emerald Crest',
    isPro: true,
    bg: 'linear-gradient(135deg,#064e3b,#059669)',
    fg: '#ecfdf5',
    svgInner: `<path d="M12 4l7 3v5c0 4.5-3 7.5-7 9-4-1.5-7-4.5-7-9V7l7-3z" fill="none" stroke="currentColor" stroke-width="2"/><text x="12" y="15.5" font-size="9" font-weight="700" text-anchor="middle" fill="currentColor" font-family="serif">π</text>`,
  },
  {
    id: 'apex-cube',
    name: 'ApexNova Cube',
    isPro: true,
    bg: 'linear-gradient(135deg,#0ea5e9,#2563eb)',
    fg: '#ffffff',
    svgInner: `<path d="M12 3l8 4.5v9L12 21l-8-4.5v-9L12 3z" fill="none" stroke="currentColor" stroke-width="2"/><path d="M12 12l8-4.5M12 12v9M12 12L4 7.5" stroke="currentColor" stroke-width="1.8"/>`,
  },
];

export const KEY_SHAPES: KeyShapeOption[] = [
  { id: 'rounded', name: 'Rounded', radius: '11px', isPro: false },
  { id: 'pill', name: 'Pill Bubble', radius: '999px', isPro: true },
  { id: 'sharp', name: 'Terminal', radius: '3px', isPro: true },
  { id: 'glass', name: 'Soft Glass', radius: '18px', isPro: true },
];

export const FONT_STYLES: FontStyleOption[] = [
  { id: 'modern', name: 'Modern Sans', family: "'Plus Jakarta Sans', -apple-system, sans-serif", isPro: false },
  { id: 'editorial', name: 'Editorial Serif', family: "Georgia, 'Times New Roman', serif", isPro: true },
  { id: 'terminal', name: 'Terminal Mono', family: "'JetBrains Mono', ui-monospace, monospace", isPro: true },
  { id: 'soft', name: 'Rounded UI', family: "'Bricolage Grotesque', 'Plus Jakarta Sans', sans-serif", isPro: true },
];

export const KEY_DENSITIES: Array<{ id: KeyDensityId; name: string; minH: string }> = [
  { id: 'compact', name: 'Compact', minH: '40px' },
  { id: 'comfortable', name: 'Comfortable', minH: '46px' },
  { id: 'xl', name: 'XL Touch', minH: '54px' },
];

export const SOUND_PACKS: SoundPackOption[] = [
  { id: 'soft', name: 'Soft Click', subtitle: 'Subtle studio tap', isPro: false },
  { id: 'silent', name: 'Silent', subtitle: 'Zero key audio', isPro: false },
  { id: 'mechanical', name: 'Mechanical Thock', subtitle: 'Tactile keyboard switch', isPro: true },
  { id: 'casio', name: 'Casio Beep', subtitle: 'Classic 1990s LCD chime', isPro: true },
  { id: 'bubble', name: 'Bubble Pop', subtitle: 'WhatsApp-style soft pop', isPro: true },
];

export const STATUS_PRESETS = [
  'Zero-timeout big-number explorer',
  'Crunching digits of Pi',
  'Building with ApexNova AI',
  'Hunting 50-digit primes',
  'Offline Mode · Pure Local Math',
];

export function renderAppIconHtml(iconId: AppIconId, size = 28): string {
  const opt = APP_ICONS.find((i) => i.id === iconId) ?? APP_ICONS[0];
  return `<span class="inline-flex items-center justify-center rounded-lg shrink-0 border border-white/15" style="width:${size}px;height:${size}px;background:${opt.bg};color:${opt.fg}" aria-hidden="true">
    <svg width="${Math.round(size * 0.72)}" height="${Math.round(size * 0.72)}" viewBox="0 0 24 24">${opt.svgInner}</svg>
  </span>`;
}

function readableTextForHex(hex: string): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return '#04121c';
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum > 0.58 ? '#090d14' : '#ffffff';
}

function hexToRgba(hex: string, alpha: number): string {
  const clean = hex.replace('#', '');
  if (clean.length !== 6) return `rgba(56,189,248,${alpha})`;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return `rgba(${r},${g},${b},${alpha})`;
}

export function isSafeImageDataUrl(url: string): boolean {
  return /^data:image\/(png|jpeg|jpg|webp|gif);base64,[A-Za-z0-9+/=]+$/.test(url.trim());
}

/** Applies live wallpaper, accent override, key shape, blur, font, density, and tab favicon. */
export function applyPersonalization(p: PersonalizationSettings): void {
  const root = document.documentElement;

  // Key shape
  const shape = KEY_SHAPES.find((k) => k.id === p.keyShape) ?? KEY_SHAPES[0];
  root.style.setProperty('--key-radius', shape.radius);
  root.dataset.keyShape = shape.id;

  // Density
  const density = KEY_DENSITIES.find((d) => d.id === p.keyDensity) ?? KEY_DENSITIES[1];
  root.style.setProperty('--key-min-h', density.minH);

  // Font pairing
  const font = FONT_STYLES.find((f) => f.id === p.fontStyle) ?? FONT_STYLES[0];
  root.style.setProperty('--font-app', font.family);

  // Surface blur
  root.style.setProperty('--surface-blur', `${Math.max(0, Math.min(20, p.surfaceBlur))}px`);

  // Accent color override
  if (/^#[0-9a-fA-F]{6}$/.test(p.accentOverride)) {
    root.style.setProperty('--accent', p.accentOverride);
    root.style.setProperty('--accent-fg', readableTextForHex(p.accentOverride));
    root.style.setProperty('--accent-soft', hexToRgba(p.accentOverride, 0.14));
  } else {
    root.style.removeProperty('--accent');
    root.style.removeProperty('--accent-fg');
    root.style.removeProperty('--accent-soft');
  }

  // Wallpaper layer
  let layer = document.getElementById('wallpaper-layer');
  if (!layer) {
    layer = document.createElement('div');
    layer.id = 'wallpaper-layer';
    layer.setAttribute('aria-hidden', 'true');
    layer.style.cssText = 'position:fixed;inset:0;z-index:-1;pointer-events:none;background-position:center;transition:opacity 200ms ease;';
    document.body.prepend(layer);
  }
  const dim = Math.max(0, Math.min(85, p.wallpaperDim)) / 100;
  if (p.wallpaper === 'custom' && p.customWallpaperDataUrl && isSafeImageDataUrl(p.customWallpaperDataUrl)) {
    layer.style.background = `linear-gradient(rgba(10,12,16,${dim}), rgba(10,12,16,${dim})), url("${p.customWallpaperDataUrl}") center / cover no-repeat`;
    layer.style.backgroundSize = 'cover';
  } else {
    const wp = WALLPAPERS.find((w) => w.id === p.wallpaper) ?? WALLPAPERS[0];
    if (wp.id === 'solid') {
      layer.style.background = 'var(--bg)';
    } else if (wp.id === 'math-doodles') {
      layer.style.background = `linear-gradient(rgba(10,12,16,${dim * 0.45}), rgba(10,12,16,${dim * 0.45})), ${wp.previewCss}`;
    } else if (wp.id === 'starfield') {
      layer.style.background = wp.previewCss;
      layer.style.backgroundSize = '180px 180px';
    } else {
      layer.style.background = wp.previewCss;
    }
  }

  // Dynamic tab favicon matching selected app icon
  const iconOpt = APP_ICONS.find((i) => i.id === p.iconId) ?? APP_ICONS[0];
  const favBg = iconOpt.bg.startsWith('#') ? iconOpt.bg : '#0f172a';
  const favSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><rect width="24" height="24" rx="6" fill="${favBg}"/><g color="${iconOpt.fg}">${iconOpt.svgInner}</g></svg>`;
  const link = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
  if (link) {
    link.href = `data:image/svg+xml,${encodeURIComponent(favSvg)}`;
  }
}
