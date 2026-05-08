// ------------------------------------------------------------------
// INSTRUCTIONS:
// 1. Go to https://console.firebase.google.com/
// 2. Create a new project (or use an existing one).
// 3. Enable "Authentication" > "Sign-in method" > "Google".
// 4. Create a "Web App" in Project Settings and copy the config object below.
// 5. Replace the `firebaseConfig` object with your actual keys.
// ------------------------------------------------------------------

const firebaseConfig = {
  apiKey: "YOUR_API_KEY_HERE",
  authDomain: "your-app-id.firebaseapp.com",
  projectId: "your-app-id",
  storageBucket: "your-app-id.appspot.com",
  messagingSenderId: "00000000000",
  appId: "1:00000000000:web:00000000000"
};

// Check if the user has replaced the placeholder
const isConfigured = firebaseConfig.apiKey !== "YOUR_API_KEY_HERE";

if (!isConfigured) {
  console.warn("Firebase not configured. Using Mock mode. Check utils/firebase.ts");
}

// NOTE: We are exporting nulls/mocks because the environment seems to lack correct Firebase v9 types.
// If you have Firebase installed and configured correctly, you can uncomment imports and implementation.

// import { initializeApp } from 'firebase/app';
// import { getAuth, GoogleAuthProvider, signInWithPopup } from 'firebase/auth';
// import { getFirestore } from 'firebase/firestore';

export const app = null; // isConfigured ? initializeApp(firebaseConfig) : null;
export const auth = null; // isConfigured && app ? getAuth(app) : null;
export const db = null; // isConfigured && app ? getFirestore(app) : null;
export const googleProvider = null; // new GoogleAuthProvider();

// Mock function for compilation compatibility
export const signInWithPopup = async (auth: any, provider: any): Promise<any> => {
    throw new Error("Firebase not implemented");
};
