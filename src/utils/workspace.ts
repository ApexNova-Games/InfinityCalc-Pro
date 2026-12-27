import { GoogleAuthProvider, onAuthStateChanged, signInWithPopup, type User } from 'firebase/auth';
import { auth } from '../firebase';

// Exact Workspace OAuth scopes registered on project glowing-client-n91ww.
// Note: Google's OAuthBrand API rejects chat.admin.*, chat.app.*, chat.delete,
// chat.import, chat.memberships.app, and keep/keep.readonly (Enterprise-only).
export const WORKSPACE_SCOPES: string[] = [
  'https://www.googleapis.com/auth/drive',
  'https://www.googleapis.com/auth/drive.activity',
  'https://www.googleapis.com/auth/drive.activity.readonly',
  'https://www.googleapis.com/auth/drive.appdata',
  'https://www.googleapis.com/auth/drive.apps.readonly',
  'https://www.googleapis.com/auth/drive.file',
  'https://www.googleapis.com/auth/drive.install',
  'https://www.googleapis.com/auth/drive.meet.readonly',
  'https://www.googleapis.com/auth/drive.metadata',
  'https://www.googleapis.com/auth/drive.metadata.readonly',
  'https://www.googleapis.com/auth/drive.photos.readonly',
  'https://www.googleapis.com/auth/drive.readonly',
  'https://www.googleapis.com/auth/drive.scripts',
  'https://www.googleapis.com/auth/spreadsheets',
  'https://www.googleapis.com/auth/spreadsheets.readonly',
  'https://mail.google.com/',
  'https://www.googleapis.com/auth/gmail.addons.current.action.compose',
  'https://www.googleapis.com/auth/gmail.addons.current.message.action',
  'https://www.googleapis.com/auth/gmail.addons.current.message.metadata',
  'https://www.googleapis.com/auth/gmail.addons.current.message.readonly',
  'https://www.googleapis.com/auth/gmail.compose',
  'https://www.googleapis.com/auth/gmail.insert',
  'https://www.googleapis.com/auth/gmail.labels',
  'https://www.googleapis.com/auth/gmail.metadata',
  'https://www.googleapis.com/auth/gmail.modify',
  'https://www.googleapis.com/auth/gmail.readonly',
  'https://www.googleapis.com/auth/gmail.send',
  'https://www.googleapis.com/auth/gmail.settings.basic',
  'https://www.googleapis.com/auth/gmail.settings.sharing',
  'https://www.googleapis.com/auth/calendar',
  'https://www.googleapis.com/auth/calendar.acls',
  'https://www.googleapis.com/auth/calendar.acls.readonly',
  'https://www.googleapis.com/auth/calendar.app.created',
  'https://www.googleapis.com/auth/calendar.calendarlist',
  'https://www.googleapis.com/auth/calendar.calendarlist.readonly',
  'https://www.googleapis.com/auth/calendar.calendars',
  'https://www.googleapis.com/auth/calendar.calendars.readonly',
  'https://www.googleapis.com/auth/calendar.events',
  'https://www.googleapis.com/auth/calendar.events.freebusy',
  'https://www.googleapis.com/auth/calendar.events.owned',
  'https://www.googleapis.com/auth/calendar.events.owned.readonly',
  'https://www.googleapis.com/auth/calendar.events.public.readonly',
  'https://www.googleapis.com/auth/calendar.events.readonly',
  'https://www.googleapis.com/auth/calendar.freebusy',
  'https://www.googleapis.com/auth/calendar.readonly',
  'https://www.googleapis.com/auth/calendar.settings.readonly',
  'https://www.googleapis.com/auth/documents',
  'https://www.googleapis.com/auth/documents.readonly',
  'https://www.googleapis.com/auth/presentations',
  'https://www.googleapis.com/auth/presentations.readonly',
  'https://www.googleapis.com/auth/tasks',
  'https://www.googleapis.com/auth/tasks.readonly',
  'https://www.googleapis.com/auth/chat.memberships',
  'https://www.googleapis.com/auth/chat.memberships.readonly',
  'https://www.googleapis.com/auth/chat.messages',
  'https://www.googleapis.com/auth/chat.messages.create',
  'https://www.googleapis.com/auth/chat.messages.reactions',
  'https://www.googleapis.com/auth/chat.messages.reactions.create',
  'https://www.googleapis.com/auth/chat.messages.reactions.readonly',
  'https://www.googleapis.com/auth/chat.messages.readonly',
  'https://www.googleapis.com/auth/chat.spaces',
  'https://www.googleapis.com/auth/chat.spaces.create',
  'https://www.googleapis.com/auth/chat.spaces.readonly',
  'https://www.googleapis.com/auth/chat.users.readstate',
  'https://www.googleapis.com/auth/chat.users.readstate.readonly',
  'https://www.googleapis.com/auth/chat.users.sections',
  'https://www.googleapis.com/auth/chat.users.sections.readonly',
  'https://www.googleapis.com/auth/chat.users.spacesettings',
  'https://www.googleapis.com/auth/chat.customemojis',
  'https://www.googleapis.com/auth/chat.customemojis.readonly',
  'https://www.googleapis.com/auth/forms.body',
  'https://www.googleapis.com/auth/forms.body.readonly',
  'https://www.googleapis.com/auth/forms.responses.readonly',
  'https://www.googleapis.com/auth/meetings.space.created',
  'https://www.googleapis.com/auth/meetings.space.readonly',
  'https://www.googleapis.com/auth/meetings.space.settings',
  'https://www.googleapis.com/auth/contacts',
  'https://www.googleapis.com/auth/contacts.other.readonly',
  'https://www.googleapis.com/auth/contacts.readonly',
  'https://www.googleapis.com/auth/directory.readonly',
  'https://www.googleapis.com/auth/user.addresses.read',
  'https://www.googleapis.com/auth/user.birthday.read',
  'https://www.googleapis.com/auth/user.emails.read',
  'https://www.googleapis.com/auth/user.gender.read',
  'https://www.googleapis.com/auth/user.organization.read',
  'https://www.googleapis.com/auth/user.phonenumbers.read',
  'https://www.googleapis.com/auth/classroom.addons.student',
  'https://www.googleapis.com/auth/classroom.addons.teacher',
  'https://www.googleapis.com/auth/classroom.announcements',
  'https://www.googleapis.com/auth/classroom.announcements.readonly',
  'https://www.googleapis.com/auth/classroom.courses',
  'https://www.googleapis.com/auth/classroom.courses.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.me',
  'https://www.googleapis.com/auth/classroom.coursework.me.readonly',
  'https://www.googleapis.com/auth/classroom.coursework.students',
  'https://www.googleapis.com/auth/classroom.coursework.students.readonly',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials',
  'https://www.googleapis.com/auth/classroom.courseworkmaterials.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.me.readonly',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students',
  'https://www.googleapis.com/auth/classroom.guardianlinks.students.readonly',
  'https://www.googleapis.com/auth/classroom.profile.emails',
  'https://www.googleapis.com/auth/classroom.profile.photos',
  'https://www.googleapis.com/auth/classroom.push-notifications',
  'https://www.googleapis.com/auth/classroom.rosters',
  'https://www.googleapis.com/auth/classroom.rosters.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.me.readonly',
  'https://www.googleapis.com/auth/classroom.student-submissions.students.readonly',
  'https://www.googleapis.com/auth/classroom.topics',
  'https://www.googleapis.com/auth/classroom.topics.readonly',
];

// Strictly in-memory OAuth access token (never stored in localStorage or sessionStorage)
let cachedWorkspaceToken: string | null = null;
let isWorkspaceSigningIn = false;

onAuthStateChanged(auth, (user) => {
  if (!user && !isWorkspaceSigningIn) {
    cachedWorkspaceToken = null;
  }
});

export function getWorkspaceToken(): string | null {
  return cachedWorkspaceToken;
}

export function clearWorkspaceToken(): void {
  cachedWorkspaceToken = null;
}

export function hasWorkspaceConnection(): boolean {
  return Boolean(cachedWorkspaceToken && auth.currentUser);
}

export async function connectGoogleWorkspace(): Promise<{ user: User; accessToken: string }> {
  const provider = new GoogleAuthProvider();
  provider.setCustomParameters({ prompt: 'select_account consent' });
  // Core working scopes requested interactively so consent screen succeeds reliably
  const interactiveScopes = [
    'https://www.googleapis.com/auth/drive',
    'https://www.googleapis.com/auth/drive.file',
    'https://www.googleapis.com/auth/spreadsheets',
    'https://www.googleapis.com/auth/documents',
    'https://www.googleapis.com/auth/presentations',
    'https://www.googleapis.com/auth/forms.body',
    'https://www.googleapis.com/auth/gmail.readonly',
    'https://www.googleapis.com/auth/gmail.send',
    'https://www.googleapis.com/auth/calendar',
    'https://www.googleapis.com/auth/calendar.events',
    'https://www.googleapis.com/auth/tasks',
    'https://www.googleapis.com/auth/chat.spaces.readonly',
    'https://www.googleapis.com/auth/chat.messages.create',
    'https://www.googleapis.com/auth/meetings.space.created',
    'https://www.googleapis.com/auth/contacts.readonly',
    'https://www.googleapis.com/auth/classroom.courses.readonly',
  ];
  for (const scope of interactiveScopes) {
    provider.addScope(scope);
  }
  isWorkspaceSigningIn = true;
  try {
    const result = await signInWithPopup(auth, provider);
    const cred = GoogleAuthProvider.credentialFromResult(result);
    if (!cred?.accessToken) {
      throw new Error('Google did not return a Workspace access token. Please allow pop-ups and try again.');
    }
    cachedWorkspaceToken = cred.accessToken;
    return { user: result.user, accessToken: cred.accessToken };
  } finally {
    isWorkspaceSigningIn = false;
  }
}

export class WorkspaceApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

async function wsFetch<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = cachedWorkspaceToken;
  if (!token) {
    throw new WorkspaceApiError('Connect Google Workspace first to load live data.', 401);
  }
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) {
    cachedWorkspaceToken = null;
    throw new WorkspaceApiError('Your Google Workspace session expired. Click Reconnect to continue.', 401);
  }
  if (!res.ok) {
    let msg = `Google API request failed (${res.status}).`;
    try {
      const data = (await res.json()) as { error?: { message?: string } };
      if (data?.error?.message) msg = data.error.message;
    } catch {
      // Ignore parse errors
    }
    throw new WorkspaceApiError(msg, res.status);
  }
  if (res.status === 204) return {} as T;
  return (await res.json()) as T;
}

export interface WorkspaceDriveFile {
  id: string;
  name: string;
  mimeType: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export interface WorkspaceGmailItem {
  id: string;
  subject: string;
  from: string;
  date: string;
  snippet: string;
}

export interface WorkspaceCalendarEvent {
  id: string;
  summary: string;
  start: string;
  htmlLink?: string;
}

export interface WorkspaceTaskItem {
  id: string;
  title: string;
  status: string;
  due?: string;
}

export interface WorkspaceChatSpace {
  name: string;
  displayName: string;
  spaceType?: string;
}

export interface WorkspaceContact {
  resourceName: string;
  name: string;
  email: string;
}

export interface WorkspaceCourse {
  id: string;
  name: string;
  section?: string;
  alternateLink?: string;
}

export interface WorkspaceExportLogItem {
  id: number;
  service: string;
  actionType: string;
  title: string;
  externalUrl: string;
  createdAt: string;
}

// ── Google Drive & Picker ────────────────────────────────────────────
export async function listDriveFiles(queryText = '', mimeFilter = ''): Promise<WorkspaceDriveFile[]> {
  const parts = ['trashed = false'];
  if (queryText.trim()) {
    const safe = queryText.trim().replace(/'/g, "\\'");
    parts.push(`name contains '${safe}'`);
  }
  if (mimeFilter) {
    parts.push(`mimeType = '${mimeFilter}'`);
  }
  const q = encodeURIComponent(parts.join(' and '));
  const data = await wsFetch<{ files?: WorkspaceDriveFile[] }>(
    `https://www.googleapis.com/drive/v3/files?pageSize=20&fields=files(id,name,mimeType,modifiedTime,webViewLink)&orderBy=modifiedTime%20desc&q=${q}`,
  );
  return data.files ?? [];
}

export async function createDriveTextFile(name: string, content: string): Promise<WorkspaceDriveFile> {
  const boundary = '-------infinitycalc_boundary';
  const metadata = JSON.stringify({ name, mimeType: 'text/plain' });
  const body =
    `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${metadata}\r\n` +
    `--${boundary}\r\nContent-Type: text/plain; charset=UTF-8\r\n\r\n${content}\r\n` +
    `--${boundary}--`;
  return wsFetch<WorkspaceDriveFile>(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id,name,mimeType,webViewLink',
    {
      method: 'POST',
      headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
      body,
    },
  );
}

export async function deleteDriveFile(fileId: string): Promise<void> {
  await wsFetch<Record<string, never>>(`https://www.googleapis.com/drive/v3/files/${encodeURIComponent(fileId)}`, {
    method: 'DELETE',
  });
}

// ── Google Docs ──────────────────────────────────────────────────────
export async function createCalcDoc(title: string, summaryText: string): Promise<{ id: string; url: string }> {
  const doc = await wsFetch<{ documentId: string }>('https://docs.googleapis.com/v1/documents', {
    method: 'POST',
    body: JSON.stringify({ title }),
  });
  await wsFetch(`https://docs.googleapis.com/v1/documents/${doc.documentId}:batchUpdate`, {
    method: 'POST',
    body: JSON.stringify({
      requests: [{ insertText: { location: { index: 1 }, text: summaryText } }],
    }),
  });
  return {
    id: doc.documentId,
    url: `https://docs.google.com/document/d/${doc.documentId}/edit`,
  };
}

// ── Google Sheets ────────────────────────────────────────────────────
export async function createCalcSpreadsheet(
  title: string,
  rows: string[][],
): Promise<{ id: string; url: string }> {
  const sheet = await wsFetch<{ spreadsheetId: string; spreadsheetUrl: string }>(
    'https://sheets.googleapis.com/v4/spreadsheets',
    {
      method: 'POST',
      body: JSON.stringify({ properties: { title } }),
    },
  );
  if (rows.length > 0) {
    await wsFetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${sheet.spreadsheetId}/values/A1:append?valueInputOption=USER_ENTERED`,
      {
        method: 'POST',
        body: JSON.stringify({ values: rows }),
      },
    );
  }
  return { id: sheet.spreadsheetId, url: sheet.spreadsheetUrl };
}

// ── Google Slides ────────────────────────────────────────────────────
export async function createCalcPresentation(
  title: string,
): Promise<{ id: string; url: string }> {
  const pres = await wsFetch<{ presentationId: string }>(
    'https://slides.googleapis.com/v1/presentations',
    {
      method: 'POST',
      body: JSON.stringify({ title }),
    },
  );
  return {
    id: pres.presentationId,
    url: `https://docs.google.com/presentation/d/${pres.presentationId}/edit`,
  };
}

// ── Google Forms ─────────────────────────────────────────────────────
export async function createMathForm(title: string): Promise<{ id: string; url: string }> {
  const form = await wsFetch<{ formId: string; responderUri?: string }>(
    'https://forms.googleapis.com/v1/forms',
    {
      method: 'POST',
      body: JSON.stringify({ info: { title } }),
    },
  );
  return {
    id: form.formId,
    url: form.responderUri || `https://docs.google.com/forms/d/${form.formId}/edit`,
  };
}

// ── Gmail ────────────────────────────────────────────────────────────
export async function listGmailMessages(): Promise<WorkspaceGmailItem[]> {
  const list = await wsFetch<{ messages?: Array<{ id: string }> }>(
    'https://gmail.googleapis.com/gmail/v1/users/me/messages?maxResults=10',
  );
  const items = list.messages ?? [];
  const results = await Promise.all(
    items.slice(0, 8).map(async (m) => {
      const msg = await wsFetch<{
        id: string;
        snippet?: string;
        payload?: { headers?: Array<{ name: string; value: string }> };
      }>(
        `https://gmail.googleapis.com/gmail/v1/users/me/messages/${encodeURIComponent(m.id)}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`,
      );
      const getH = (name: string) =>
        msg.payload?.headers?.find((h) => h.name.toLowerCase() === name.toLowerCase())?.value || '';
      return {
        id: msg.id,
        subject: getH('Subject') || '(No subject)',
        from: getH('From') || 'Unknown sender',
        date: getH('Date') || '',
        snippet: msg.snippet || '',
      };
    }),
  );
  return results;
}

export async function sendGmailMessage(to: string, subject: string, bodyText: string): Promise<{ id: string }> {
  const rfc = [
    `To: ${to}`,
    `Subject: ${subject}`,
    'MIME-Version: 1.0',
    'Content-Type: text/plain; charset=UTF-8',
    '',
    bodyText,
  ].join('\r\n');
  const raw = btoa(unescape(encodeURIComponent(rfc)))
    .replace(/\+/g, '-')
    .replace(/\//g, '_')
    .replace(/=+$/, '');
  return wsFetch<{ id: string }>('https://gmail.googleapis.com/gmail/v1/users/me/messages/send', {
    method: 'POST',
    body: JSON.stringify({ raw }),
  });
}

// ── Google Calendar ──────────────────────────────────────────────────
export async function listCalendarEvents(): Promise<WorkspaceCalendarEvent[]> {
  const timeMin = encodeURIComponent(new Date().toISOString());
  const data = await wsFetch<{
    items?: Array<{
      id: string;
      summary?: string;
      start?: { dateTime?: string; date?: string };
      htmlLink?: string;
    }>;
  }>(
    `https://www.googleapis.com/calendar/v3/calendars/primary/events?maxResults=12&singleEvents=true&orderBy=startTime&timeMin=${timeMin}`,
  );
  return (data.items ?? []).map((ev) => ({
    id: ev.id,
    summary: ev.summary || '(Untitled event)',
    start: ev.start?.dateTime || ev.start?.date || '',
    htmlLink: ev.htmlLink,
  }));
}

export async function createCalendarEvent(
  summary: string,
  description: string,
  startIso: string,
  durationMinutes = 45,
): Promise<WorkspaceCalendarEvent> {
  const startMs = new Date(startIso).getTime();
  const endIso = new Date((Number.isFinite(startMs) ? startMs : Date.now()) + durationMinutes * 60_000).toISOString();
  const created = await wsFetch<{
    id: string;
    summary?: string;
    start?: { dateTime?: string };
    htmlLink?: string;
  }>('https://www.googleapis.com/calendar/v3/calendars/primary/events', {
    method: 'POST',
    body: JSON.stringify({
      summary,
      description,
      start: { dateTime: new Date(Number.isFinite(startMs) ? startMs : Date.now()).toISOString() },
      end: { dateTime: endIso },
    }),
  });
  return {
    id: created.id,
    summary: created.summary || summary,
    start: created.start?.dateTime || startIso,
    htmlLink: created.htmlLink,
  };
}

// ── Google Tasks ─────────────────────────────────────────────────────
export async function listTaskItems(): Promise<WorkspaceTaskItem[]> {
  const data = await wsFetch<{ items?: WorkspaceTaskItem[] }>(
    'https://tasks.googleapis.com/tasks/v1/lists/@default/tasks?maxResults=20',
  );
  return data.items ?? [];
}

export async function createTaskItem(title: string, notes: string): Promise<WorkspaceTaskItem> {
  return wsFetch<WorkspaceTaskItem>('https://tasks.googleapis.com/tasks/v1/lists/@default/tasks', {
    method: 'POST',
    body: JSON.stringify({ title, notes }),
  });
}

// ── Google Chat ──────────────────────────────────────────────────────
export async function listChatSpaces(): Promise<WorkspaceChatSpace[]> {
  const data = await wsFetch<{ spaces?: WorkspaceChatSpace[] }>(
    'https://chat.googleapis.com/v1/spaces?pageSize=20',
  );
  return data.spaces ?? [];
}

export async function postChatMessage(spaceName: string, text: string): Promise<{ name?: string }> {
  return wsFetch<{ name?: string }>(`https://chat.googleapis.com/v1/${spaceName}/messages`, {
    method: 'POST',
    body: JSON.stringify({ text }),
  });
}

// ── Google Meet ──────────────────────────────────────────────────────
export async function createMeetSpace(): Promise<{ meetingUri: string; name: string }> {
  return wsFetch<{ meetingUri: string; name: string }>('https://meet.googleapis.com/v2/spaces', {
    method: 'POST',
    body: JSON.stringify({}),
  });
}

// ── Contacts (People API) ────────────────────────────────────────────
export async function listContacts(): Promise<WorkspaceContact[]> {
  const data = await wsFetch<{
    connections?: Array<{
      resourceName: string;
      names?: Array<{ displayName?: string }>;
      emailAddresses?: Array<{ value?: string }>;
    }>;
  }>('https://people.googleapis.com/v1/people/me/connections?personFields=names,emailAddresses&pageSize=25');
  return (data.connections ?? []).map((c) => ({
    resourceName: c.resourceName,
    name: c.names?.[0]?.displayName || 'Unnamed Contact',
    email: c.emailAddresses?.[0]?.value || '',
  }));
}

// ── Google Classroom ─────────────────────────────────────────────────
export async function listClassroomCourses(): Promise<WorkspaceCourse[]> {
  const data = await wsFetch<{ courses?: WorkspaceCourse[] }>(
    'https://classroom.googleapis.com/v1/courses?pageSize=20',
  );
  return data.courses ?? [];
}

// ── Cloud SQL backend helpers (Firebase ID token Bearer auth) ────────
async function authBackendFetch(url: string, init: RequestInit = {}): Promise<Response> {
  const user = auth.currentUser;
  if (!user) throw new Error('Sign in required.');
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (init.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(url, { ...init, headers });
}

export async function recordWorkspaceExport(payload: {
  service: string;
  actionType: string;
  title: string;
  externalUrl?: string;
}): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await authBackendFetch('/api/account/workspace-exports', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  } catch {
    // Non-fatal background record
  }
}

export async function fetchWorkspaceExports(): Promise<WorkspaceExportLogItem[]> {
  if (!auth.currentUser) return [];
  try {
    const res = await authBackendFetch('/api/account/workspace-exports');
    if (!res.ok) return [];
    const data = (await res.json()) as { exports?: WorkspaceExportLogItem[] };
    return data.exports ?? [];
  } catch {
    return [];
  }
}

export async function syncCalcToSql(entry: {
  id: string;
  expression: string;
  previewStart: string;
  totalDigits: number;
  elapsedMs: number;
  method: string;
  pinned?: boolean;
}): Promise<void> {
  if (!auth.currentUser) return;
  try {
    await authBackendFetch('/api/account/calculations', {
      method: 'POST',
      body: JSON.stringify({
        clientId: entry.id,
        expression: entry.expression,
        previewDigits: entry.previewStart,
        totalDigits: entry.totalDigits,
        elapsedMs: entry.elapsedMs,
        method: entry.method,
        pinned: Boolean(entry.pinned),
      }),
    });
  } catch {
    // Non-fatal background sync
  }
}
