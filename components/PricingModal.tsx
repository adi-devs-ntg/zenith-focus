import React, { useState, useEffect } from 'react';
import { X, Check, Zap, Crown, Infinity, Loader2, AlertCircle, Shield } from 'lucide-react';
import { createClient } from '@supabase/supabase-js';
import { PRICING, PRO_FEATURES, Subscription, getPlanLabel, isPro } from '../utils/subscription';

const supabase = createClient(
  import.meta.env.VITE_SUPABASE_URL,
  import.meta.env.VITE_SUPABASE_ANON_KEY
);

interface PricingModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentSubscription: Subscription | null;
  onUpgradeSuccess: () => void;
}

type PaymentMethod = 'stripe' | 'razorpay';
type LoadingState = 'idle' | 'loading' | 'success' | 'error';

declare global {
  interface Window {
    Razorpay: any;
  }
}

export const PricingModal: React.FC<PricingModalProps> = ({
  isOpen,
  onClose,
  currentSubscription,
  onUpgradeSuccess,
}) => {
  const [selectedPlan, setSelectedPlan] = useState<'pro' | 'lifetime'>('pro');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('razorpay');
  const [loadingState, setLoadingState] = useState<LoadingState>('idle');
  const [errorMessage, setErrorMessage] = useState('');

  const userIsPro = isPro(currentSubscription);

  // Load Razorpay script dynamically
  useEffect(() => {
    if (isOpen && paymentMethod === 'razorpay') {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.async = true;
      document.body.appendChild(script);
      return () => { document.body.removeChild(script); };
    }
  }, [isOpen, paymentMethod]);

  if (!isOpen) return null;

  const handleStripeCheckout = async (planType: 'pro' | 'lifetime') => {
    setLoadingState('loading');
    setErrorMessage('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please log in to upgrade.');

      const priceId = planType === 'lifetime'
        ? PRICING.stripe.lifetime.priceId
        : PRICING.stripe.pro_monthly.priceId;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-checkout`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ priceId, planType }),
        }
      );

      const data = await response.json();
      if (data.error) throw new Error(data.error);

      // Open Stripe checkout in system browser (Electron) or new tab (web)
      if (window.electronAPI?.openExternal) {
        await window.electronAPI.openExternal(data.url);
      } else {
        window.open(data.url, '_blank');
      }

      setLoadingState('idle');
    } catch (err: any) {
      setLoadingState('error');
      setErrorMessage(err.message || 'Payment failed. Please try again.');
    }
  };

  const handleRazorpayCheckout = async (planType: 'pro' | 'lifetime') => {
    setLoadingState('loading');
    setErrorMessage('');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session) throw new Error('Please log in to upgrade.');

      const pricing = planType === 'lifetime'
        ? PRICING.razorpay.lifetime
        : PRICING.razorpay.pro_monthly;

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/create-razorpay-order`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            amount: pricing.amount,
            currency: pricing.currency,
            planType,
          }),
        }
      );

      const order = await response.json();
      if (order.error) throw new Error(order.error);

      const { data: { user } } = await supabase.auth.getUser();

      setLoadingState('idle');

      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Zenith Focus',
        description: `${planType === 'lifetime' ? 'Lifetime' : 'Pro Monthly'} Plan`,
        order_id: order.orderId,
        prefill: {
          email: user?.email ?? '',
        },
        theme: { color: '#6366f1' },
        handler: async (response: any) => {
          // Payment success — wait for webhook to update Supabase
          setLoadingState('success');
          setTimeout(() => {
            onUpgradeSuccess();
            onClose();
          }, 2500);
        },
        modal: {
          ondismiss: () => setLoadingState('idle'),
        },
      });

      rzp.open();
    } catch (err: any) {
      setLoadingState('error');
      setErrorMessage(err.message || 'Payment failed. Please try again.');
    }
  };

  const handleUpgrade = () => {
    if (paymentMethod === 'stripe') {
      handleStripeCheckout(selectedPlan);
    } else {
      handleRazorpayCheckout(selectedPlan);
    }
  };

  const proPrice = paymentMethod === 'razorpay' ? '₹299/mo' : '$4.99/mo';
  const lifetimePrice = paymentMethod === 'razorpay' ? '₹2,999' : '$29.99';

  return (
    <div className="fixed inset-0 z-[200] flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/70 backdrop-blur-sm"
        onClick={onClose}
      />

      {/* Modal */}
      <div className="relative w-full max-w-2xl bg-[#0a0a0a] border border-white/10 rounded-3xl overflow-hidden shadow-2xl">
        {/* Header */}
        <div className="relative p-6 pb-0">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 p-2 rounded-full hover:bg-white/10 transition-colors"
          >
            <X size={18} className="text-gray-400" />
          </button>
          <div className="flex items-center gap-3 mb-1">
            <div className="p-2 rounded-xl bg-gradient-to-br from-purple-500/20 to-blue-500/20 border border-purple-500/20">
              <Crown size={20} className="text-purple-400" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white font-mono">Upgrade to Pro</h2>
              <p className="text-xs text-gray-400">
                {userIsPro
                  ? `Current plan: ${getPlanLabel(currentSubscription)}`
                  : 'Unlock all features and reach your peak'}
              </p>
            </div>
          </div>
        </div>

        <div className="p-6 space-y-5">
          {/* Payment Method Toggle */}
          <div className="flex items-center gap-2 p-1 bg-white/5 rounded-2xl border border-white/10">
            {(['razorpay', 'stripe'] as PaymentMethod[]).map((method) => (
              <button
                key={method}
                onClick={() => setPaymentMethod(method)}
                className={`flex-1 py-2 rounded-xl text-xs font-mono font-bold transition-all ${
                  paymentMethod === method
                    ? 'bg-white text-black'
                    : 'text-gray-400 hover:text-white'
                }`}
              >
                {method === 'razorpay' ? '🇮🇳 UPI / Cards (India)' : '🌍 International (Stripe)'}
              </button>
            ))}
          </div>

          {/* Plan Cards */}
          <div className="grid grid-cols-2 gap-3">
            {/* Pro Monthly */}
            <button
              onClick={() => setSelectedPlan('pro')}
              className={`relative p-4 rounded-2xl border text-left transition-all ${
                selectedPlan === 'pro'
                  ? 'bg-purple-500/10 border-purple-500/50 shadow-[0_0_20px_rgba(168,85,247,0.15)]'
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'
              }`}
            >
              {selectedPlan === 'pro' && (
                <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-purple-500 flex items-center justify-center">
                  <Check size={12} className="text-white" />
                </div>
              )}
              <div className="flex items-center gap-2 mb-2">
                <Zap size={16} className="text-purple-400" />
                <span className="text-xs font-mono font-bold text-white uppercase">Pro</span>
              </div>
              <div className="text-xl font-mono font-bold text-white">{proPrice}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">Billed monthly · Cancel anytime</div>
            </button>

            {/* Lifetime */}
            <button
              onClick={() => setSelectedPlan('lifetime')}
              className={`relative p-4 rounded-2xl border text-left transition-all ${
                selectedPlan === 'lifetime'
                  ? 'bg-amber-500/10 border-amber-500/50 shadow-[0_0_20px_rgba(245,158,11,0.15)]'
                  : 'bg-white/[0.03] border-white/10 hover:border-white/20'
              }`}
            >
              {selectedPlan === 'lifetime' && (
                <div className="absolute top-3 right-3 w-5 h-5 rounded-full bg-amber-500 flex items-center justify-center">
                  <Check size={12} className="text-white" />
                </div>
              )}
              <div className="absolute top-3 left-3 px-1.5 py-0.5 bg-amber-500/20 border border-amber-500/30 rounded text-[9px] font-mono font-bold text-amber-400 uppercase tracking-wider hidden">
                BEST VALUE
              </div>
              <div className="flex items-center gap-2 mb-2">
                <Infinity size={16} className="text-amber-400" />
                <span className="text-xs font-mono font-bold text-white uppercase">Lifetime</span>
              </div>
              <div className="text-xl font-mono font-bold text-white">{lifetimePrice}</div>
              <div className="text-[10px] text-gray-500 mt-0.5">One-time · Forever access</div>
            </button>
          </div>

          {/* Features List */}
          <div className="p-4 bg-white/[0.02] border border-white/5 rounded-2xl">
            <p className="text-[10px] font-mono text-gray-500 uppercase tracking-wider mb-3">
              Everything in Pro
            </p>
            <div className="grid grid-cols-2 gap-2">
              {PRO_FEATURES.map((feature, i) => (
                <div key={i} className="flex items-center gap-2">
                  <div className="w-4 h-4 rounded-full bg-emerald-500/20 flex items-center justify-center flex-shrink-0">
                    <Check size={9} className="text-emerald-400" />
                  </div>
                  <span className="text-[11px] text-gray-300">{feature}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Error Message */}
          {loadingState === 'error' && (
            <div className="flex items-center gap-2 p-3 bg-red-500/10 border border-red-500/20 rounded-xl">
              <AlertCircle size={14} className="text-red-400 flex-shrink-0" />
              <p className="text-xs text-red-400">{errorMessage}</p>
            </div>
          )}

          {/* Success */}
          {loadingState === 'success' && (
            <div className="flex items-center gap-2 p-3 bg-emerald-500/10 border border-emerald-500/20 rounded-xl">
              <Check size={14} className="text-emerald-400 flex-shrink-0" />
              <p className="text-xs text-emerald-400">
                Payment successful! Activating your Pro plan...
              </p>
            </div>
          )}

          {/* Upgrade Button */}
          <button
            onClick={handleUpgrade}
            disabled={loadingState === 'loading' || loadingState === 'success' || userIsPro}
            className={`w-full py-3.5 rounded-2xl font-mono font-bold text-sm transition-all flex items-center justify-center gap-2 ${
              selectedPlan === 'lifetime'
                ? 'bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-400 hover:to-orange-400'
                : 'bg-gradient-to-r from-purple-600 to-blue-600 text-white hover:from-purple-500 hover:to-blue-500'
            } disabled:opacity-50 disabled:cursor-not-allowed`}
          >
            {loadingState === 'loading' ? (
              <><Loader2 size={16} className="animate-spin" /> Processing...</>
            ) : userIsPro ? (
              <><Shield size={16} /> Already on {getPlanLabel(currentSubscription)}</>
            ) : (
              <><Crown size={16} /> Upgrade to {selectedPlan === 'lifetime' ? 'Lifetime' : 'Pro'} — {selectedPlan === 'lifetime' ? lifetimePrice : proPrice}</>
            )}
          </button>

          <p className="text-center text-[10px] text-gray-600">
            Secure payment · 7-day money-back guarantee · Cancel anytime
          </p>
        </div>
      </div>
    </div>
  );
};
