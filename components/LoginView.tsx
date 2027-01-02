import React, { useRef, useState } from 'react';
import { User } from '../types';
import { Zap, AlertCircle, Shield, HardDrive } from 'lucide-react';
import { signInWithGoogle } from '../utils/firebase';

interface LoginViewProps {
  onLogin: (user: User) => void;
  isLight?: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, isLight = false }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const cancelRequestedRef = useRef(false);
  const isElectronBrowserAuth = typeof window !== 'undefined' && Boolean(window.electronAPI?.googleSignInBrowser);

  const handleGoogleSignIn = async () => {
    cancelRequestedRef.current = false;
    setIsLoading(true);
    setError(null);
    try {
      const user = await signInWithGoogle();
      onLogin(user);
    } catch (err: any) {
      if (cancelRequestedRef.current) {
        setError(null);
        setIsLoading(false);
        return;
      }
      console.error('Google Sign-In Error:', err);
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in was closed before finishing.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Enable Google Sign-In in Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Add localhost and 127.0.0.1 in Firebase Console → Authentication → Settings.');
      } else {
        setError(err?.message || 'Google sign-in failed. Please try again.');
      }
      setIsLoading(false);
    }
  };

  const handleCancelGoogleSignIn = async () => {
    cancelRequestedRef.current = true;
    try {
      await window.electronAPI?.cancelGoogleSignIn?.();
    } catch {}
    setError(null);
    setIsLoading(false);
  };

  return (
    <div
      className={`min-h-screen flex flex-col items-center justify-center p-6 text-center animate-[fadeIn_0.5s_ease-out] preserve-case-scope font-sans transition-colors ${
        isLight ? 'bg-[#FAF7F5] text-zinc-900' : 'bg-[#050505] text-white'
      }`}
    >
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="flex justify-center mb-8 relative">
          <div
            className="absolute inset-0 blur-3xl rounded-full opacity-30"
            style={{ background: 'var(--accent)' }}
          />
          <div
            className={`relative w-24 h-24 rounded-3xl border flex items-center justify-center ${
              isLight
                ? 'bg-white border-zinc-200 shadow-[0_16px_40px_var(--accent-glow)]'
                : 'bg-[#120F0D] border-white/10 shadow-2xl'
            }`}
          >
            <Zap size={48} className="text-[var(--accent)]" fill="currentColor" />
          </div>
        </div>

        <h1 className={`text-4xl font-bold mb-2 tracking-tight ${isLight ? 'text-zinc-900' : 'text-white'}`}>
          Zenith Focus
        </h1>
        <p className={`mb-10 text-sm ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
          Sign in with Google to build your Life Wheel and start focusing.
        </p>

        {/* Single Google Sign-In / Sign-Up Card */}
        <div
          className={`border rounded-3xl p-7 backdrop-blur-xl space-y-4 ${
            isLight
              ? 'bg-white border-zinc-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]'
              : 'bg-[#120F0D]/70 border-white/10'
          }`}
        >
          <div className="space-y-2">
            <button
              onClick={handleGoogleSignIn}
              disabled={isLoading}
              className="w-full bg-[var(--accent)] hover:bg-[var(--accent-hover)] text-[var(--accent-on)] font-bold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-75 disabled:cursor-wait shadow-[0_0_24px_var(--accent-glow)] cursor-pointer"
            >
              {isLoading ? (
                <>
                  <div className="w-5 h-5 border-2 border-[color:var(--accent-on)] border-t-transparent rounded-full animate-spin" />
                  {isElectronBrowserAuth && <span>Waiting for browser…</span>}
                </>
              ) : (
                <>
                  <svg className="w-5 h-5 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                    <path
                      fill="currentColor"
                      d="M21.35 11.1h-9.18v2.73h5.51c-.24 1.28-.96 2.36-2.04 3.09v2.56h3.3c1.93-1.78 3.04-4.4 3.04-7.5 0-.62-.06-1.22-.16-1.88z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.17 21c2.75 0 5.06-.91 6.74-2.46l-3.3-2.56c-.91.61-2.08.97-3.44.97-2.65 0-4.9-1.79-5.7-4.2H3.06v2.64A9.99 9.99 0 0 0 12.17 21z"
                    />
                    <path
                      fill="currentColor"
                      d="M6.47 12.75a5.98 5.98 0 0 1 0-3.82V6.29H3.06a10 10 0 0 0 0 9.1l3.41-2.64z"
                    />
                    <path
                      fill="currentColor"
                      d="M12.17 5.05c1.5 0 2.84.52 3.9 1.53l2.92-2.92C17.22 1.99 14.92 1 12.17 1A9.99 9.99 0 0 0 3.06 6.29l3.41 2.64c.8-2.41 3.05-3.88 5.7-3.88z"
                    />
                  </svg>
                  <span>Continue with Google</span>
                </>
              )}
            </button>

            {isLoading && isElectronBrowserAuth && (
              <button
                type="button"
                onClick={handleCancelGoogleSignIn}
                className={`text-xs font-medium underline underline-offset-4 transition-colors cursor-pointer ${
                  isLight ? 'text-zinc-500 hover:text-zinc-900' : 'text-zinc-400 hover:text-white'
                }`}
              >
                Cancel
              </button>
            )}
          </div>

          <button
            onClick={() =>
              onLogin({
                id: 'local-operator',
                name: '',
                email: 'local@zenith.app',
                avatar: '',
              })
            }
            disabled={isLoading}
            className={`w-full font-semibold py-3 px-4 rounded-2xl border flex flex-col items-center justify-center gap-0.5 transition-all active:scale-[0.98] disabled:opacity-60 cursor-pointer ${
              isLight
                ? 'bg-zinc-50 hover:bg-zinc-100 border-zinc-200 text-zinc-900'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-white'
            }`}
          >
            <span className="flex items-center gap-2 text-sm">
              <HardDrive size={15} className="text-[var(--accent)]" />
              <span>Sign Up Locally</span>
            </span>
            <span className={`text-[11px] font-normal ${isLight ? 'text-zinc-500' : 'text-zinc-400'}`}>
              Offline workspace — configure your Life Wheel
            </span>
          </button>

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2 text-red-400 text-xs text-left">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-1 flex items-center justify-center gap-2 text-[11px] text-zinc-500">
            <Shield size={12} />
            <span>Powered by Firebase Auth &amp; Firestore</span>
          </div>
        </div>
      </div>
    </div>
  );
};
