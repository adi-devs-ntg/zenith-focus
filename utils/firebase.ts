import { initializeApp, getApps } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  signInWithCredential,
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

const mapFirebaseUser = (fbUser: { uid: string; displayName: string | null; email: string | null; photoURL: string | null }): User => ({
  id: fbUser.uid,
  name: fbUser.displayName || fbUser.email?.split('@')[0] || 'Operator',
  email: fbUser.email || '',
  avatar: fbUser.photoURL || '',
});

export const signInWithGoogleCredential = async (idToken?: string, accessToken?: string): Promise<User> => {
  const credential = GoogleAuthProvider.credential(idToken || null, accessToken || null);
  const result = await signInWithCredential(auth, credential);
  return mapFirebaseUser(result.user);
};

export const signInWithGoogle = async (): Promise<User> => {
  if (typeof window !== 'undefined' && window.electronAPI?.googleSignInBrowser) {
    const authRes = await window.electronAPI.googleSignInBrowser({
      apiKey: firebaseConfig.apiKey,
      authDomain: firebaseConfig.authDomain,
      projectId: firebaseConfig.projectId,
      storageBucket: firebaseConfig.storageBucket,
      messagingSenderId: firebaseConfig.messagingSenderId,
      appId: firebaseConfig.appId,
    });
    if (!authRes?.success) {
      const err: any = new Error(authRes?.error || 'Google sign-in was cancelled.');
      if (authRes?.cancelled) err.code = 'auth/popup-closed-by-user';
      throw err;
    }
    return signInWithGoogleCredential(authRes.idToken, authRes.accessToken);
  }

  const result = await signInWithPopup(auth, googleProvider);
  return mapFirebaseUser(result.user);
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

export interface ProtocolHistoryEntry {
  protocolsDone: number;
  protocolsTotal: number;
  body?: number;
  mind?: number;
  family?: number;
  bodyTotal?: number;
  mindTotal?: number;
  familyTotal?: number;
}

const getLocalCalendarDate = (d: Date = new Date()): string => {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const LIFE_WHEEL_KEYWORDS = {
  body: ['workout', 'body', 'gym', 'run', 'exercise'],
  mind: ['meditat', 'mind', 'breath'],
  family: ['family'],
};

const countKeywordMatches = (plan: any[], theList: any[], keywords: string[]) => {
  const matching = [
    ...theList.filter((t) => keywords.some((k) => String(t?.text || '').toLowerCase().includes(k))),
    ...plan.filter((p) =>
      keywords.some(
        (k) =>
          String(p?.title || '').toLowerCase().includes(k) ||
          String(p?.meta || '').toLowerCase().includes(k)
      )
    ),
  ];
  return {
    done: matching.filter((m) => Boolean(m?.done)).length,
    total: matching.length,
  };
};

export const buildProtocolHistorySnapshot = (
  plan: any[] = [],
  theList: any[] = []
): ProtocolHistoryEntry => {
  const safePlan = Array.isArray(plan) ? plan : [];
  const safeList = Array.isArray(theList) ? theList : [];
  const body = countKeywordMatches(safePlan, safeList, LIFE_WHEEL_KEYWORDS.body);
  const mind = countKeywordMatches(safePlan, safeList, LIFE_WHEEL_KEYWORDS.mind);
  const family = countKeywordMatches(safePlan, safeList, LIFE_WHEEL_KEYWORDS.family);
  return {
    protocolsDone: safeList.filter((i) => Boolean(i?.done)).length,
    protocolsTotal: safeList.length,
    body: body.done,
    bodyTotal: body.total,
    mind: mind.done,
    mindTotal: mind.total,
    family: family.done,
    familyTotal: family.total,
  };
};

export const pruneProtocolHistory = (
  raw: Record<string, ProtocolHistoryEntry> | null | undefined,
  maxDays = 90
): Record<string, ProtocolHistoryEntry> => {
  if (!raw || typeof raw !== 'object') return {};
  const validKeys = Object.keys(raw)
    .filter((k) => /^\d{4}-\d{2}-\d{2}$/.test(k) && raw[k] && typeof raw[k] === 'object')
    .sort()
    .slice(-maxDays);
  const out: Record<string, ProtocolHistoryEntry> = {};
  for (const k of validKeys) {
    out[k] = raw[k];
  }
  return out;
};

const pickBestHistoryEntry = (
  a?: ProtocolHistoryEntry,
  b?: ProtocolHistoryEntry
): ProtocolHistoryEntry | undefined => {
  if (!a) return b;
  if (!b) return a;
  if ((b.protocolsDone || 0) !== (a.protocolsDone || 0)) {
    return (b.protocolsDone || 0) > (a.protocolsDone || 0) ? b : a;
  }
  const scoreA = (a.body || 0) + (a.mind || 0) + (a.family || 0);
  const scoreB = (b.body || 0) + (b.mind || 0) + (b.family || 0);
  if (scoreB !== scoreA) return scoreB > scoreA ? b : a;
  return (b.protocolsTotal || 0) > (a.protocolsTotal || 0) ? b : a;
};

const mergeProtocolHistoryMaps = (
  primary: Record<string, ProtocolHistoryEntry> | undefined,
  secondary: Record<string, ProtocolHistoryEntry> | undefined
): { merged: Record<string, ProtocolHistoryEntry> | undefined; secondaryAdded: boolean } => {
  const safePrimary = pruneProtocolHistory(primary);
  const safeSecondary = pruneProtocolHistory(secondary);
  const allDates = new Set<string>([...Object.keys(safePrimary), ...Object.keys(safeSecondary)]);
  if (allDates.size === 0) return { merged: undefined, secondaryAdded: false };

  const combined: Record<string, ProtocolHistoryEntry> = {};
  let secondaryAdded = false;
  for (const dateKey of allDates) {
    const pEntry = safePrimary[dateKey];
    const sEntry = safeSecondary[dateKey];
    const chosen = pickBestHistoryEntry(pEntry, sEntry);
    if (chosen) {
      combined[dateKey] = chosen;
      if (chosen === sEntry && JSON.stringify(pEntry) !== JSON.stringify(sEntry)) {
        secondaryAdded = true;
      }
    }
  }
  return { merged: pruneProtocolHistory(combined), secondaryAdded };
};

export interface PlannerCloudState {
  name?: string;
  planDate?: string;
  protocolsDate?: string;
  plan?: any[];
  planByDate?: Record<string, any[]>;
  theList?: any[];
  protocolHistory?: Record<string, ProtocolHistoryEntry>;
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
    state.protocolHistory &&
    typeof state.protocolHistory === 'object' &&
    Object.keys(state.protocolHistory).length > 0
  ) {
    return true;
  }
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

const rollPlannerStateToToday = (
  state: PlannerCloudState,
  today: string,
  extraHistory?: Record<string, ProtocolHistoryEntry>
): { rolled: PlannerCloudState; didRoll: boolean } => {
  const prevPlanDate = typeof state.planDate === 'string' ? state.planDate : undefined;
  const prevProtocolsDate = typeof state.protocolsDate === 'string' ? state.protocolsDate : prevPlanDate;
  const rawPlan = Array.isArray(state.plan) ? state.plan : [];
  const rawList = Array.isArray(state.theList) ? state.theList : [];
  const { merged: baseHist } = mergeProtocolHistoryMaps(state.protocolHistory, extraHistory);
  const nextHistory: Record<string, ProtocolHistoryEntry> = { ...(baseHist || {}) };

  const needsPlanRoll = Boolean(prevPlanDate && prevPlanDate !== today);
  const needsProtocolsRoll = Boolean(prevProtocolsDate && prevProtocolsDate !== today);

  if (!needsPlanRoll && !needsProtocolsRoll) {
    return {
      rolled: {
        ...state,
        planDate: today,
        protocolsDate: today,
        ...(Object.keys(nextHistory).length > 0 ? { protocolHistory: pruneProtocolHistory(nextHistory) } : {}),
      },
      didRoll: false,
    };
  }

  if (prevProtocolsDate && prevProtocolsDate !== today && (rawList.length > 0 || rawPlan.length > 0)) {
    const snap = buildProtocolHistorySnapshot(rawPlan, rawList);
    nextHistory[prevProtocolsDate] = pickBestHistoryEntry(nextHistory[prevProtocolsDate], snap) || snap;
  }

  const basePlan = needsPlanRoll
    ? rawPlan
        .filter((p: any) => p && (p.isRepeating || String(p.id || '').startsWith('onboard-plan-')))
        .map((p: any) => ({ ...p, done: false }))
    : rawPlan;
  const queuedForToday = Array.isArray(state.planByDate?.[today]) ? state.planByDate![today] : [];
  const seenKeys = new Set(
    basePlan.map((p: any) => `${String(p?.title || '').toLowerCase()}|${String(p?.time || '').toLowerCase()}`)
  );
  const mergedPlan = [
    ...basePlan,
    ...queuedForToday.filter(
      (p: any) => p && !seenKeys.has(`${String(p?.title || '').toLowerCase()}|${String(p?.time || '').toLowerCase()}`)
    ),
  ];
  const rolledList = needsProtocolsRoll
    ? rawList.map((item: any) => ({ ...item, done: false }))
    : rawList;

  if (mergedPlan.length > 0 || rolledList.length > 0) {
    const todaySnap = buildProtocolHistorySnapshot(mergedPlan, rolledList);
    nextHistory[today] = todaySnap;
  }

  return {
    rolled: {
      ...state,
      planDate: today,
      protocolsDate: today,
      plan: mergedPlan,
      theList: rolledList,
      ...(needsPlanRoll ? { water: 0, sleepHours: 0, moveMins: 0, readingPages: 0 } : {}),
      ...(Object.keys(nextHistory).length > 0 ? { protocolHistory: pruneProtocolHistory(nextHistory) } : {}),
    },
    didRoll: true,
  };
};

/** Non-destructively merges local and cloud Planner state and streak dots. */
export const mergePlannerSyncData = (
  localState: Partial<PlannerCloudState> | null | undefined,
  cloudState: Partial<PlannerCloudState> | null | undefined,
  localStreak: Record<string, boolean> | null | undefined,
  cloudStreak: Record<string, boolean> | null | undefined,
  todayOverride?: string
): PlannerMergeResult => {
  const today = todayOverride || getLocalCalendarDate();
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
    const { rolled, didRoll } = rollPlannerStateToToday(
      { ...(localState as PlannerCloudState), updatedAt },
      today
    );
    return {
      mergedState: rolled,
      mergedStreakDays,
      shouldHydrateState: didRoll,
      shouldHydrateStreak,
      shouldPushState: true,
      shouldPushStreak,
    };
  }

  if (!localHasData && cloudHasData) {
    const updatedAt = Number(cloudState?.updatedAt) || Date.now();
    const { rolled, didRoll } = rollPlannerStateToToday(
      { ...(cloudState as PlannerCloudState), updatedAt },
      today
    );
    return {
      mergedState: rolled,
      mergedStreakDays,
      shouldHydrateState: true,
      shouldHydrateStreak,
      shouldPushState: didRoll,
      shouldPushStreak,
    };
  }

  // Both sides have real data — never let a stale yesterday device overwrite today's fresh reset
  const localTs = Number(localState?.updatedAt) || 0;
  const cloudTs = Number(cloudState?.updatedAt) || 0;
  const localDay = String(localState?.protocolsDate || localState?.planDate || '');
  const cloudDay = String(cloudState?.protocolsDate || cloudState?.planDate || '');
  const localIsToday = localDay === today;
  const cloudIsToday = cloudDay === today;

  let primaryIsLocal: boolean;
  if (localIsToday && !cloudIsToday) {
    primaryIsLocal = true;
  } else if (cloudIsToday && !localIsToday) {
    primaryIsLocal = false;
  } else {
    primaryIsLocal = localTs > cloudTs;
  }

  const primary = (primaryIsLocal ? localState : cloudState) as PlannerCloudState;
  const secondary = (primaryIsLocal ? cloudState : localState) as PlannerCloudState;

  // Archive any stale secondary day snapshot into protocolHistory so yesterday's progress isn't lost
  const secondaryDay = String(secondary.protocolsDate || secondary.planDate || '');
  const secondaryExtraHistory: Record<string, ProtocolHistoryEntry> = {};
  if (
    secondaryDay &&
    secondaryDay !== today &&
    ((Array.isArray(secondary.theList) && secondary.theList.length > 0) ||
      (Array.isArray(secondary.plan) && secondary.plan.length > 0))
  ) {
    secondaryExtraHistory[secondaryDay] = buildProtocolHistorySnapshot(secondary.plan, secondary.theList);
  }

  const { merged: mergedPlanByDate, secondaryAdded } = mergePlanByDateMaps(
    primary.planByDate,
    secondary.planByDate
  );
  const { merged: mergedHistory, secondaryAdded: historyAddedFromSecondary } = mergeProtocolHistoryMaps(
    primary.protocolHistory,
    { ...(secondary.protocolHistory || {}), ...secondaryExtraHistory }
  );

  const combinedBase: PlannerCloudState = {
    ...primary,
    ...(mergedPlanByDate ? { planByDate: mergedPlanByDate } : {}),
    ...(mergedHistory ? { protocolHistory: mergedHistory } : {}),
    updatedAt: Math.max(localTs, cloudTs) || Date.now(),
  };
  const { rolled: mergedState, didRoll } = rollPlannerStateToToday(combinedBase, today);

  return {
    mergedState,
    mergedStreakDays,
    shouldHydrateState: !primaryIsLocal || didRoll || secondaryAdded || historyAddedFromSecondary,
    shouldHydrateStreak,
    shouldPushState: primaryIsLocal || didRoll || secondaryAdded || historyAddedFromSecondary,
    shouldPushStreak,
  };
};
