import { APP_TARGET, IS_WEB_BUILD } from '../ads/platformBuild';
import { getConsentChoice } from '../ads/adsense';

export type AnalyticsEventType =
  | 'page_view'
  | 'mode_use'
  | 'mathlab_tool'
  | 'reward_view'
  | 'reward_opt_in'
  | 'reward_decline'
  | 'consent_choice';

const SESSION_KEY = 'infinitycalc.anon_session.v1';

function getOrCreateSessionHash(): string {
  try {
    let id = window.sessionStorage.getItem(SESSION_KEY);
    if (!id) {
      const arr = new Uint8Array(12);
      crypto.getRandomValues(arr);
      id = Array.from(arr, (b) => b.toString(16).padStart(2, '0')).join('');
      window.sessionStorage.setItem(SESSION_KEY, id);
    }
    return id;
  } catch {
    return 'ephemeral';
  }
}

function getTrafficSource(): 'direct' | 'search' | 'social' | 'itch' | 'apexnova' | 'referral' {
  if (typeof document === 'undefined' || !document.referrer) return 'direct';
  const ref = document.referrer.toLowerCase();
  if (ref.includes(window.location.hostname.toLowerCase())) return 'direct';
  if (ref.includes('apexnova') || ref.includes('singapore-ai')) return 'apexnova';
  if (ref.includes('itch.io') || ref.includes('itch.zone')) return 'itch';
  if (/google\.|bing\.|duckduckgo\.|yahoo\./.test(ref)) return 'search';
  if (/youtube\.|reddit\.|twitter\.|x\.com|discord\.|instagram\.|tiktok\./.test(ref)) return 'social';
  return 'referral';
}

/**
 * Privacy-respecting aggregate analytics reporter.
 * Strictly NEVER transmits user math expressions, inputs, history, emails, or IP/PII.
 * On Web builds, skips non-essential events unless the user consented.
 */
export function trackAnalyticsEvent(
  event: AnalyticsEventType,
  meta?: { label?: string },
): void {
  if (typeof window === 'undefined') return;
  if (IS_WEB_BUILD && event !== 'consent_choice' && getConsentChoice() === 'essential') {
    return;
  }
  const safeLabel = (meta?.label || '').replace(/[^a-z0-9_\-]/gi, '').slice(0, 32);
  const body = JSON.stringify({
    event,
    label: safeLabel,
    platform: APP_TARGET,
    source: getTrafficSource(),
    sessionId: getOrCreateSessionHash(),
  });
  try {
    void fetch('/api/analytics/event', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body,
      keepalive: true,
    }).catch(() => {
      // Non-critical telemetry — silently ignore network failures
    });
  } catch {
    // Ignore
  }
}
