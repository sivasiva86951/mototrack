import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { ArrowRight, KeyRound, Mail, User } from 'lucide-react';
import { MotoTrackIcon } from './MotoTrackLogo';
import { useAutoTrack } from '../store/AutoTrackContext';

export const AuthScreen: React.FC = () => {
  const { registerWithEmail, loginWithEmail, loginWithGoogle, resetPassword, replayTour } =
    useAutoTrack();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleEmailModal, setGoogleEmailModal] = useState(false);
  const [gName, setGName] = useState('');
  const [gEmail, setGEmail] = useState('');
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    setLoading(true);
    try {
      if (mode === 'register') {
        const res = await registerWithEmail(name, email, password);
        if (!res.ok) setError(res.error || 'Registration failed.');
      } else if (mode === 'login') {
        const res = await loginWithEmail(email, password);
        if (!res.ok) setError(res.error || 'Login failed.');
      } else {
        const res = await resetPassword(email, password);
        if (!res.ok) setError(res.error || 'Reset failed.');
        else {
          setMessage('Password updated! You can now log in.');
          setMode('login');
        }
      }
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginWithGoogle(gName, gEmail);
    if (!res.ok) setError(res.error || 'Google sign-in failed.');
  };

  return (
    <div className="min-h-screen bg-[#10131A] text-[#E0E2EC] flex flex-col items-center justify-center p-4 sm:p-6 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-32 left-1/3 w-96 h-96 rounded-full bg-[#FF5A1F]/12 blur-3xl"
      />

      <motion.div
        initial={{ opacity: 0, y: 14 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md rounded-3xl bg-[#191C23]/95 backdrop-blur-xl border border-[#44474F]/50 shadow-2xl overflow-hidden"
      >
        <header className="p-6 border-b border-[#44474F]/40 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <MotoTrackIcon size={40} />
            <div>
              <h1 className="font-headline text-lg font-bold text-white">
                Moto<span className="text-[#FF5A1F]">Track</span>
              </h1>
              <p className="text-xs text-[#A9ABB4]">Every Vehicle. Every Expense. One Place.</p>
            </div>
          </div>
          <button
            type="button"
            onClick={replayTour}
            className="text-xs text-[#FFB59E] hover:underline"
          >
            View Tour
          </button>
        </header>

        <div className="p-6 flex flex-col gap-5">
          {/* Mode Tabs */}
          {mode !== 'forgot' && (
            <div className="grid grid-cols-2 p-1 rounded-xl bg-[#10131A] border border-[#44474F]/40">
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError('');
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === 'register'
                    ? 'bg-[#FF5A1F] text-[#0B0E15]'
                    : 'text-[#A9ABB4] hover:text-white'
                }`}
              >
                Create Account
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError('');
                }}
                className={`py-2 rounded-lg text-sm font-medium transition-colors ${
                  mode === 'login'
                    ? 'bg-[#FF5A1F] text-[#0B0E15]'
                    : 'text-[#A9ABB4] hover:text-white'
                }`}
              >
                Sign In
              </button>
            </div>
          )}

          {error && (
            <div className="p-3 rounded-xl bg-[#93000A]/40 border border-[#FFB4AB]/40 text-xs text-[#FFDAD6]">
              {error}
            </div>
          )}
          {message && (
            <div className="p-3 rounded-xl bg-[#4ADE80]/15 border border-[#4ADE80]/40 text-xs text-[#4ADE80]">
              {message}
            </div>
          )}

          <form onSubmit={handleSubmit} className="flex flex-col gap-4">
            {mode === 'register' && (
              <label className="flex flex-col gap-1.5">
                <span className="text-xs text-[#A9ABB4]">Full Name</span>
                <div className="relative flex items-center">
                  <User className="w-4 h-4 text-[#8E9099] absolute left-3.5" />
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Your name"
                    className="w-full rounded-xl bg-[#0B0E15] border border-[#44474F]/60 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                  />
                </div>
              </label>
            )}

            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-[#A9ABB4]">Email Address</span>
              <div className="relative flex items-center">
                <Mail className="w-4 h-4 text-[#8E9099] absolute left-3.5" />
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  className="w-full rounded-xl bg-[#0B0E15] border border-[#44474F]/60 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                />
              </div>
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs text-[#A9ABB4]">
                {mode === 'forgot' ? 'New Password (min 6 chars)' : 'Password'}
              </span>
              <div className="relative flex items-center">
                <KeyRound className="w-4 h-4 text-[#8E9099] absolute left-3.5" />
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full rounded-xl bg-[#0B0E15] border border-[#44474F]/60 pl-10 pr-3.5 py-2.5 text-sm text-white focus:border-[#FF5A1F] focus:outline-none"
                />
              </div>
            </label>

            {mode === 'login' && (
              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={() => {
                    setMode('forgot');
                    setError('');
                  }}
                  className="text-xs text-[#FFB59E] hover:underline"
                >
                  Forgot password?
                </button>
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className="w-full py-2.5 px-4 rounded-xl bg-[#FF5A1F] text-[#0B0E15] font-semibold text-sm flex items-center justify-center gap-2 hover:brightness-110 disabled:opacity-60"
            >
              {mode === 'register'
                ? 'Create Account & Setup Vehicle'
                : mode === 'login'
                  ? 'Sign In to Dashboard'
                  : 'Reset Password'}
              <ArrowRight className="w-4 h-4" />
            </button>

            {mode === 'forgot' && (
              <button
                type="button"
                onClick={() => setMode('login')}
                className="text-xs text-[#A9ABB4] hover:text-white text-center"
              >
                Back to Sign In
              </button>
            )}
          </form>

          {mode !== 'forgot' && (
            <>
              <div className="flex items-center gap-3 text-xs text-[#8E9099]">
                <span className="flex-1 h-px bg-[#44474F]/50" />
                <span>or</span>
                <span className="flex-1 h-px bg-[#44474F]/50" />
              </div>

              {!googleEmailModal ? (
                <button
                  type="button"
                  onClick={() => setGoogleEmailModal(true)}
                  className="w-full py-2.5 px-4 rounded-xl bg-[#272A31] text-white border border-[#44474F]/60 text-sm font-medium hover:bg-[#32353C] transition-colors"
                >
                  Continue with Google
                </button>
              ) : (
                <form
                  onSubmit={handleGoogleSubmit}
                  className="p-3.5 rounded-2xl bg-[#10131A] border border-[#44474F]/60 flex flex-col gap-2.5"
                >
                  <span className="text-xs font-medium text-[#FFB59E]">Google Account Sign-In</span>
                  <input
                    type="text"
                    required
                    value={gName}
                    onChange={(e) => setGName(e.target.value)}
                    placeholder="Your Google Name"
                    className="w-full rounded-lg bg-[#1D2027] border border-[#44474F]/60 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="email"
                    required
                    value={gEmail}
                    onChange={(e) => setGEmail(e.target.value)}
                    placeholder="you@gmail.com"
                    className="w-full rounded-lg bg-[#1D2027] border border-[#44474F]/60 px-3 py-2 text-xs text-white"
                  />
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setGoogleEmailModal(false)}
                      className="px-3 py-1.5 rounded-lg text-xs text-[#A9ABB4]"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      className="px-3 py-1.5 rounded-lg bg-[#FF5A1F] text-[#0B0E15] text-xs font-semibold"
                    >
                      Continue
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </motion.div>
    </div>
  );
};
