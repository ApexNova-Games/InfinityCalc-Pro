import { initializeApp, getApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getFirestore,
  limit,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';
import type { AppSettings, HistoryEntry } from './types';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
// Pass explicit firestoreDatabaseId from firebase-applet-config.json (never rely on '(default)')
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth(app);
export const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: Array<{
      providerId?: string | null;
      email?: string | null;
    }>;
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null,
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection(): Promise<void> {
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}

if (typeof window !== 'undefined') {
  void testConnection();
}

export function subscribeAuth(cb: (user: User | null) => void): () => void {
  return onAuthStateChanged(auth, cb);
}

export async function signInWithGoogle(): Promise<User> {
  const cred = await signInWithPopup(auth, googleProvider);
  return cred.user;
}

export async function signOutUser(): Promise<void> {
  await signOut(auth);
}

function safeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_\-]/g, '_').slice(0, 120);
  return cleaned || `item_${Date.now()}`;
}

function clampStr(val: string, max: number, fallback = ''): string {
  const trimmed = String(val ?? '').trim();
  const out = trimmed.slice(0, max);
  return out || fallback;
}

function safeHttpsUrl(raw: string | null | undefined): string {
  const v = (raw || '').trim();
  return v.startsWith('https://') ? v.slice(0, 500) : '';
}

function sanitizeSlug(raw: string, fallback: string): string {
  const cleaned = raw.toLowerCase().replace(/[^a-z0-9\-]/g, '').slice(0, 32);
  return cleaned || fallback;
}

function sanitizeHex(raw: string): string {
  const v = (raw || '').trim();
  return /^#[0-9a-fA-F]{3,8}$/.test(v) ? v : '';
}

export interface CloudUserData {
  profile: {
    displayName: string;
    statusBio: string;
    photoUrl: string;
  } | null;
  preferences: Partial<AppSettings> & {
    wallpaper?: string;
    wallpaperDim?: number;
    surfaceBlur?: number;
    iconId?: string;
    keyShape?: string;
    accentOverride?: string;
    fontStyle?: string;
    keyDensity?: string;
    soundPack?: string;
  } | null;
  history: HistoryEntry[];
}

export async function ensureUserProfile(user: User, settings: AppSettings): Promise<void> {
  if (!user.emailVerified || !user.email) return;
  const uid = safeId(user.uid);
  const path = `users/${uid}/private/profile`;
  const ref = doc(db, 'users', uid, 'private', 'profile');
  try {
    const snap = await getDoc(ref);
    const displayName = clampStr(
      user.displayName || settings.personalization.displayName || 'Calculator User',
      60,
      'Calculator User',
    );
    const statusBio = clampStr(settings.personalization.statusBio, 120, '');
    const photoUrl = safeHttpsUrl(user.photoURL);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        email: user.email.slice(0, 180),
        displayName,
        statusBio,
        photoUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        displayName,
        statusBio,
        photoUrl,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function syncPreferencesToCloud(user: User, settings: AppSettings): Promise<void> {
  if (!user.emailVerified) return;
  const uid = safeId(user.uid);
  const path = `users/${uid}/private/preferences`;
  const ref = doc(db, 'users', uid, 'private', 'preferences');
  const p = settings.personalization;
  const allowedThemes = new Set(['obsidian', 'daylight', 'gold', 'matrix', 'casio']);
  const allowedShapes = new Set(['rounded', 'pill', 'terminal', 'glass']);
  const allowedFonts = new Set(['modern', 'technical', 'editorial', 'compact']);
  const allowedDensities = new Set(['cozy', 'balanced', 'compact']);
  const allowedSounds = new Set(['soft', 'silent', 'mechanical', 'casio', 'bubble']);

  const payloadFields = {
    theme: allowedThemes.has(settings.theme) ? settings.theme : 'obsidian',
    angleMode: settings.angleMode === 'DEG' ? 'deg' : 'rad',
    precision: Math.max(10, Math.min(10000, Number(settings.precision) || 100)),
    muted: Boolean(settings.muted),
    haptics: Boolean(settings.haptics ?? true),
    wallpaper: sanitizeSlug(p.wallpaper, 'solid'),
    wallpaperDim: Math.max(0, Math.min(100, Number(p.wallpaperDim) || 45)),
    surfaceBlur: Math.max(0, Math.min(32, Number(p.surfaceBlur) || 10)),
    iconId: sanitizeSlug(p.iconId, 'classic'),
    keyShape: allowedShapes.has(p.keyShape) ? p.keyShape : 'rounded',
    accentOverride: sanitizeHex(p.accentOverride),
    fontStyle: allowedFonts.has(p.fontStyle) ? p.fontStyle : 'modern',
    keyDensity: allowedDensities.has(p.keyDensity) ? p.keyDensity : 'balanced',
    soundPack: allowedSounds.has(p.soundPack) ? p.soundPack : 'soft',
  };

  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        ...payloadFields,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        ...payloadFields,
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function saveCalculationToCloud(user: User, entry: HistoryEntry): Promise<void> {
  if (!user.emailVerified) return;
  const uid = safeId(user.uid);
  const entryId = safeId(entry.id);
  const path = `users/${uid}/history/${entryId}`;
  const ref = doc(db, 'users', uid, 'history', entryId);
  try {
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        ownerId: user.uid,
        expression: clampStr(entry.expression, 240, '0'),
        previewDigits: clampStr(entry.previewStart, 240, '0'),
        totalDigits: Math.max(0, Number(entry.totalDigits) || 0),
        elapsedMs: Math.max(0, Number(entry.elapsedMs) || 0),
        pinned: Boolean(entry.pinned),
        isExact: !/sci|approx|tower/i.test(String(entry.method || '')),
        engineUsed: clampStr(entry.method || 'BigInt', 40, 'BigInt'),
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        pinned: Boolean(entry.pinned),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function loadCloudAccountData(user: User): Promise<CloudUserData> {
  if (!user.emailVerified) {
    return { profile: null, preferences: null, history: [] };
  }
  const uid = safeId(user.uid);
  let profile: CloudUserData['profile'] = null;
  let preferences: CloudUserData['preferences'] = null;
  const history: HistoryEntry[] = [];

  try {
    const profSnap = await getDoc(doc(db, 'users', uid, 'private', 'profile'));
    if (profSnap.exists()) {
      const d = profSnap.data();
      profile = {
        displayName: String(d.displayName || ''),
        statusBio: String(d.statusBio || ''),
        photoUrl: String(d.photoUrl || ''),
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/profile`);
  }

  try {
    const prefSnap = await getDoc(doc(db, 'users', uid, 'private', 'preferences'));
    if (prefSnap.exists()) {
      const d = prefSnap.data();
      preferences = {
        theme: d.theme,
        angleMode: d.angleMode === 'deg' ? 'DEG' : d.angleMode === 'rad' ? 'RAD' : undefined,
        precision: typeof d.precision === 'number' ? d.precision : undefined,
        muted: typeof d.muted === 'boolean' ? d.muted : undefined,
        haptics: typeof d.haptics === 'boolean' ? d.haptics : undefined,
        wallpaper: d.wallpaper,
        wallpaperDim: typeof d.wallpaperDim === 'number' ? d.wallpaperDim : undefined,
        surfaceBlur: typeof d.surfaceBlur === 'number' ? d.surfaceBlur : undefined,
        iconId: d.iconId,
        keyShape: d.keyShape,
        accentOverride: d.accentOverride,
        fontStyle: d.fontStyle,
        keyDensity: d.keyDensity,
        soundPack: d.soundPack,
      };
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `users/${uid}/private/preferences`);
  }

  const historyPath = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    const snap = await getDocs(q);
    for (const d of snap.docs) {
      const x = d.data();
      const ts = x.createdAt?.toMillis?.() ?? Date.now();
      history.push({
        id: d.id,
        expression: String(x.expression || ''),
        previewStart: String(x.previewDigits || '').slice(0, 64),
        totalDigits: Number(x.totalDigits) || 0,
        elapsedMs: Number(x.elapsedMs) || 0,
        pinned: Boolean(x.pinned),
        method: String(x.engineUsed || 'BigInt'),
        exponentEstimate: Math.max(0, (Number(x.totalDigits) || 1) - 1),
        timestamp: ts,
      });
    }
    history.sort((a, b) => Number(Boolean(b.pinned)) - Number(Boolean(a.pinned)) || b.timestamp - a.timestamp);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, historyPath);
  }

  return { profile, preferences, history };
}

export async function deleteCloudAccountData(user: User): Promise<void> {
  if (!user.emailVerified) return;
  const uid = safeId(user.uid);
  const historyPath = `users/${uid}/history`;
  try {
    const q = query(
      collection(db, 'users', uid, 'history'),
      where('ownerId', '==', user.uid),
      limit(50),
    );
    const snap = await getDocs(q);
    if (!snap.empty) {
      const batch = writeBatch(db);
      for (const docSnap of snap.docs) batch.delete(docSnap.ref);
      await batch.commit();
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, historyPath);
  }

  try {
    await deleteDoc(doc(db, 'users', uid, 'private', 'profile'));
    await deleteDoc(doc(db, 'users', uid, 'private', 'preferences'));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, `users/${uid}/private`);
  }
}
