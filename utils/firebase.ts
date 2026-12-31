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

const CLOUD_READ_TIMEOUT_MS = 4000;

const isBrowserOffline = (): boolean =>
  typeof navigator !== 'undefined' && navigator.onLine === false;

const withTimeout = <T,>(promise: Promise<T>, ms = CLOUD_READ_TIMEOUT_MS): Promise<T> =>
  new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('Cloud request timed out')), ms);
    promise.then(
      (val) => {
        clearTimeout(timer);
        resolve(val);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      }
    );
  });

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
  if (isBrowserOffline()) {
    return { ok: false, error: 'offline' };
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
  if (isBrowserOffline()) {
    return { ok: false, data: null, error: 'offline' };
  }
  try {
    const snap = await withTimeout(getDoc(doc(db, 'users', userId)));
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
  if (!userId || userId === 'local-operator' || isBrowserOffline()) return;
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
  if (!userId || userId === 'local-operator' || isBrowserOffline()) return null;
  try {
    const snap = await withTimeout(getDoc(doc(db, 'users', userId)));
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

export interface PlannerCloudState {
  name?: string;
  planDate?: string;
  plan?: any[];
  planByDate?: Record<string, any[]>;
  theList?: any[];
  lifeWheel?: any[];
  top3?: any[];
  water?: number;
  waterGoal?: number;
  sleepHours?: number;
  sleepHistory?: number[];
  moveMins?: number;
  moveGoal?: number;
  moveHistory?: number[];
  habits?: any[];
  readingTitle?: string;
  readingPages?: number;
  readingGoal?: number;
  oneLine?: string;
  updatedAt: number;
  [key: string]: unknown;
}

export interface PlannerCloudSyncData {
  plannerState?: PlannerCloudState;
  plannerStreakDays?: Record<string, boolean>;
}

export const savePlannerSyncToCloud = async (
  userId: string,
  payload: PlannerCloudSyncData
): Promise<void> => {
  if (!userId || userId === 'local-operator' || isBrowserOffline()) return;
  try {
    await setDoc(
      doc(db, 'users', userId),
      stripUndefined(payload),
      { merge: true }
    );
    emitSyncStatus(true);
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Planner sync failed:', message);
    emitSyncStatus(false, message);
  }
};

/** Returns `null` on read error so callers never overwrite cloud with local defaults. */
export const loadPlannerSyncFromCloud = async (
  userId: string
): Promise<PlannerCloudSyncData | null> => {
  if (!userId || userId === 'local-operator' || isBrowserOffline()) return null;
  try {
    const snap = await withTimeout(getDoc(doc(db, 'users', userId)));
    emitSyncStatus(true);
    if (!snap.exists()) return {};
    const data = snap.data() as PlannerCloudSyncData;
    return {
      plannerState:
        data.plannerState && typeof data.plannerState === 'object'
          ? (data.plannerState as PlannerCloudState)
          : undefined,
      plannerStreakDays:
        data.plannerStreakDays && typeof data.plannerStreakDays === 'object'
          ? (data.plannerStreakDays as Record<string, boolean>)
          : undefined,
    };
  } catch (err: any) {
    const message = err?.message || String(err);
    console.warn('[Firebase] Planner cloud load failed:', message);
    emitSyncStatus(false, message);
    return null;
  }
};

const hasRealPlannerData = (state: any): boolean => {
  if (!state || typeof state !== 'object') return false;
  if (Array.isArray(state.plan) && state.plan.length > 0) return true;
  if (Array.isArray(state.theList) && state.theList.length > 0) return true;
  if (
    state.planByDate &&
    typeof state.planByDate === 'object' &&
    Object.values(state.planByDate).some((arr) => Array.isArray(arr) && arr.length > 0)
  ) {
    return true;
  }
  if (typeof state.oneLine === 'string' && state.oneLine.trim().length > 0) return true;
  if (typeof state.readingTitle === 'string' && state.readingTitle.trim().length > 0) return true;
  if (typeof state.name === 'string' && state.name.trim().length > 0) return true;
  if (
    (Number(state.water) || 0) > 0 ||
    (Number(state.sleepHours) || 0) > 0 ||
    (Number(state.moveMins) || 0) > 0 ||
    (Number(state.readingPages) || 0) > 0
  ) {
    return true;
  }
  if (
    Array.isArray(state.lifeWheel) &&
    state.lifeWheel.some((a: any) => a && typeof a.score === 'number' && a.score !== 5 && a.score !== 0)
  ) {
    return true;
  }
  return false;
};

const mergePlanByDateMaps = (
  primary: Record<string, any[]> | undefined,
  secondary: Record<string, any[]> | undefined
): { merged: Record<string, any[]> | undefined; secondaryAdded: boolean } => {
  const hasPrimary = primary && typeof primary === 'object';
  const hasSecondary = secondary && typeof secondary === 'object';
  if (!hasPrimary && !hasSecondary) return { merged: undefined, secondaryAdded: false };

  const allDates = new Set<string>([
    ...Object.keys(hasPrimary ? primary! : {}),
    ...Object.keys(hasSecondary ? secondary! : {}),
  ]);
  const merged: Record<string, any[]> = {};
  let secondaryAdded = false;

  for (const dateKey of allDates) {
    const pItems = Array.isArray(primary?.[dateKey]) ? primary![dateKey] : [];
    const sItems = Array.isArray(secondary?.[dateKey]) ? secondary![dateKey] : [];
    if (pItems.length === 0 && sItems.length === 0) continue;
    const seen = new Set<string>();
    const out: any[] = [];
    for (const item of pItems) {
      if (!item) continue;
      const k = `${String(item.title || '').toLowerCase()}|${String(item.time || '').toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
      }
    }
    for (const item of sItems) {
      if (!item) continue;
      const k = `${String(item.title || '').toLowerCase()}|${String(item.time || '').toLowerCase()}`;
      if (!seen.has(k)) {
        seen.add(k);
        out.push(item);
        secondaryAdded = true;
      }
    }
    merged[dateKey] = out;
  }

  return { merged: Object.keys(merged).length > 0 ? merged : undefined, secondaryAdded };
};

export interface PlannerMergeResult {
  mergedState: PlannerCloudState | null;
  mergedStreakDays: Record<string, boolean>;
  shouldHydrateState: boolean;
  shouldHydrateStreak: boolean;
  shouldPushState: boolean;
  shouldPushStreak: boolean;
}

/** Non-destructively merges local and cloud Planner state and streak dots. */
export const mergePlannerSyncData = (
  localState: Partial<PlannerCloudState> | null | undefined,
  cloudState: Partial<PlannerCloudState> | null | undefined,
  localStreak: Record<string, boolean> | null | undefined,
  cloudStreak: Record<string, boolean> | null | undefined
): PlannerMergeResult => {
  // Union streak dots so earned days are never lost
  const safeLocalStreak = localStreak && typeof localStreak === 'object' ? localStreak : {};
  const safeCloudStreak = cloudStreak && typeof cloudStreak === 'object' ? cloudStreak : {};
  const mergedStreakDays: Record<string, boolean> = { ...safeCloudStreak };
  let shouldPushStreak = false;
  let shouldHydrateStreak = false;

  for (const [day, val] of Object.entries(safeCloudStreak)) {
    if (val && !safeLocalStreak[day]) shouldHydrateStreak = true;
  }
  for (const [day, val] of Object.entries(safeLocalStreak)) {
    if (val && !mergedStreakDays[day]) {
      mergedStreakDays[day] = true;
      shouldPushStreak = true;
    }
  }

  const localHasData = hasRealPlannerData(localState);
  const cloudHasData = hasRealPlannerData(cloudState);

  if (!localHasData && !cloudHasData) {
    return {
      mergedState: null,
      mergedStreakDays,
      shouldHydrateState: false,
      shouldHydrateStreak,
      shouldPushState: false,
      shouldPushStreak,
    };
  }

  if (localHasData && !cloudHasData) {
    const updatedAt = Number(localState?.updatedAt) || Date.now();
    return {
      mergedState: { ...(localState as PlannerCloudState), updatedAt },
      mergedStreakDays,
      shouldHydrateState: false,
      shouldHydrateStreak,
      shouldPushState: true,
      shouldPushStreak,
    };
  }

  if (!localHasData && cloudHasData) {
    const updatedAt = Number(cloudState?.updatedAt) || Date.now();
    return {
      mergedState: { ...(cloudState as PlannerCloudState), updatedAt },
      mergedStreakDays,
      shouldHydrateState: true,
      shouldHydrateStreak,
      shouldPushState: false,
      shouldPushStreak,
    };
  }

  // Both sides have real data — pick newer by updatedAt and union planByDate keys
  const localTs = Number(localState?.updatedAt) || 0;
  const cloudTs = Number(cloudState?.updatedAt) || 0;
  const localIsNewer = localTs > cloudTs;

  const primary = (localIsNewer ? localState : cloudState) as PlannerCloudState;
  const secondary = (localIsNewer ? cloudState : localState) as PlannerCloudState;
  const { merged: mergedPlanByDate, secondaryAdded } = mergePlanByDateMaps(
    primary.planByDate,
    secondary.planByDate
  );

  const mergedState: PlannerCloudState = {
    ...primary,
    ...(mergedPlanByDate ? { planByDate: mergedPlanByDate } : {}),
    updatedAt: Math.max(localTs, cloudTs) || Date.now(),
  };

  return {
    mergedState,
    mergedStreakDays,
    shouldHydrateState: !localIsNewer || secondaryAdded,
    shouldHydrateStreak,
    shouldPushState: localIsNewer || secondaryAdded,
    shouldPushStreak,
  };
};
