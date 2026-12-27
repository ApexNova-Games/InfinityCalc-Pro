import type { User } from 'firebase/auth';
import type { CalcResult } from '../types';
import { escapeHtml, formatDigitCount } from '../utils/format';
import { sound } from '../utils/audio';
import { icons } from './icons';
import {
  connectGoogleWorkspace,
  clearWorkspaceToken,
  createCalcDoc,
  createCalendarEvent,
  createCalcPresentation,
  createCalcSpreadsheet,
  createDriveTextFile,
  createMathForm,
  createMeetSpace,
  createTaskItem,
  deleteDriveFile,
  fetchWorkspaceExports,
  hasWorkspaceConnection,
  listCalendarEvents,
  listChatSpaces,
  listClassroomCourses,
  listContacts,
  listDriveFiles,
  listGmailMessages,
  listTaskItems,
  postChatMessage,
  recordWorkspaceExport,
  sendGmailMessage,
  WorkspaceApiError,
  type WorkspaceCalendarEvent,
  type WorkspaceChatSpace,
  type WorkspaceContact,
  type WorkspaceCourse,
  type WorkspaceDriveFile,
  type WorkspaceExportLogItem,
  type WorkspaceGmailItem,
  type WorkspaceTaskItem,
} from '../utils/workspace';

export type WorkspaceServiceId =
  | 'drive'
  | 'picker'
  | 'docs'
  | 'sheets'
  | 'slides'
  | 'forms'
  | 'gmail'
  | 'calendar'
  | 'tasks'
  | 'chat'
  | 'meet'
  | 'contacts'
  | 'classroom'
  | 'keep';

interface ServiceMeta {
  id: WorkspaceServiceId;
  label: string;
  group: string;
  short: string;
}

const SERVICES: ServiceMeta[] = [
  { id: 'drive', label: 'Drive', group: 'Files & Reports', short: 'Save & manage .txt calculation files' },
  { id: 'picker', label: 'Picker', group: 'Files & Reports', short: 'Search & open any file from Drive' },
  { id: 'docs', label: 'Docs', group: 'Files & Reports', short: 'Create formatted math report docs' },
  { id: 'sheets', label: 'Sheets', group: 'Files & Reports', short: 'Export stats tables to spreadsheets' },
  { id: 'slides', label: 'Slides', group: 'Files & Reports', short: 'Start a calculation presentation deck' },
  { id: 'forms', label: 'Forms', group: 'Files & Reports', short: 'Create shareable math quiz forms' },
  { id: 'gmail', label: 'Gmail', group: 'Comms & Planning', short: 'Read recent mail & send results' },
  { id: 'calendar', label: 'Calendar', group: 'Comms & Planning', short: 'View & schedule math study events' },
  { id: 'tasks', label: 'Tasks', group: 'Comms & Planning', short: 'Track calculation follow-up tasks' },
  { id: 'chat', label: 'Chat', group: 'Comms & Planning', short: 'Post results into Google Chat spaces' },
  { id: 'meet', label: 'Meet', group: 'Comms & Planning', short: 'Create a Google Meet study room' },
  { id: 'contacts', label: 'Contacts', group: 'People & Learning', short: 'Pick recipients from Google Contacts' },
  { id: 'classroom', label: 'Classroom', group: 'People & Learning', short: 'Browse your Google Classroom courses' },
  { id: 'keep', label: 'Keep', group: 'People & Learning', short: 'Quick Notes scratchpad & Keep API status' },
];

const QUICK_NOTES_STORAGE_KEY = 'infinitycalc_quick_notes';

function loadQuickNotes(): string {
  try {
    return localStorage.getItem(QUICK_NOTES_STORAGE_KEY) || '';
  } catch {
    return '';
  }
}

function saveQuickNotes(text: string): void {
  try {
    localStorage.setItem(QUICK_NOTES_STORAGE_KEY, text);
  } catch {
    // Ignore storage quota errors
  }
}

export interface WorkspaceViewDeps {
  getLastCalc: () => CalcResult | null;
  getFullText: () => string;
  getAuthUser: () => User | null;
  onToast: (msg: string) => void;
  onAuthChanged: () => void;
}

interface WorkspaceLocalState {
  activeService: WorkspaceServiceId;
  connecting: boolean;
  loading: boolean;
  error: string | null;
  errorStatus: number;
  authNotice: string | null;
  driveFiles: WorkspaceDriveFile[];
  pickerQuery: string;
  pickerMime: string;
  pickerResults: WorkspaceDriveFile[];
  pickerSelected: WorkspaceDriveFile | null;
  gmailItems: WorkspaceGmailItem[];
  calendarEvents: WorkspaceCalendarEvent[];
  tasks: WorkspaceTaskItem[];
  chatSpaces: WorkspaceChatSpace[];
  contacts: WorkspaceContact[];
  courses: WorkspaceCourse[];
  exportsLog: WorkspaceExportLogItem[];
  lastCreatedUrl: { label: string; url: string } | null;
  meetUri: string;
  confirmDialog: {
    title: string;
    description: string;
    confirmLabel: string;
    destructive?: boolean;
    onConfirm: () => Promise<void>;
  } | null;
}

const localState: WorkspaceLocalState = {
  activeService: 'drive',
  connecting: false,
  loading: false,
  error: null,
  errorStatus: 0,
  authNotice: null,
  driveFiles: [],
  pickerQuery: '',
  pickerMime: '',
  pickerResults: [],
  pickerSelected: null,
  gmailItems: [],
  calendarEvents: [],
  tasks: [],
  chatSpaces: [],
  contacts: [],
  courses: [],
  exportsLog: [],
  lastCreatedUrl: null,
  meetUri: '',
  confirmDialog: null,
};

const GOOGLE_G_SVG = `
<svg version="1.1" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" style="display:block;width:18px;height:18px" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"></path>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"></path>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"></path>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"></path>
</svg>`;

function buildCalcSummary(calc: CalcResult | null, fullText: string): { title: string; text: string; rows: string[][] } {
  if (!calc) {
    return {
      title: `InfinityCalc Notes ${new Date().toISOString().slice(0, 10)}`,
      text: 'InfinityCalc Pro — ApexNova Games\nNo active calculation was loaded yet. Run any calculation in the Calculator tab and export again.',
      rows: [
        ['Field', 'Value'],
        ['App', 'InfinityCalc Pro'],
        ['Studio', 'ApexNova Games'],
        ['Created', new Date().toISOString()],
      ],
    };
  }
  const snippet = fullText ? fullText.slice(0, 4000) : calc.previewStart;
  return {
    title: `InfinityCalc ${calc.expression.slice(0, 32)} (${formatDigitCount(calc.totalDigits)} digits)`,
    text: [
      'InfinityCalc Pro — ApexNova Games',
      `Expression: ${calc.expression}`,
      `Total Digits: ${formatDigitCount(calc.totalDigits)}`,
      `Method: ${calc.method}`,
      `Elapsed: ${(calc.elapsedMs / 1000).toFixed(2)} s`,
      `Exact: ${calc.isExact ? 'Yes' : 'Approximation / Scientific'}`,
      `Generated: ${new Date().toLocaleString()}`,
      '',
      'Result Preview:',
      snippet,
      fullText.length > 4000 ? `\n... (truncated ${fullText.length - 4000} remaining characters in report preview)` : '',
    ].join('\n'),
    rows: [
      ['Metric', 'Value'],
      ['Expression', calc.expression],
      ['Total Digits', String(calc.totalDigits)],
      ['Method', calc.method],
      ['Elapsed (ms)', String(Math.round(calc.elapsedMs))],
      ['Exact', calc.isExact ? 'Yes' : 'No'],
      ['Preview Start', calc.previewStart.slice(0, 120)],
      ['Generated', new Date().toISOString()],
    ],
  };
}

function formatErrorHtml(err: string | null, status: number): string {
  if (!err) return '';
  const isAuth = status === 401;
  const isPerm = status === 403;
  return `
    <div class="p-3.5 rounded-xl border ${isAuth ? 'border-amber-400/40 bg-amber-500/10 text-amber-200' : 'border-rose-400/35 bg-rose-500/10 text-rose-200'} text-xs flex flex-wrap items-center justify-between gap-3" role="alert">
      <div class="space-y-1">
        <div class="font-semibold">${isAuth ? 'Workspace session expired' : isPerm ? 'Access restricted or API not enabled' : 'Could not load Google Workspace data'}</div>
        <p class="opacity-90">${escapeHtml(err)}</p>
        ${isPerm ? `<p class="opacity-75 text-[11px]">Some Google Workspace services (such as Chat spaces or Classroom) require a Workspace/school account or enabling that specific API in Google Cloud Console.</p>` : ''}
      </div>
      <div class="flex items-center gap-2 shrink-0">
        ${isAuth ? `<button type="button" data-ws-reconnect class="btn-accent px-3 py-1.5 rounded-lg text-[11px] font-semibold">Reconnect Google</button>` : `<button type="button" data-ws-refresh class="btn-secondary px-3 py-1.5 rounded-lg text-[11px] font-semibold">Retry</button>`}
      </div>
    </div>
  `;
}

function renderLoadingRows(): string {
  return `
    <div class="space-y-2 py-2" aria-busy="true">
      <div class="h-12 rounded-xl bg-[var(--bg)] border border-[var(--border)] animate-pulse"></div>
      <div class="h-12 rounded-xl bg-[var(--bg)] border border-[var(--border)] animate-pulse"></div>
      <div class="h-12 rounded-xl bg-[var(--bg)] border border-[var(--border)] animate-pulse"></div>
    </div>
  `;
}

function requestConfirm(
  container: HTMLElement,
  deps: WorkspaceViewDeps,
  cfg: NonNullable<WorkspaceLocalState['confirmDialog']>,
): void {
  localState.confirmDialog = cfg;
  renderWorkspaceView(container, deps);
}

export function renderWorkspaceView(container: HTMLElement, deps: WorkspaceViewDeps): void {
  const connected = hasWorkspaceConnection();
  const user = deps.getAuthUser();
  const lastCalc = deps.getLastCalc();

  if (!connected) {
    container.innerHTML = `
      <div class="max-w-4xl mx-auto flex flex-col gap-5">
        <div class="flex flex-col gap-1">
          <h2 class="font-display text-2xl font-bold tracking-tight">Google Workspace Hub</h2>
          <p class="text-xs text-[var(--text-muted)]">Connect your Google account to save giant calculations, create reports, send results, and organize study sessions. Guest Mode calculator works anytime without connecting.</p>
        </div>

        <section class="surface-card p-6 sm:p-8 flex flex-col items-center text-center gap-5 border-[var(--border-strong)]">
          <div class="w-14 h-14 rounded-2xl bg-[var(--accent-soft)] flex items-center justify-center" style="color:var(--accent)">
            ${icons.workspace}
          </div>
          <div class="max-w-xl space-y-2">
            <h3 class="font-display text-xl font-bold">Connect Google Workspace</h3>
            <p class="text-sm text-[var(--text-muted)]">
              Access your live Google Drive, Picker, Docs, Sheets, Slides, Forms, Gmail, Calendar, Tasks, Chat, Meet, Contacts, and Classroom — strictly with your permission. Every create, send, or delete action asks for confirmation first.
            </p>
          </div>

          <button type="button" data-ws-connect class="gsi-material-button" ${localState.connecting ? 'disabled' : ''}>
            <div class="gsi-material-button-state"></div>
            <div class="gsi-material-button-content-wrapper">
              <div class="gsi-material-button-icon">${GOOGLE_G_SVG}</div>
              <span class="gsi-material-button-contents">${localState.connecting ? 'Connecting…' : 'Sign in with Google'}</span>
            </div>
          </button>

          ${
            localState.authNotice
              ? `<p class="text-xs text-amber-300 bg-amber-500/10 border border-amber-400/30 rounded-xl px-4 py-2.5 max-w-lg" role="alert">${escapeHtml(localState.authNotice)}</p>`
              : ''
          }

          <p class="text-[11px] text-[var(--text-muted)] max-w-md">
            Your Workspace access token is held strictly in memory for this tab only — never saved to localStorage — and clears automatically when you sign out or refresh.
          </p>
        </section>

        <section class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3" aria-label="Included Google Workspace integrations">
          ${SERVICES.map(
            (s) => `
            <div class="surface-card p-4 flex flex-col gap-1">
              <div class="flex items-center justify-between gap-2">
                <span class="text-sm font-semibold">${escapeHtml(s.label)}</span>
                <span class="text-[10px] font-mono text-[var(--text-muted)]">${s.id === 'keep' ? 'RESTRICTED' : escapeHtml(s.group.split(' ')[0].toUpperCase())}</span>
              </div>
              <p class="text-xs text-[var(--text-muted)]">${escapeHtml(s.id === 'keep' ? 'Keep API is Enterprise-only; built-in Quick Notes included after connecting' : s.short)}</p>
            </div>`,
          ).join('')}
        </section>
      </div>
    `;

    container.querySelector('[data-ws-connect]')?.addEventListener('click', () => {
      void handleConnect(container, deps);
    });
    return;
  }

  const activeMeta = SERVICES.find((s) => s.id === localState.activeService) ?? SERVICES[0];
  const calcSummary = buildCalcSummary(lastCalc, deps.getFullText());

  container.innerHTML = `
    <div class="max-w-6xl mx-auto flex flex-col gap-5">
      <!-- Top Connected Banner -->
      <div class="surface-card p-4 flex flex-wrap items-center justify-between gap-3">
        <div class="flex items-center gap-3 min-w-[220px]">
          ${
            user?.photoURL && user.photoURL.startsWith('https://')
              ? `<img src="${escapeHtml(user.photoURL)}" alt="" referrerpolicy="no-referrer" class="w-10 h-10 rounded-full object-cover border border-[var(--border)]" />`
              : `<div class="w-10 h-10 rounded-full bg-[var(--accent-soft)] flex items-center justify-center font-bold text-sm" style="color:var(--accent)">${escapeHtml((user?.displayName || user?.email || 'G').charAt(0).toUpperCase())}</div>`
          }
          <div>
            <div class="text-sm font-semibold flex items-center gap-2 flex-wrap">
              <span>Google Workspace Connected</span>
              <span class="px-2 py-0.5 rounded-full text-[10px] font-mono bg-emerald-500/15 text-emerald-300">LIVE</span>
            </div>
            <div class="text-xs text-[var(--text-muted)]">${escapeHtml(user?.email || 'Google Account')} · In-memory token only</div>
          </div>
        </div>
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-ws-refresh class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Refresh</button>
          <button type="button" data-ws-disconnect class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Disconnect</button>
        </div>
      </div>

      <!-- Active Calculation Export Context -->
      <div class="surface-card p-4 flex flex-wrap items-center justify-between gap-3 border-[var(--border-strong)]">
        <div class="min-w-[220px]">
          <div class="text-[11px] font-mono uppercase tracking-wide text-[var(--text-muted)]">Ready to Export from Calculator</div>
          <div class="text-sm font-semibold mt-0.5">
            ${lastCalc ? `${escapeHtml(lastCalc.expression)} <span class="font-mono text-xs text-[var(--text-muted)]">(${formatDigitCount(lastCalc.totalDigits)} digits)</span>` : 'No calculation computed yet — run one anytime in Calculator'}
          </div>
        </div>
        ${
          localState.lastCreatedUrl
            ? `<a href="${escapeHtml(localState.lastCreatedUrl.url)}" target="_blank" rel="noopener noreferrer" class="btn-accent px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 min-h-[38px]">
                <span>Open ${escapeHtml(localState.lastCreatedUrl.label)}</span>${icons.externalLink}
              </a>`
            : ''
        }
      </div>

      <!-- Service Selector -->
      <div class="flex flex-wrap gap-1.5" role="tablist" aria-label="Google Workspace services">
        ${SERVICES.map(
          (s) => `
          <button
            type="button"
            role="tab"
            aria-selected="${localState.activeService === s.id ? 'true' : 'false'}"
            data-ws-service="${s.id}"
            class="px-3 py-2 rounded-xl text-xs font-semibold border transition-colors min-h-[36px] ${
              localState.activeService === s.id
                ? 'bg-[var(--accent)] text-[var(--accent-fg)] border-transparent'
                : 'bg-[var(--surface)] text-[var(--text-muted)] border-[var(--border)] hover:text-[var(--text)] hover:border-[var(--border-strong)]'
            }"
          >${escapeHtml(s.label)}</button>`,
        ).join('')}
      </div>

      <!-- Active Service Panel -->
      <section class="surface-card p-5 flex flex-col gap-4" aria-label="${escapeHtml(activeMeta.label)} panel">
        <div class="flex flex-wrap items-start justify-between gap-2 border-b border-[var(--border)] pb-3">
          <div>
            <h3 class="font-display text-lg font-bold">${escapeHtml(activeMeta.label)}</h3>
            <p class="text-xs text-[var(--text-muted)]">${escapeHtml(activeMeta.short)}</p>
          </div>
          <span class="text-[10px] font-mono text-[var(--text-muted)] uppercase">${escapeHtml(activeMeta.group)}</span>
        </div>

        ${formatErrorHtml(localState.error, localState.errorStatus)}
        ${renderServiceBody(activeMeta.id, calcSummary)}
      </section>

      <!-- Recent Workspace Exports Log (persisted per signed-in account) -->
      ${
        localState.exportsLog.length > 0
          ? `
        <section class="surface-card p-4 flex flex-col gap-3">
          <h4 class="text-xs font-semibold uppercase tracking-wide text-[var(--text-muted)]">Recent Export Activity</h4>
          <div class="divide-y divide-[var(--border)]">
            ${localState.exportsLog
              .slice(0, 8)
              .map(
                (item) => `
              <div class="py-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div class="min-w-0">
                  <span class="font-mono text-[10px] uppercase px-1.5 py-0.5 rounded bg-[var(--bg)] border border-[var(--border)] mr-2">${escapeHtml(item.service)}</span>
                  <span class="font-medium">${escapeHtml(item.title)}</span>
                </div>
                <div class="flex items-center gap-3 text-[11px] text-[var(--text-muted)]">
                  <span>${new Date(item.createdAt).toLocaleString()}</span>
                  ${item.externalUrl ? `<a href="${escapeHtml(item.externalUrl)}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent)] inline-flex items-center gap-1">Open ${icons.externalLink}</a>` : ''}
                </div>
              </div>`,
              )
              .join('')}
          </div>
        </section>`
          : ''
      }

      ${
        localState.confirmDialog
          ? `
        <div class="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm" role="dialog" aria-modal="true" aria-label="Confirm Workspace action">
          <div class="surface-card w-full max-w-md p-5 flex flex-col gap-4 border-[var(--border-strong)] shadow-2xl">
            <h4 class="font-display text-lg font-bold">${escapeHtml(localState.confirmDialog.title)}</h4>
            <p class="text-xs text-[var(--text-muted)] leading-relaxed whitespace-pre-line">${escapeHtml(localState.confirmDialog.description)}</p>
            <div class="flex items-center justify-end gap-2 pt-2">
              <button type="button" data-ws-confirm-cancel class="btn-secondary px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Cancel</button>
              <button type="button" data-ws-confirm-ok class="${localState.confirmDialog.destructive ? 'bg-rose-600 hover:bg-rose-500 text-white' : 'btn-accent'} px-4 py-2 rounded-xl text-xs font-semibold min-h-[38px]">${escapeHtml(localState.confirmDialog.confirmLabel)}</button>
            </div>
          </div>
        </div>`
          : ''
      }
    </div>
  `;

  bindConnectedEvents(container, deps, calcSummary);
}

function renderServiceBody(
  id: WorkspaceServiceId,
  calcSummary: { title: string; text: string; rows: string[][] },
): string {
  if (localState.loading) return renderLoadingRows();

  switch (id) {
    case 'drive':
      return `
        <div class="flex flex-wrap items-center gap-2">
          <button type="button" data-ws-drive-save class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Save Latest Calculation (.txt) to Drive</button>
        </div>
        ${
          localState.driveFiles.length === 0
            ? `<p class="text-xs text-[var(--text-muted)] py-4">No non-trashed Drive files returned yet. Click Refresh or save a calculation above.</p>`
            : `<div class="divide-y divide-[var(--border)]">
                ${localState.driveFiles
                  .map(
                    (f) => `
                  <div class="py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div class="min-w-0 flex-1">
                      <div class="font-medium truncate">${escapeHtml(f.name)}</div>
                      <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(f.mimeType)}${f.modifiedTime ? ` · ${new Date(f.modifiedTime).toLocaleDateString()}` : ''}</div>
                    </div>
                    <div class="flex items-center gap-2 shrink-0">
                      ${f.webViewLink ? `<a href="${escapeHtml(f.webViewLink)}" target="_blank" rel="noopener noreferrer" class="btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] inline-flex items-center gap-1">Open ${icons.externalLink}</a>` : ''}
                      <button type="button" data-ws-drive-delete="${escapeHtml(f.id)}" data-ws-drive-name="${escapeHtml(f.name)}" class="btn-secondary px-2.5 py-1.5 rounded-lg text-[11px] text-rose-300 hover:border-rose-400/50">Delete</button>
                    </div>
                  </div>`,
                  )
                  .join('')}
              </div>`
        }
      `;

    case 'picker':
      return `
        <form data-ws-picker-form class="flex flex-wrap gap-2">
          <input type="text" data-ws-picker-query value="${escapeHtml(localState.pickerQuery)}" placeholder="Search Google Drive files by name..." class="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <select data-ws-picker-mime class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]">
            <option value="" ${localState.pickerMime === '' ? 'selected' : ''}>All file types</option>
            <option value="application/vnd.google-apps.document" ${localState.pickerMime === 'application/vnd.google-apps.document' ? 'selected' : ''}>Google Docs</option>
            <option value="application/vnd.google-apps.spreadsheet" ${localState.pickerMime === 'application/vnd.google-apps.spreadsheet' ? 'selected' : ''}>Google Sheets</option>
            <option value="application/vnd.google-apps.presentation" ${localState.pickerMime === 'application/vnd.google-apps.presentation' ? 'selected' : ''}>Google Slides</option>
            <option value="text/plain" ${localState.pickerMime === 'text/plain' ? 'selected' : ''}>Plain text (.txt)</option>
          </select>
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Pick from Drive</button>
        </form>
        ${
          localState.pickerSelected
            ? `<div class="p-3 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-xs flex flex-wrap items-center justify-between gap-2">
                <span>Selected: <strong>${escapeHtml(localState.pickerSelected.name)}</strong></span>
                ${localState.pickerSelected.webViewLink ? `<a href="${escapeHtml(localState.pickerSelected.webViewLink)}" target="_blank" rel="noopener noreferrer" class="underline font-semibold inline-flex items-center gap-1">Open in Drive ${icons.externalLink}</a>` : ''}
              </div>`
            : ''
        }
        ${
          localState.pickerResults.length === 0
            ? `<p class="text-xs text-[var(--text-muted)] py-3">Enter a filter or click <strong>Pick from Drive</strong> to browse your live files.</p>`
            : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-2">
                ${localState.pickerResults
                  .map(
                    (f) => `
                  <button type="button" data-ws-pick-id="${escapeHtml(f.id)}" class="text-left p-3 rounded-xl bg-[var(--bg)] border ${localState.pickerSelected?.id === f.id ? 'border-[var(--accent)]' : 'border-[var(--border)]'} hover:border-[var(--border-strong)] transition-colors">
                    <div class="text-xs font-semibold truncate">${escapeHtml(f.name)}</div>
                    <div class="text-[11px] text-[var(--text-muted)] truncate mt-0.5">${escapeHtml(f.mimeType)}</div>
                  </button>`,
                  )
                  .join('')}
              </div>`
        }
      `;

    case 'docs':
      return `
        <form data-ws-doc-form class="flex flex-col gap-3 max-w-xl">
          <label class="text-xs text-[var(--text-muted)]">Document Title</label>
          <input type="text" data-ws-doc-title value="${escapeHtml(calcSummary.title)}" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <label class="text-xs text-[var(--text-muted)]">Content Preview</label>
          <textarea data-ws-doc-body rows="5" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] font-mono text-xs">${escapeHtml(calcSummary.text)}</textarea>
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Create Google Doc</button>
        </form>
      `;

    case 'sheets':
      return `
        <form data-ws-sheet-form class="flex flex-col gap-3 max-w-xl">
          <label class="text-xs text-[var(--text-muted)]">Spreadsheet Title</label>
          <input type="text" data-ws-sheet-title value="${escapeHtml(calcSummary.title)}" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <p class="text-xs text-[var(--text-muted)]">Writes ${calcSummary.rows.length} structured rows (expression, digit count, method, runtime, timestamp) into your new Google Sheet.</p>
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Create Google Sheet</button>
        </form>
      `;

    case 'slides':
      return `
        <form data-ws-slide-form class="flex flex-col gap-3 max-w-xl">
          <label class="text-xs text-[var(--text-muted)]">Presentation Title</label>
          <input type="text" data-ws-slide-title value="${escapeHtml(calcSummary.title)}" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Create Google Slides Deck</button>
        </form>
      `;

    case 'forms':
      return `
        <form data-ws-form-create class="flex flex-col gap-3 max-w-xl">
          <label class="text-xs text-[var(--text-muted)]">Quiz / Form Title</label>
          <input type="text" data-ws-form-title value="InfinityCalc Math Quiz" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Create Google Form</button>
        </form>
      `;

    case 'gmail':
      return `
        <form data-ws-gmail-form class="grid grid-cols-1 sm:grid-cols-2 gap-3 pb-4 border-b border-[var(--border)]">
          <input type="email" required data-ws-gmail-to placeholder="Recipient email" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <input type="text" required data-ws-gmail-subject value="${escapeHtml(calcSummary.title)}" placeholder="Subject" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <textarea required data-ws-gmail-body rows="3" class="sm:col-span-2 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-mono">${escapeHtml(calcSummary.text.slice(0, 1200))}</textarea>
          <div class="sm:col-span-2">
            <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Review &amp; Send Email</button>
          </div>
        </form>
        <div class="space-y-2 pt-2">
          <h4 class="text-xs font-semibold text-[var(--text-muted)]">Recent Inbox Messages</h4>
          ${
            localState.gmailItems.length === 0
              ? `<p class="text-xs text-[var(--text-muted)]">No messages returned yet.</p>`
              : localState.gmailItems
                  .map(
                    (m) => `
                  <div class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs">
                    <div class="font-semibold">${escapeHtml(m.subject)}</div>
                    <div class="text-[11px] text-[var(--text-muted)] mt-0.5">${escapeHtml(m.from)} · ${escapeHtml(m.date)}</div>
                    <p class="text-[11px] text-[var(--text-muted)] mt-1 line-clamp-2">${escapeHtml(m.snippet)}</p>
                  </div>`,
                  )
                  .join('')
          }
        </div>
      `;

    case 'calendar': {
      const defaultStart = new Date(Date.now() + 3600_000).toISOString().slice(0, 16);
      return `
        <form data-ws-cal-form class="grid grid-cols-1 sm:grid-cols-3 gap-3 pb-4 border-b border-[var(--border)]">
          <input type="text" required data-ws-cal-title value="Math Study Session: ${escapeHtml(calcSummary.title.slice(0, 40))}" class="sm:col-span-2 px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <input type="datetime-local" required data-ws-cal-start value="${defaultStart}" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <div class="sm:col-span-3">
            <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Schedule Event</button>
          </div>
        </form>
        <div class="space-y-2 pt-2">
          <h4 class="text-xs font-semibold text-[var(--text-muted)]">Upcoming Events</h4>
          ${
            localState.calendarEvents.length === 0
              ? `<p class="text-xs text-[var(--text-muted)]">No upcoming events found on your primary calendar.</p>`
              : localState.calendarEvents
                  .map(
                    (ev) => `
                  <div class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <div class="font-semibold">${escapeHtml(ev.summary)}</div>
                      <div class="text-[11px] text-[var(--text-muted)]">${escapeHtml(ev.start ? new Date(ev.start).toLocaleString() : '')}</div>
                    </div>
                    ${ev.htmlLink ? `<a href="${escapeHtml(ev.htmlLink)}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent)] inline-flex items-center gap-1 text-[11px]">Open ${icons.externalLink}</a>` : ''}
                  </div>`,
                  )
                  .join('')
          }
        </div>
      `;
    }

    case 'tasks':
      return `
        <form data-ws-task-form class="flex flex-wrap gap-2 pb-4 border-b border-[var(--border)]">
          <input type="text" required data-ws-task-title value="Review ${escapeHtml(calcSummary.title.slice(0, 60))}" class="flex-1 min-w-[200px] px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]" />
          <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold min-h-[40px]">Add Google Task</button>
        </form>
        <div class="space-y-2 pt-2">
          ${
            localState.tasks.length === 0
              ? `<p class="text-xs text-[var(--text-muted)]">No tasks in your default list yet.</p>`
              : localState.tasks
                  .map(
                    (t) => `
                  <div class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs flex items-center justify-between gap-2">
                    <span class="${t.status === 'completed' ? 'line-through text-[var(--text-muted)]' : 'font-medium'}">${escapeHtml(t.title)}</span>
                    <span class="font-mono text-[10px] text-[var(--text-muted)] uppercase">${escapeHtml(t.status)}</span>
                  </div>`,
                  )
                  .join('')
          }
        </div>
      `;

    case 'chat':
      return `
        ${
          localState.chatSpaces.length === 0
            ? `<p class="text-xs text-[var(--text-muted)]">No Google Chat spaces returned. Note: Google Chat API requires a Google Workspace account with Chat enabled.</p>`
            : `
          <form data-ws-chat-form class="flex flex-col gap-3 max-w-xl">
            <select data-ws-chat-space class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs min-h-[40px]">
              ${localState.chatSpaces.map((sp) => `<option value="${escapeHtml(sp.name)}">${escapeHtml(sp.displayName || sp.name)}</option>`).join('')}
            </select>
            <textarea data-ws-chat-text rows="3" class="px-3 py-2 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs font-mono">${escapeHtml(calcSummary.text.slice(0, 600))}</textarea>
            <button type="submit" class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Review &amp; Post to Chat</button>
          </form>`
        }
      `;

    case 'meet':
      return `
        <div class="flex flex-col gap-3">
          <p class="text-xs text-[var(--text-muted)]">Create a fresh Google Meet link for collaborative math study or founder support calls.</p>
          <button type="button" data-ws-meet-create class="btn-accent px-4 py-2 rounded-xl text-xs font-semibold w-fit min-h-[40px]">Create Google Meet Space</button>
          ${
            localState.meetUri
              ? `<div class="p-3.5 rounded-xl bg-[var(--accent-soft)] border border-[var(--accent)]/40 text-xs flex flex-wrap items-center justify-between gap-2">
                  <span class="font-mono break-all">${escapeHtml(localState.meetUri)}</span>
                  <a href="${escapeHtml(localState.meetUri)}" target="_blank" rel="noopener noreferrer" class="btn-accent px-3 py-1.5 rounded-lg text-[11px] font-semibold inline-flex items-center gap-1">Join Meet ${icons.externalLink}</a>
                </div>`
              : ''
          }
        </div>
      `;

    case 'contacts':
      return localState.contacts.length === 0
        ? `<p class="text-xs text-[var(--text-muted)]">No Google Contacts returned yet.</p>`
        : `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
            ${localState.contacts
              .map(
                (c) => `
              <div class="p-3 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs">
                <div class="font-semibold truncate">${escapeHtml(c.name)}</div>
                <div class="text-[11px] text-[var(--text-muted)] truncate">${escapeHtml(c.email || 'No email')}</div>
              </div>`,
              )
              .join('')}
          </div>`;

    case 'classroom':
      return localState.courses.length === 0
        ? `<p class="text-xs text-[var(--text-muted)]">No Google Classroom courses returned for this account.</p>`
        : `<div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
            ${localState.courses
              .map(
                (c) => `
              <div class="p-3.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] text-xs flex items-start justify-between gap-2">
                <div>
                  <div class="font-semibold">${escapeHtml(c.name)}</div>
                  ${c.section ? `<div class="text-[11px] text-[var(--text-muted)] mt-0.5">${escapeHtml(c.section)}</div>` : ''}
                </div>
                ${c.alternateLink ? `<a href="${escapeHtml(c.alternateLink)}" target="_blank" rel="noopener noreferrer" class="text-[var(--accent)] inline-flex items-center gap-1 shrink-0">Open ${icons.externalLink}</a>` : ''}
              </div>`,
              )
              .join('')}
          </div>`;

    case 'keep': {
      const savedNote = loadQuickNotes();
      return `
        <div class="flex flex-col gap-4">
          <div class="p-4 rounded-xl bg-amber-500/10 border border-amber-400/30 text-xs text-amber-100 space-y-1.5">
            <div class="font-semibold">Honest Notice: Direct Google Keep Sync is Restricted by Google</div>
            <p class="opacity-90">
              Google blocks the Keep API (<code>keep</code> / <code>keep.readonly</code>) on standard consumer OAuth consent screens — it is only available to Google Workspace Enterprise accounts with domain-wide admin delegation.
            </p>
          </div>

          <div class="flex flex-col gap-2.5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h4 class="text-sm font-semibold">Quick Notes Scratchpad</h4>
                <p class="text-[11px] text-[var(--text-muted)]">Saved locally on this device. Export directly to Google Docs, Drive, or Tasks anytime.</p>
              </div>
              <span class="text-[10px] font-mono text-[var(--text-muted)] uppercase">Local + Export</span>
            </div>
            <label for="ws-quick-note-input" class="sr-only">Quick Notes scratchpad</label>
            <textarea
              id="ws-quick-note-input"
              data-ws-keep-note
              rows="6"
              placeholder="Write calculation notes, formulas, reminders, or study outlines here..."
              class="w-full px-3.5 py-2.5 rounded-xl bg-[var(--bg)] border border-[var(--border)] focus:border-[var(--accent)] outline-none font-mono text-xs leading-relaxed"
            >${escapeHtml(savedNote)}</textarea>
            <div class="flex flex-wrap items-center gap-2">
              <button type="button" data-ws-keep-save class="btn-accent px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Save Note</button>
              <button type="button" data-ws-keep-copy class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Copy</button>
              <button type="button" data-ws-keep-clear class="btn-secondary px-3.5 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Clear</button>
              <span class="hidden sm:inline text-[var(--border-strong)]">|</span>
              <button type="button" data-ws-keep-export-doc class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Export to Docs</button>
              <button type="button" data-ws-keep-export-drive class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Save to Drive (.txt)</button>
              <button type="button" data-ws-keep-export-task class="btn-secondary px-3 py-2 rounded-xl text-xs font-semibold min-h-[38px]">Add as Task</button>
            </div>
          </div>
        </div>
      `;
    }
  }
}

async function handleConnect(container: HTMLElement, deps: WorkspaceViewDeps): Promise<void> {
  localState.connecting = true;
  localState.authNotice = null;
  renderWorkspaceView(container, deps);
  try {
    await connectGoogleWorkspace();
    deps.onAuthChanged();
    deps.onToast('Google Workspace connected!');
    await loadActiveService(container, deps);
  } catch (err) {
    localState.authNotice =
      err instanceof Error ? err.message : 'Sign-in was cancelled or blocked. Allow pop-ups and try again.';
    renderWorkspaceView(container, deps);
  } finally {
    localState.connecting = false;
  }
}

async function loadActiveService(container: HTMLElement, deps: WorkspaceViewDeps): Promise<void> {
  if (!hasWorkspaceConnection()) {
    renderWorkspaceView(container, deps);
    return;
  }
  localState.loading = true;
  localState.error = null;
  localState.errorStatus = 0;
  renderWorkspaceView(container, deps);

  try {
    const id = localState.activeService;
    if (id === 'drive') {
      localState.driveFiles = await listDriveFiles();
    } else if (id === 'picker') {
      localState.pickerResults = await listDriveFiles(localState.pickerQuery, localState.pickerMime);
    } else if (id === 'gmail') {
      localState.gmailItems = await listGmailMessages();
    } else if (id === 'calendar') {
      localState.calendarEvents = await listCalendarEvents();
    } else if (id === 'tasks') {
      localState.tasks = await listTaskItems();
    } else if (id === 'chat') {
      localState.chatSpaces = await listChatSpaces();
    } else if (id === 'contacts') {
      localState.contacts = await listContacts();
    } else if (id === 'classroom') {
      localState.courses = await listClassroomCourses();
    }
    localState.exportsLog = await fetchWorkspaceExports();
  } catch (err) {
    if (err instanceof WorkspaceApiError) {
      localState.error = err.message;
      localState.errorStatus = err.status;
    } else {
      localState.error = err instanceof Error ? err.message : 'Could not load service data.';
      localState.errorStatus = 500;
    }
  } finally {
    localState.loading = false;
    renderWorkspaceView(container, deps);
  }
}

function bindConnectedEvents(
  container: HTMLElement,
  deps: WorkspaceViewDeps,
  calcSummary: { title: string; text: string; rows: string[][] },
): void {
  container.querySelectorAll<HTMLButtonElement>('[data-ws-service]').forEach((btn) => {
    btn.addEventListener('click', () => {
      sound.click();
      localState.activeService = btn.dataset.wsService as WorkspaceServiceId;
      void loadActiveService(container, deps);
    });
  });

  container.querySelector('[data-ws-refresh]')?.addEventListener('click', () => {
    void loadActiveService(container, deps);
  });

  container.querySelector('[data-ws-reconnect]')?.addEventListener('click', () => {
    void handleConnect(container, deps);
  });

  container.querySelector('[data-ws-disconnect]')?.addEventListener('click', () => {
    clearWorkspaceToken();
    localState.driveFiles = [];
    localState.gmailItems = [];
    localState.calendarEvents = [];
    localState.tasks = [];
    localState.chatSpaces = [];
    localState.contacts = [];
    localState.courses = [];
    localState.pickerResults = [];
    localState.pickerSelected = null;
    localState.lastCreatedUrl = null;
    localState.meetUri = '';
    deps.onToast('Disconnected Workspace access token from memory.');
    renderWorkspaceView(container, deps);
  });

  // Confirmation modal actions
  container.querySelector('[data-ws-confirm-cancel]')?.addEventListener('click', () => {
    localState.confirmDialog = null;
    renderWorkspaceView(container, deps);
  });
  container.querySelector('[data-ws-confirm-ok]')?.addEventListener('click', async () => {
    const dlg = localState.confirmDialog;
    if (!dlg) return;
    localState.confirmDialog = null;
    localState.loading = true;
    localState.error = null;
    renderWorkspaceView(container, deps);
    try {
      await dlg.onConfirm();
      localState.exportsLog = await fetchWorkspaceExports();
    } catch (err) {
      if (err instanceof WorkspaceApiError) {
        localState.error = err.message;
        localState.errorStatus = err.status;
      } else {
        localState.error = err instanceof Error ? err.message : 'Action failed.';
        localState.errorStatus = 500;
      }
    } finally {
      localState.loading = false;
      renderWorkspaceView(container, deps);
    }
  });

  // Drive save/delete
  container.querySelector('[data-ws-drive-save]')?.addEventListener('click', () => {
    const fileName = `${calcSummary.title.replace(/[^a-zA-Z0-9._ -]/g, '_')}.txt`;
    requestConfirm(container, deps, {
      title: 'Save calculation to Google Drive?',
      description: `Create a new plain-text file named "${fileName}" in your Google Drive.`,
      confirmLabel: 'Save to Drive',
      onConfirm: async () => {
        const created = await createDriveTextFile(fileName, calcSummary.text);
        localState.lastCreatedUrl = created.webViewLink
          ? { label: 'Drive File', url: created.webViewLink }
          : null;
        await recordWorkspaceExport({
          service: 'drive',
          actionType: 'create_file',
          title: created.name,
          externalUrl: created.webViewLink,
        });
        deps.onToast(`Saved "${created.name}" to Google Drive!`);
        localState.driveFiles = await listDriveFiles();
      },
    });
  });

  container.querySelectorAll<HTMLButtonElement>('[data-ws-drive-delete]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.wsDriveDelete || '';
      const name = btn.dataset.wsDriveName || 'file';
      requestConfirm(container, deps, {
        title: `Delete "${name}" from Google Drive?`,
        description: 'This permanently deletes the selected file from your Google Drive and cannot be undone.',
        confirmLabel: 'Delete File',
        destructive: true,
        onConfirm: async () => {
          await deleteDriveFile(id);
          deps.onToast(`Deleted "${name}".`);
          localState.driveFiles = await listDriveFiles();
        },
      });
    });
  });

  // Picker
  container.querySelector<HTMLFormElement>('[data-ws-picker-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    localState.pickerQuery = container.querySelector<HTMLInputElement>('[data-ws-picker-query]')?.value || '';
    localState.pickerMime = container.querySelector<HTMLSelectElement>('[data-ws-picker-mime]')?.value || '';
    void loadActiveService(container, deps);
  });
  container.querySelectorAll<HTMLButtonElement>('[data-ws-pick-id]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const id = btn.dataset.wsPickId;
      localState.pickerSelected = localState.pickerResults.find((f) => f.id === id) || null;
      renderWorkspaceView(container, deps);
    });
  });

  // Docs
  container.querySelector<HTMLFormElement>('[data-ws-doc-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-doc-title]')?.value.trim() || calcSummary.title;
    const body = container.querySelector<HTMLTextAreaElement>('[data-ws-doc-body]')?.value || calcSummary.text;
    requestConfirm(container, deps, {
      title: 'Create Google Doc?',
      description: `Create a new Google Doc titled "${title}" containing your calculation summary.`,
      confirmLabel: 'Create Doc',
      onConfirm: async () => {
        const res = await createCalcDoc(title, body);
        localState.lastCreatedUrl = { label: 'Google Doc', url: res.url };
        await recordWorkspaceExport({ service: 'docs', actionType: 'create_doc', title, externalUrl: res.url });
        deps.onToast('Created Google Doc!');
      },
    });
  });

  // Sheets
  container.querySelector<HTMLFormElement>('[data-ws-sheet-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-sheet-title]')?.value.trim() || calcSummary.title;
    requestConfirm(container, deps, {
      title: 'Create Google Sheet?',
      description: `Create a new spreadsheet titled "${title}" with ${calcSummary.rows.length} calculation rows.`,
      confirmLabel: 'Create Sheet',
      onConfirm: async () => {
        const res = await createCalcSpreadsheet(title, calcSummary.rows);
        localState.lastCreatedUrl = { label: 'Google Sheet', url: res.url };
        await recordWorkspaceExport({ service: 'sheets', actionType: 'create_sheet', title, externalUrl: res.url });
        deps.onToast('Created Google Sheet!');
      },
    });
  });

  // Slides
  container.querySelector<HTMLFormElement>('[data-ws-slide-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-slide-title]')?.value.trim() || calcSummary.title;
    requestConfirm(container, deps, {
      title: 'Create Google Slides deck?',
      description: `Create a new presentation titled "${title}" in your Google Drive.`,
      confirmLabel: 'Create Slides',
      onConfirm: async () => {
        const res = await createCalcPresentation(title);
        localState.lastCreatedUrl = { label: 'Slides Deck', url: res.url };
        await recordWorkspaceExport({ service: 'slides', actionType: 'create_deck', title, externalUrl: res.url });
        deps.onToast('Created Google Slides presentation!');
      },
    });
  });

  // Forms
  container.querySelector<HTMLFormElement>('[data-ws-form-create]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-form-title]')?.value.trim() || 'InfinityCalc Math Quiz';
    requestConfirm(container, deps, {
      title: 'Create Google Form?',
      description: `Create a new Google Form titled "${title}".`,
      confirmLabel: 'Create Form',
      onConfirm: async () => {
        const res = await createMathForm(title);
        localState.lastCreatedUrl = { label: 'Google Form', url: res.url };
        await recordWorkspaceExport({ service: 'forms', actionType: 'create_form', title, externalUrl: res.url });
        deps.onToast('Created Google Form!');
      },
    });
  });

  // Gmail
  container.querySelector<HTMLFormElement>('[data-ws-gmail-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const to = container.querySelector<HTMLInputElement>('[data-ws-gmail-to]')?.value.trim() || '';
    const subject = container.querySelector<HTMLInputElement>('[data-ws-gmail-subject]')?.value.trim() || '';
    const body = container.querySelector<HTMLTextAreaElement>('[data-ws-gmail-body]')?.value || '';
    if (!to || !subject) return;
    requestConfirm(container, deps, {
      title: 'Send email via Gmail?',
      description: `To: ${to}\nSubject: ${subject}\n\nThis sends a real email from your connected Gmail account.`,
      confirmLabel: 'Send Email',
      onConfirm: async () => {
        await sendGmailMessage(to, subject, body);
        await recordWorkspaceExport({ service: 'gmail', actionType: 'send_email', title: `To ${to}: ${subject}` });
        deps.onToast(`Email sent to ${to}!`);
      },
    });
  });

  // Calendar
  container.querySelector<HTMLFormElement>('[data-ws-cal-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-cal-title]')?.value.trim() || 'Math Study Session';
    const startVal = container.querySelector<HTMLInputElement>('[data-ws-cal-start]')?.value || new Date().toISOString();
    requestConfirm(container, deps, {
      title: 'Add event to Google Calendar?',
      description: `Event: ${title}\nStart: ${new Date(startVal).toLocaleString()}\nDuration: 45 minutes`,
      confirmLabel: 'Create Event',
      onConfirm: async () => {
        const created = await createCalendarEvent(title, calcSummary.text.slice(0, 600), startVal);
        if (created.htmlLink) localState.lastCreatedUrl = { label: 'Calendar Event', url: created.htmlLink };
        await recordWorkspaceExport({
          service: 'calendar',
          actionType: 'create_event',
          title,
          externalUrl: created.htmlLink,
        });
        deps.onToast('Scheduled Google Calendar event!');
        localState.calendarEvents = await listCalendarEvents();
      },
    });
  });

  // Tasks
  container.querySelector<HTMLFormElement>('[data-ws-task-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const title = container.querySelector<HTMLInputElement>('[data-ws-task-title]')?.value.trim() || 'Review calculation';
    requestConfirm(container, deps, {
      title: 'Add task to Google Tasks?',
      description: `Create task "${title}" in your default task list.`,
      confirmLabel: 'Add Task',
      onConfirm: async () => {
        await createTaskItem(title, calcSummary.text.slice(0, 400));
        await recordWorkspaceExport({ service: 'tasks', actionType: 'create_task', title });
        deps.onToast('Added Google Task!');
        localState.tasks = await listTaskItems();
      },
    });
  });

  // Chat
  container.querySelector<HTMLFormElement>('[data-ws-chat-form]')?.addEventListener('submit', (e) => {
    e.preventDefault();
    const spaceName = container.querySelector<HTMLSelectElement>('[data-ws-chat-space]')?.value || '';
    const text = container.querySelector<HTMLTextAreaElement>('[data-ws-chat-text]')?.value || '';
    const label = localState.chatSpaces.find((s) => s.name === spaceName)?.displayName || spaceName;
    if (!spaceName || !text.trim()) return;
    requestConfirm(container, deps, {
      title: `Post message to "${label}"?`,
      description: `This posts your calculation summary directly to the selected Google Chat space.`,
      confirmLabel: 'Post Message',
      onConfirm: async () => {
        await postChatMessage(spaceName, text);
        await recordWorkspaceExport({ service: 'chat', actionType: 'post_message', title: label });
        deps.onToast(`Posted to ${label}!`);
      },
    });
  });

  // Meet
  container.querySelector('[data-ws-meet-create]')?.addEventListener('click', () => {
    requestConfirm(container, deps, {
      title: 'Create Google Meet space?',
      description: 'Generate a new live Google Meet room link under your account.',
      confirmLabel: 'Create Meeting',
      onConfirm: async () => {
        const res = await createMeetSpace();
        localState.meetUri = res.meetingUri;
        localState.lastCreatedUrl = { label: 'Google Meet', url: res.meetingUri };
        await recordWorkspaceExport({
          service: 'meet',
          actionType: 'create_meet',
          title: 'Google Meet Study Room',
          externalUrl: res.meetingUri,
        });
        deps.onToast('Google Meet space created!');
      },
    });
  });

  // Quick Notes (Keep tab alternative)
  const noteEl = container.querySelector<HTMLTextAreaElement>('[data-ws-keep-note]');
  if (noteEl) {
    noteEl.addEventListener('input', () => saveQuickNotes(noteEl.value));
    container.querySelector('[data-ws-keep-save]')?.addEventListener('click', () => {
      saveQuickNotes(noteEl.value);
      deps.onToast('Quick Note saved locally on this device.');
    });
    container.querySelector('[data-ws-keep-copy]')?.addEventListener('click', () => {
      const val = noteEl.value;
      if (!val.trim()) {
        deps.onToast('Quick Note is empty.');
        return;
      }
      if (navigator.clipboard?.writeText) {
        void navigator.clipboard.writeText(val).then(
          () => deps.onToast('Copied Quick Note.'),
          () => deps.onToast('Copy blocked by browser.'),
        );
      } else {
        deps.onToast('Copy unavailable in this browser.');
      }
    });
    container.querySelector('[data-ws-keep-clear]')?.addEventListener('click', () => {
      noteEl.value = '';
      saveQuickNotes('');
      deps.onToast('Cleared Quick Note.');
    });
    container.querySelector('[data-ws-keep-export-doc]')?.addEventListener('click', () => {
      const body = noteEl.value.trim();
      if (!body) {
        deps.onToast('Write a note first before exporting.');
        return;
      }
      const title = `InfinityCalc Note ${new Date().toISOString().slice(0, 10)}`;
      requestConfirm(container, deps, {
        title: 'Export Quick Note to Google Docs?',
        description: `Create a new Google Doc titled "${title}" with your Quick Note.`,
        confirmLabel: 'Create Doc',
        onConfirm: async () => {
          const res = await createCalcDoc(title, body);
          localState.lastCreatedUrl = { label: 'Google Doc', url: res.url };
          await recordWorkspaceExport({ service: 'docs', actionType: 'create_doc', title, externalUrl: res.url });
          deps.onToast('Exported Quick Note to Google Docs!');
        },
      });
    });
    container.querySelector('[data-ws-keep-export-drive]')?.addEventListener('click', () => {
      const body = noteEl.value.trim();
      if (!body) {
        deps.onToast('Write a note first before saving to Drive.');
        return;
      }
      const fileName = `InfinityCalc_Note_${new Date().toISOString().slice(0, 10)}.txt`;
      requestConfirm(container, deps, {
        title: 'Save Quick Note to Google Drive?',
        description: `Create "${fileName}" in your Google Drive.`,
        confirmLabel: 'Save to Drive',
        onConfirm: async () => {
          const created = await createDriveTextFile(fileName, body);
          localState.lastCreatedUrl = created.webViewLink
            ? { label: 'Drive File', url: created.webViewLink }
            : null;
          await recordWorkspaceExport({
            service: 'drive',
            actionType: 'create_file',
            title: created.name,
            externalUrl: created.webViewLink,
          });
          deps.onToast(`Saved "${created.name}" to Google Drive!`);
        },
      });
    });
    container.querySelector('[data-ws-keep-export-task]')?.addEventListener('click', () => {
      const body = noteEl.value.trim();
      if (!body) {
        deps.onToast('Write a note first before creating a task.');
        return;
      }
      const title = body.split('\n')[0].slice(0, 80) || 'InfinityCalc Note';
      requestConfirm(container, deps, {
        title: 'Add Quick Note as a Google Task?',
        description: `Create task "${title}" with your note in the task details.`,
        confirmLabel: 'Add Task',
        onConfirm: async () => {
          await createTaskItem(title, body.slice(0, 800));
          await recordWorkspaceExport({ service: 'tasks', actionType: 'create_task', title });
          deps.onToast('Added Quick Note as Google Task!');
        },
      });
    });
  }
}
