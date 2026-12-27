import { IS_WEB_BUILD } from '../ads/platformBuild';
import { getConsentChoice, setConsentChoice } from '../ads/adsense';

export function renderConsentBanner(
  container: HTMLElement | null,
  onChange: (choice: 'accepted' | 'essential') => void,
): void {
  if (!container) return;
  if (!IS_WEB_BUILD || getConsentChoice() !== 'unset') {
    container.innerHTML = '';
    return;
  }

  container.innerHTML = `
    <div
      role="region"
      aria-label="Privacy and ad consent preferences"
      class="fixed bottom-[76px] md:bottom-4 left-3 right-3 md:left-auto md:right-4 md:max-w-md z-40 surface-card p-3.5 shadow-2xl border-[var(--accent)]/35 flex flex-col gap-2.5"
    >
      <div class="flex flex-col gap-1">
        <div class="text-xs font-semibold">Privacy &amp; Web Ad Preferences</div>
        <p class="text-[11px] text-[var(--text-muted)] leading-relaxed">
          InfinityCalc Pro never logs your math expressions. On the Web edition, optional Google AdSense ads and anonymous aggregate usage counts only activate if you choose Accept.
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="underline text-[var(--accent)]">Privacy Policy</a>
        </p>
      </div>
      <div class="flex flex-wrap items-center gap-2 justify-end">
        <button type="button" data-consent-essential class="btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-semibold min-h-[34px]">
          Essential Only
        </button>
        <button type="button" data-consent-accept class="btn-accent px-3 py-1.5 rounded-lg text-[11px] font-semibold min-h-[34px]">
          Accept &amp; Enable
        </button>
      </div>
    </div>
  `;

  container.querySelector('[data-consent-essential]')?.addEventListener('click', () => {
    setConsentChoice('essential');
    container.innerHTML = '';
    onChange('essential');
  });
  container.querySelector('[data-consent-accept]')?.addEventListener('click', () => {
    setConsentChoice('accepted');
    container.innerHTML = '';
    onChange('accepted');
  });
}
