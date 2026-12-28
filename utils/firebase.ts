import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import { doc, getDoc, getFirestore, setDoc } from 'firebase/firestore';
import { User, UserStats } from '../types';

const firebaseConfig = {
  apiKey: import.meta.env.VITE_FIREBASE_API_KEY || 'AIzaSyDlflbltX1vQ9IKAtzrNkBE1F0wR5j6434',
  authDomain: import.meta.env.VITE_FIREBASE_AUTH_DOMAIN || 'arc1-1b970.firebaseapp.com',
  projectId: import.meta.env.VITE_FIREBASE_PROJECT_ID || 'arc1-1b970',
  storageBucket: import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'arc1-1b970.firebasestorage.app',
  messagingSenderId: import.meta.env.VITE_FIREBASE_MESSAGING_SENDER_ID || '434045112781',
  appId: import.meta.env.VITE_FIREBASE_APP_ID || '1:434045112781:web:8225646184fa67fe003484',
};

const app = getApps().length > 0 ? getApps()[0] : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: 'select_account' });

/** Recursively strips `undefined` values so Firestore `setDoc` never rejects a write. */
export const stripUndefined = <T,>(value: T): T => {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefined(item)) as unknown as T;
  }
  if (value && typeof value === 'object' && Object.getPrototypeOf(value) === Object.prototype) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (v !== undefined) {
        out[k] = stripUndefined(v);
      }
    }
    return out as T;
  }
  return value;
};

const emitSyncStatus = (ok: boolean, error?: string) => {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(
    new CustomEvent(ok ? 'zenith-cloud-sync-ok' : 'zenith-cloud-sync-error', {
      detail: error || '',
    })
  );
};

export const signInWithGoogle = async (): Promise<User> => {
  const result = await signInWithPopup(auth, googleProvider);
  const fbUser = result.user;
  return {
    id: fbUser.uid,
    name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Operator',
    email: fbUser.email || '',
    avatar: fbUser.photoURL || '',
  };
};

export const signOutFirebase = async (): Promise<void> => {
  await signOut(auth);
};

export const saveUserStatsToCloud = async (
  userId: string,
  stats: UserStats
): Promise<{ ok: boolean; error?: string }> => {
  if (!userId || userId === 'local-operator') {
    return { ok: false, error: 'Not signed in to a cloud account.' };
  }
  try {
    const payload = stripUndefined({ ...stats, updatedAt: Date.now() });
    await setDoc(doc(db, 'users', userId), payload, { merge: true });
    emitSyncStatus(true);
    return { ok: true };
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Cloud sync failed:', message);
    emitSyncStatus(false, message);
    return { ok: false, error: message };
  }
};

export interface CloudStatsResult {
  ok: boolean;
  data: Partial<UserStats> | null;
  error?: string;
}

export const loadUserStatsResult = async (userId: string): Promise<CloudStatsResult> => {
  if (!userId || userId === 'local-operator') {
    return { ok: false, data: null, error: 'Not signed in to a cloud account.' };
  }
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    emitSyncStatus(true);
    return { ok: true, data: snap.exists() ? (snap.data() as Partial<UserStats>) : null };
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Cloud load failed:', message);
    emitSyncStatus(false, message);
    return { ok: false, data: null, error: message };
  }
};

export const loadUserStatsFromCloud = async (userId: string): Promise<Partial<UserStats> | null> => {
  const res = await loadUserStatsResult(userId);
  return res.data;
};

export interface GuardianCloudSyncData {
  sharedDistractionPool?: {
    date: string;
    usedSeconds: number;
    updatedAt?: number;
  };
  ytUsualOverrides?: string[];
}

export const saveGuardianSyncToCloud = async (
  userId: string,
  payload: GuardianCloudSyncData
): Promise<void> => {
  if (!userId || userId === 'local-operator') return;
  try {
    await setDoc(
      doc(db, 'users', userId),
      stripUndefined({ ...payload, updatedAt: Date.now() }),
      { merge: true }
    );
    emitSyncStatus(true);
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Guardian sync failed:', message);
    emitSyncStatus(false, message);
  }
};

export const loadGuardianSyncFromCloud = async (
  userId: string
): Promise<GuardianCloudSyncData | null> => {
  if (!userId || userId === 'local-operator') return null;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    if (!snap.exists()) return null;
    const data = snap.data() as GuardianCloudSyncData;
    return {
      sharedDistractionPool: data.sharedDistractionPool,
      ytUsualOverrides: Array.isArray(data.ytUsualOverrides) ? data.ytUsualOverrides : undefined,
    };
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Guardian cloud load failed:', message);
    emitSyncStatus(false, message);
    return null;
  }
};
