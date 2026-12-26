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

export const saveUserStatsToCloud = async (userId: string, stats: UserStats): Promise<void> => {
  if (!userId || userId === 'local-operator') return;
  try {
    await setDoc(doc(db, 'users', userId), { ...stats, updatedAt: Date.now() }, { merge: true });
  } catch (err) {
    console.warn('[Firebase] Cloud sync failed:', err);
  }
};

export const loadUserStatsFromCloud = async (userId: string): Promise<Partial<UserStats> | null> => {
  if (!userId || userId === 'local-operator') return null;
  try {
    const snap = await getDoc(doc(db, 'users', userId));
    return snap.exists() ? (snap.data() as Partial<UserStats>) : null;
  } catch (err) {
    console.warn('[Firebase] Cloud load failed:', err);
    return null;
  }
};
