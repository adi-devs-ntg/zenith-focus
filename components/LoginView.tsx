import React, { useState } from 'react';
import { User } from '../types';
import { Zap, AlertCircle, Shield } from 'lucide-react';

interface LoginViewProps {
  onLogin: (user: User) => void;
}

export const LoginView: React.FC<LoginViewProps> = ({ onLogin }) => {
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleMockLogin = async () => {
    setIsLoading(true);
    setError(null);
    try {
      // Simulate network delay
      await new Promise(resolve => setTimeout(resolve, 800));

      const mockUser: User = {
        id: 'local-operator',
        name: 'Operator',
        email: 'operator@zenith.local',
        avatar: ''
      };

      onLogin(mockUser);
    } catch (err: any) {
      console.error("Login Error:", err);
      setError("Initialization failed.");
      setIsLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-black flex flex-col items-center justify-center p-6 text-center animate-[fadeIn_0.5s_ease-out]">
      <div className="w-full max-w-md">
        {/* Logo/Brand */}
        <div className="flex justify-center mb-8 relative">
          <div className="absolute inset-0 bg-neon/20 blur-3xl rounded-full" />
          <div className="relative w-24 h-24 bg-surface-900 rounded-3xl border border-surface-800 flex items-center justify-center shadow-2xl">
            <Zap size={48} className="text-neon" fill="currentColor" />
          </div>
        </div>

        <h1 className="text-4xl font-bold text-white mb-2 tracking-tight">Zenith Focus</h1>
        <p className="text-gray-400 mb-12">Synchronize your team. Master your flow.</p>

        {/* Login Card */}
        <div className="bg-surface-900/50 border border-surface-800 rounded-3xl p-8 backdrop-blur-sm">
          <button
            onClick={handleMockLogin}
            disabled={isLoading}
            className="w-full bg-white text-black hover:bg-gray-100 font-bold py-4 rounded-xl flex items-center justify-center gap-3 transition-all transform active:scale-95 disabled:opacity-70 disabled:cursor-wait"
          >
            {isLoading ? (
              <div className="w-5 h-5 border-2 border-black border-t-transparent rounded-full animate-spin" />
            ) : (
              <>
                <Shield className="w-5 h-5" />
                <span>Initialize System</span>
              </>
            )}
          </button>

          {error && (
            <div className="mt-4 p-3 bg-red-500/10 border border-red-500/20 rounded-xl flex items-center gap-2 text-red-400 text-xs text-left">
              <AlertCircle size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="mt-6 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Shield size={12} />
            <span>Secure Local Protocol</span>
          </div>
        </div>
      </div>
    </div>
  );
};