import type { User } from 'firebase/auth';
import { escapeHtml } from '../utils/format';
import { icons } from './icons';

export interface AccountModalOptions {
  getUser: () => User | null;
  getLastSyncText: () => string;
  onGoogleSignIn: () => Promise<void>;
  onSyncNow: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onDeleteCloudData: () => Promise<void>;
  onClose: () => void;
}

const GOOGLE_G_SVG = `<svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>`;

export function openAccountModal(opts: AccountModalOptions): () => void {
  const host = document.createElement('div');
  host.className = 'fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 overflow-y-auto';
  host.setAttribute('role', 'dialog');
  host.setAttribute('aria-modal', 'true');
  host.setAttribute('aria-label', 'Account and Guest Mode');

  let busy = false;
  let statusMsg = '';
  let statusTone: 'ok' | 'err' = 'ok';
  let confirmDelete = false;

  const render = () => {
    const user = opts.getUser();
    const safePhoto =
      user?.photoURL && user.photoURL.startsWith('https://') ? user.photoURL : '';
    const initials = (user?.displayName || user?.email || 'G').trim().charAt(0).toUpperCase();

    host.innerHTML = `
      <div class="surface-card w-full max-w-md p-5 sm:p-6 flex flex-col gap-4 my-auto">
        <div class="flex items-start justify-between gap-3">
          <div>
            <h2 class="font-display text-xl font-bold tracking-tight">${user ? 'Account & Cloud Sync' : 'Sign In or Stay Guest'}</h2>
            <p class="text-xs text-[var(--text-muted)] mt-0.5">
              ${user ? 'Signed in with Google via Firebase Authentication.' : 'Choose Google Sign-In for cloud sync, or use instant Guest Mode with zero sign-up.'}
            </p>
          </div>
          <button type="button" data-acc-close aria-label="Close account modal" class="p-2 rounded-lg hover:bg-[var(--surface-hover)]">${icons.close}</button>
        </div>

        ${
          user
            ? `
          <div class="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] flex items-center gap-3">
            ${
              safePhoto
                ? `<img src="${escapeHtml(safePhoto)}" alt="" referrerpolicy="no-referrer" class="w-11 h-11 rounded-full object-cover border border-[var(--border)] shrink-0" />`
                : `<div class="w-11 h-11 rounded-full bg-[var(--accent)] text-[var(--accent-fg)] font-bold text-base flex items-center justify-center shrink-0">${escapeHtml(initials)}</div>`
            }
            <div class="min-w-0 flex-1">
              <div class="text-sm font-semibold truncate">${escapeHtml(user.displayName || 'Google User')}</div>
              <div class="text-[11px] font-mono text-[var(--text-muted)] truncate">${escapeHtml(user.email || '')}</div>
              <div class="text-[10px] font-mono mt-0.5 ${user.emailVerified ? 'text-emerald-300' : 'text-amber-300'}">
                ${user.emailVerified ? 'Verified · Cloud Sync Enabled' : 'Email unverified · Sync paused'}
              </div>
            </div>
          </div>

          <div class="text-xs text-[var(--text-muted)] flex items-center justify-between px-1">
            <span>Last sync</span>
            <span class="font-mono text-[var(--text)]">${escapeHtml(opts.getLastSyncText())}</span>
          </div>

          <div class="flex flex-col gap-2">
            <button type="button" data-acc-sync class="btn-accent w-full py-2.5 rounded-xl text-xs font-semibold min-h-[42px]" ${busy ? 'disabled' : ''}>
              ${busy ? 'Working...' : 'Sync History & Preferences Now'}
            </button>
            <button type="button" data-acc-signout class="btn-secondary w-full py-2.5 rounded-xl text-xs font-semibold min-h-[42px]" ${busy ? 'disabled' : ''}>
              Sign Out (Switch to Guest Mode)
            </button>
            ${
              confirmDelete
                ? `<div class="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 flex flex-col gap-2">
                    <p class="text-[11px] text-rose-200">Delete your synced profile, preferences, and cloud history from Firestore? Local device data stays intact.</p>
                    <div class="flex gap-2">
                      <button type="button" data-acc-delete-confirm class="flex-1 py-2 rounded-lg bg-rose-500 text-white text-xs font-semibold" ${busy ? 'disabled' : ''}>Yes, Delete</button>
                      <button type="button" data-acc-delete-cancel class="flex-1 btn-secondary py-2 rounded-lg text-xs font-semibold">Cancel</button>
                    </div>
                  </div>`
                : `<button type="button" data-acc-delete class="text-[11px] text-rose-300 hover:underline py-1" ${busy ? 'disabled' : ''}>Delete my cloud data</button>`
            }
          </div>
        `
            : `
          <div class="flex flex-col gap-2.5">
            <button
              type="button"
              data-acc-google
              class="w-full py-3 px-4 rounded-xl bg-white text-slate-900 font-semibold text-sm flex items-center justify-center gap-2.5 hover:bg-slate-100 transition-colors min-h-[46px]"
              ${busy ? 'disabled' : ''}
            >
              ${GOOGLE_G_SVG}<span>${busy ? 'Opening Google Sign-In...' : 'Continue with Google'}</span>
            </button>
            <button
              type="button"
              data-acc-guest
              class="btn-secondary w-full py-3 px-4 rounded-xl text-sm font-semibold min-h-[46px]"
              ${busy ? 'disabled' : ''}
            >
              Continue as Guest (Instant &amp; Local)
            </button>
          </div>

          <ul class="text-[11px] text-[var(--text-muted)] space-y-1.5 pt-2 border-t border-[var(--border)]">
            <li><strong class="text-[var(--text)]">Guest Mode:</strong> Full access to the zero-timeout calculator, offline parser, Fun Zone, and mini-games — stored locally in your browser.</li>
            <li><strong class="text-[var(--text)]">Google Sign-In:</strong> Syncs your theme, personalization style, and recent calculation history securely to Firebase Firestore.</li>
            <li><strong class="text-[var(--text)]">Always private:</strong> BYOK API keys and custom wallpaper photos never leave your device for cloud storage.</li>
          </ul>
        `
        }

        ${
          statusMsg
            ? `<div class="p-2.5 rounded-xl text-xs break-words ${
                statusTone === 'ok'
                  ? 'bg-emerald-500/15 text-emerald-200 border border-emerald-500/25'
                  : 'bg-rose-500/15 text-rose-200 border border-rose-500/25'
              }" role="status">${escapeHtml(statusMsg)}</div>`
            : ''
        }

        <div class="flex items-center justify-between text-[11px] text-[var(--text-muted)] pt-2 border-t border-[var(--border)]">
          <span>Powered by Firebase Auth &amp; Firestore</span>
          <a href="/privacy.html" target="_blank" rel="noopener noreferrer" class="underline hover:text-[var(--accent)]">Privacy Policy</a>
        </div>
      </div>
    `;

    host.querySelector('[data-acc-close]')?.addEventListener('click', close);
    host.querySelector('[data-acc-guest]')?.addEventListener('click', close);

    host.querySelector('[data-acc-google]')?.addEventListener('click', async () => {
      busy = true;
      statusMsg = '';
      render();
      try {
        await opts.onGoogleSignIn();
        statusTone = 'ok';
        statusMsg = 'Signed in and synced with Firebase!';
      } catch (err) {
        statusTone = 'err';
        const m = err instanceof Error ? err.message : 'Sign-in failed.';
        statusMsg = /popup-closed-by-user/i.test(m)
          ? 'Sign-in popup was closed. You can stay in Guest Mode anytime.'
          : /popup-blocked/i.test(m)
            ? 'Popup blocked by browser. Allow popups for this site and try again.'
            : m.slice(0, 180);
      } finally {
        busy = false;
        render();
      }
    });

    host.querySelector('[data-acc-sync]')?.addEventListener('click', async () => {
      busy = true;
      statusMsg = '';
      render();
      try {
        await opts.onSyncNow();
        statusTone = 'ok';
        statusMsg = 'Synced preferences & recent history to Firestore.';
      } catch (err) {
        statusTone = 'err';
        statusMsg = err instanceof Error ? err.message.slice(0, 180) : 'Cloud sync failed.';
      } finally {
        busy = false;
        render();
      }
    });

    host.querySelector('[data-acc-signout]')?.addEventListener('click', async () => {
      busy = true;
      render();
      try {
        await opts.onSignOut();
        statusTone = 'ok';
        statusMsg = 'Signed out. Now running in local Guest Mode.';
      } catch (err) {
        statusTone = 'err';
        statusMsg = err instanceof Error ? err.message.slice(0, 160) : 'Could not sign out.';
      } finally {
        busy = false;
        confirmDelete = false;
        render();
      }
    });

    host.querySelector('[data-acc-delete]')?.addEventListener('click', () => {
      confirmDelete = true;
      render();
    });
    host.querySelector('[data-acc-delete-cancel]')?.addEventListener('click', () => {
      confirmDelete = false;
      render();
    });
    host.querySelector('[data-acc-delete-confirm]')?.addEventListener('click', async () => {
      busy = true;
      render();
      try {
        await opts.onDeleteCloudData();
        confirmDelete = false;
        statusTone = 'ok';
        statusMsg = 'Cloud profile, preferences, and synced history deleted.';
      } catch (err) {
        statusTone = 'err';
        statusMsg = err instanceof Error ? err.message.slice(0, 160) : 'Delete failed.';
      } finally {
        busy = false;
        render();
      }
    });
  };

  document.body.appendChild(host);
  const close = () => {
    window.removeEventListener('keydown', onEsc);
    host.remove();
    opts.onClose();
  };
  const onEsc = (e: KeyboardEvent) => {
    if (e.key === 'Escape') close();
  };
  window.addEventListener('keydown', onEsc);
  host.addEventListener('click', (e) => {
    if (e.target === host) close();
  });

  render();
  return close;
}
