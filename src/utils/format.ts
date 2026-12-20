export function formatElapsedClock(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const mins = Math.floor(totalSec / 60);
  const secs = totalSec % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export function formatDurationShort(ms: number): string {
  if (ms < 1000) return `${ms.toFixed(ms < 10 ? 1 : 0)} ms`;
  const sec = ms / 1000;
  if (sec < 60) return `${sec.toFixed(2)} s`;
  return formatElapsedClock(ms);
}

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export function formatDigitCount(n: number): string {
  return n.toLocaleString('en-US');
}

export function formatExponentInsight(exponent: number): string {
  if (!Number.isFinite(exponent) || exponent < 0) return 'Smaller than 1';
  if (exponent < 9) return 'Within everyday human counting scale';
  if (exponent < 19) return 'Comparable to global population & grains on a beach';
  if (exponent < 24) return 'Exceeds grains of sand on Earth (~7.5 × 10¹⁸)';
  if (exponent < 50) return 'Exceeds stars in the observable universe (~2 × 10²³)';
  if (exponent < 80) return 'Exceeds every atom inside planet Earth (~1.3 × 10⁵⁰)';
  if (exponent < 100) return 'Exceeds all atoms in the observable universe (~10⁸⁰)';
  if (exponent < 186) return 'Exceeds a Googol (10¹⁰⁰) and legal chess games';
  if (exponent < 617) return 'Exceeds all Planck volumes in the observable universe (~4 × 10¹⁸⁵)';
  const ratios = exponent - 80;
  return `${ratios.toLocaleString('en-US')} orders of magnitude larger than atoms in the observable universe`;
}

export function groupDigitsPreview(text: string): string {
  // Keep readable wrapping for huge continuous strings via CSS break-all; return crisp string as-is
  return text;
}

export function escapeHtml(str: string): string {
  return str
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}
