import { APP_NAME, STUDIO_NAME } from '../constants';
import type { CalcResult } from '../types';
import { formatDigitCount, formatDurationShort, formatExponentInsight } from './format';

/** Generate a crisp 1200x630 branded PNG stats card on an offscreen canvas. */
export async function generateShareCardBlob(result: CalcResult): Promise<Blob | null> {
  const W = 1200;
  const H = 630;
  const canvas = document.createElement('canvas');
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  // Read active theme accent/background gracefully
  const styles = getComputedStyle(document.documentElement);
  const bg = styles.getPropertyValue('--bg').trim() || '#0c0e12';
  const surface = styles.getPropertyValue('--surface').trim() || '#151a22';
  const accent = styles.getPropertyValue('--accent').trim() || '#38bdf8';
  const textMain = styles.getPropertyValue('--text').trim() || '#f3f4f6';
  const textMuted = styles.getPropertyValue('--text-muted').trim() || '#94a3b8';

  // Background
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // Outer card surface
  ctx.fillStyle = surface;
  ctx.beginPath();
  ctx.roundRect(44, 44, W - 88, H - 88, 28);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Brand top row
  ctx.fillStyle = textMain;
  ctx.font = 'bold 30px "Bricolage Grotesque", system-ui, sans-serif';
  ctx.fillText(APP_NAME, 88, 114);

  ctx.fillStyle = textMuted;
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const brandRight = `Powered by ${STUDIO_NAME}`;
  ctx.fillText(brandRight, W - 88 - ctx.measureText(brandRight).width, 112);

  // Divider
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  ctx.fillRect(88, 140, W - 176, 1.5);

  // Expression label & value
  ctx.fillStyle = textMuted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('EXPRESSION', 88, 190);

  ctx.fillStyle = textMain;
  ctx.font = '600 40px "JetBrains Mono", monospace';
  const exprDisplay = result.expression.length > 34 ? `${result.expression.slice(0, 32)}…` : result.expression;
  ctx.fillText(exprDisplay, 88, 240);

  // Big total digits metric
  ctx.fillStyle = textMuted;
  ctx.font = '600 18px "JetBrains Mono", monospace';
  ctx.fillText('EXACT TOTAL DIGITS', 88, 305);

  ctx.fillStyle = accent;
  ctx.font = 'bold 78px "JetBrains Mono", monospace';
  ctx.fillText(formatDigitCount(result.totalDigits), 88, 386);

  // Timing & Method
  ctx.fillStyle = textMuted;
  ctx.font = '500 22px "JetBrains Mono", monospace';
  ctx.fillText(
    `${result.isExact ? 'Exact' : 'Scientific'}  ·  ${formatDurationShort(result.elapsedMs)}  ·  ${result.method}`,
    88,
    430,
  );

  // Preview digit sample strip
  ctx.fillStyle = bg;
  ctx.beginPath();
  ctx.roundRect(88, 460, W - 176, 62, 12);
  ctx.fill();
  ctx.fillStyle = textMain;
  ctx.font = '500 20px "JetBrains Mono", monospace';
  const sample = result.isTruncated
    ? `${result.previewStart.slice(0, 34)}  …  ${result.previewEnd.slice(-24)}`
    : result.previewStart.slice(0, 62);
  ctx.fillText(sample, 108, 498);

  // Cosmic insight footer
  ctx.fillStyle = textMuted;
  ctx.font = '500 20px "Plus Jakarta Sans", system-ui, sans-serif';
  const insight = formatExponentInsight(result.exponentEstimate);
  ctx.fillText(insight.length > 84 ? `${insight.slice(0, 82)}…` : insight, 88, 560);

  return new Promise((resolve) => {
    canvas.toBlob((blob) => resolve(blob), 'image/png', 1);
  });
}

export async function shareOrDownloadStatsCard(result: CalcResult): Promise<'shared' | 'downloaded' | 'failed'> {
  const blob = await generateShareCardBlob(result);
  if (!blob) return 'failed';
  const safeName = result.expression.replace(/[^a-zA-Z0-9]+/g, '_').slice(0, 28) || 'calc';
  const filename = `infinitycalc_${safeName}.png`;
  const file = new File([blob], filename, { type: 'image/png' });

  if (navigator.canShare && navigator.canShare({ files: [file] }) && typeof navigator.share === 'function') {
    try {
      await navigator.share({
        title: `${APP_NAME}: ${result.expression}`,
        text: `${result.expression} has ${formatDigitCount(result.totalDigits)} digits — computed locally with ${APP_NAME} by ${STUDIO_NAME}.`,
        files: [file],
      });
      return 'shared';
    } catch {
      // User dismissed share sheet — fall through cleanly to download? No, treat abort as cancelled.
      return 'downloaded';
    }
  }

  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}
