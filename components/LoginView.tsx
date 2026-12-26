import React, { useState } from 'react';
import { User } from '../types';
import { Zap, AlertCircle, Shield } from 'lucide-react';
import { signInWithGoogle } from '../utils/firebase';

interface LoginViewProps {
  onLogin: (user: User) => void;
  onStartFresh?: (user: User) => void;
  isLight?: boolean;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin, onStartFresh, isLight = false }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleGoogleSignIn = async () => {
    setIsLoading(true);
    setError(null);
    try {
      const user = await signInWithGoogle();
      onLogin(user);
    } catch (err: any) {
      console.error('Google Sign-In Error:', err);
      const code = err?.code || '';
      if (code === 'auth/popup-closed-by-user') {
        setError('Sign-in popup was closed before finishing.');
      } else if (code === 'auth/operation-not-allowed') {
        setError('Enable Google Sign-In in Firebase Console → Authentication → Sign-in method.');
      } else if (code === 'auth/unauthorized-domain') {
        setError('Add this domain (e.g. localhost) in Firebase Console → Authentication → Settings.');
      } else {
        setError(err?.message || 'Google sign-in failed. Try again or continue locally.');
      }
      setIsLoading(false);
    }
  };

  const handleLocalContinue = () => {
    onLogin({
      id: 'local-operator',
      name: 'Operator',
      email: 'operator@zenith.local',
      avatar: '',
    });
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
          <div className="absolute inset-0 bg-[#FF5B1F]/20 blur-3xl rounded-full" />
          <div
            className={`relative w-24 h-24 rounded-3xl border flex items-center justify-center ${
              isLight
                ? 'bg-white border-zinc-200 shadow-[0_16px_40px_rgba(255,91,31,0.16)]'
                : 'bg-[#120F0D] border-white/10 shadow-2xl'
            }`}
          >
            <Zap size={48} className="text-[#FF5B1F]" fill="currentColor" />
          </div>
        </div>

        <h1 className={`text-4xl font-bold mb-2 tracking-tight ${isLight ? 'text-zinc-900' : 'text-white'}`}>
          Zenith Focus
        </h1>
        <p className={`mb-10 text-sm ${isLight ? 'text-zinc-600' : 'text-zinc-400'}`}>
          Lock in your day. Compound your focus.
        </p>

        {/* Login Card */}
        <div
          className={`border rounded-3xl p-7 backdrop-blur-xl space-y-3 ${
            isLight
              ? 'bg-white border-zinc-200 shadow-[0_20px_50px_rgba(0,0,0,0.08)]'
              : 'bg-[#120F0D]/70 border-white/10'
          }`}
        >
          <button
            onClick={handleGoogleSignIn}
            disabled={isLoading}
            className="w-full bg-[#FF5B1F] hover:bg-[#FF7138] text-white font-bold py-3.5 px-4 rounded-2xl flex items-center justify-center gap-3 transition-all active:scale-[0.98] disabled:opacity-70 disabled:cursor-wait shadow-[0_0_24px_rgba(255,91,31,0.35)] cursor-pointer"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-white border-t-transparent rounded-full animate-spin" />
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

          <button
            onClick={handleLocalContinue}
            disabled={isLoading}
            className={`w-full border font-medium py-3 rounded-2xl text-xs transition-colors cursor-pointer ${
              isLight
                ? 'bg-zinc-100 hover:bg-zinc-200 border-zinc-200 text-zinc-800'
                : 'bg-white/[0.04] hover:bg-white/[0.08] border-white/10 text-zinc-300'
            }`}
          >
            Continue locally
          </button>

          {onStartFresh && (
            <button
              onClick={() =>
                onStartFresh({
                  id: 'local-operator',
                  name: 'Operator',
                  email: 'operator@zenith.local',
                  avatar: '',
                })
              }
              disabled={isLoading}
              className={`w-full bg-transparent border font-semibold py-2.5 rounded-2xl text-xs transition-colors cursor-pointer ${
                isLight
                  ? 'hover:bg-orange-50 border-[#FF5B1F]/40 text-[#C2410C]'
                  : 'hover:bg-[#FF5B1F]/10 border-[#FF5B1F]/30 text-[#FF8A5B]'
              }`}
            >
              Sign Up &amp; Configure Life Wheel
            </button>
          )}

          {error && (
            <div className="mt-3 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-start gap-2 text-red-400 text-xs text-left">
              <AlertCircle size={16} className="shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          <div className={`pt-2 flex items-center justify-center gap-2 text-[11px] ${isLight ? 'text-zinc-500' : 'text-zinc-500'}`}>
            <Shield size={12} />
            <span>Powered by Firebase Auth &amp; Firestore</span>
          </div>
        </div>
      </div>
    </div>
  );
};
