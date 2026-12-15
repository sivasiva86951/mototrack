import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { ArrowRight, KeyRound, Mail, Plus, User, X } from 'lucide-react';
import { MotoTrackIcon } from './MotoTrackLogo';
import {
  connectFirebaseWithGoogle,
  formatFirebaseError,
  getDefaultFirebaseConfig,
  loadFirebaseSettings,
  saveFirebaseSettings,
} from '../services/firebaseStorageService';
import { useMotoTrack } from '../store/MotoTrackContext';

declare global {
  interface Window {
    google?: {
      accounts?: {
        oauth2?: {
          initTokenClient: (config: {
            client_id: string;
            scope: string;
            prompt?: string;
            callback: (resp: { access_token?: string; error?: string }) => void;
          }) => { requestAccessToken: (overrideConfig?: { prompt?: string }) => void };
        };
      };
    };
  }
}

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

const GoogleGIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <svg viewBox="0 0 24 24" className={className} aria-hidden="true">
    <path
      fill="#4285F4"
      d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
    />
    <path
      fill="#34A853"
      d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
    />
    <path
      fill="#FBBC05"
      d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
    />
    <path
      fill="#EA4335"
      d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
    />
  </svg>
);

export const AuthScreen: React.FC = () => {
  const {
    registerWithEmail,
    loginWithEmail,
    loginWithGoogle,
    savedGoogleAccounts,
    resetPassword,
    replayTour,
  } = useMotoTrack();

  const [mode, setMode] = useState<'login' | 'register' | 'forgot'>('register');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [googleChooserOpen, setGoogleChooserOpen] = useState(false);
  const [addingAnotherGoogle, setAddingAnotherGoogle] = useState(false);
  const [gName, setGName] = useState('');
  const [gEmail, setGEmail] = useState('');
  const [gisReady, setGisReady] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return;
    if (window.google?.accounts?.oauth2) {
      setGisReady(true);
      return;
    }
    const script = document.createElement('script');
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = () => setGisReady(true);
    document.head.appendChild(script);
  }, []);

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

  const handleContinueWithGoogle = async () => {
    setError('');
    setMessage('');

    const defaultFb = getDefaultFirebaseConfig();
    if (defaultFb) {
      setLoading(true);
      try {
        const fbUser = await connectFirebaseWithGoogle(defaultFb);
        const email = fbUser.email;
        if (!email) {
          setError('Could not retrieve your Gmail address.');
          return;
        }
        const res = loginWithGoogle(fbUser.displayName || email.split('@')[0], email);
        if (!res.ok) {
          setError(res.error || 'Google sign-in failed.');
          return;
        }
        const sessionUserId = localStorage.getItem('mototrack_session_v1');
        if (sessionUserId) {
          const prev = loadFirebaseSettings(sessionUserId);
          saveFirebaseSettings(sessionUserId, {
            ...prev,
            mode: 'default',
            autoSync: true,
            linkedUid: fbUser.uid,
            linkedEmail: email,
          });
        }
        return;
      } catch (err) {
        setError(formatFirebaseError(err));
        return;
      } finally {
        setLoading(false);
      }
    }

    // Fallback: Google Identity Services OAuth if Firebase isn't configured
    if (GOOGLE_CLIENT_ID && gisReady && window.google?.accounts?.oauth2) {
      setLoading(true);
      try {
        const client = window.google.accounts.oauth2.initTokenClient({
          client_id: GOOGLE_CLIENT_ID,
          scope: 'openid email profile',
          prompt: 'select_account',
          callback: async (tokenResp) => {
            if (tokenResp.error || !tokenResp.access_token) {
              setLoading(false);
              setError('Google sign-in was cancelled or failed.');
              return;
            }
            try {
              const infoRes = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
                headers: { Authorization: `Bearer ${tokenResp.access_token}` },
              });
              const profile = (await infoRes.json()) as { name?: string; email?: string };
              if (!profile.email) {
                setError('Could not retrieve your Google email address.');
              } else {
                const res = loginWithGoogle(profile.name || profile.email.split('@')[0], profile.email);
                if (!res.ok) setError(res.error || 'Google sign-in failed.');
              }
            } catch {
              setError('Network error while fetching your Google profile.');
            } finally {
              setLoading(false);
            }
          },
        });
        client.requestAccessToken({ prompt: 'select_account' });
        return;
      } catch {
        setLoading(false);
      }
    }

    // Fallback: open MotoTrack's Google Account Chooser modal with saved Google accounts
    setAddingAnotherGoogle(savedGoogleAccounts.length === 0);
    setGoogleChooserOpen(true);
  };

  const handleSelectSavedGoogle = (acc: { name: string; email: string }) => {
    setError('');
    const res = loginWithGoogle(acc.name, acc.email);
    if (!res.ok) setError(res.error || 'Google sign-in failed.');
    setGoogleChooserOpen(false);
  };

  const handleGoogleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    const res = loginWithGoogle(gName, gEmail);
    if (!res.ok) {
      setError(res.error || 'Google sign-in failed.');
      return;
    }
    setGoogleChooserOpen(false);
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
            <div className="p-3 rounded-xl bg-[#93000A]/30 border border-[#FFB4AB]/30 text-xs text-[#FFB4AB]">
              {error}
            </div>
          )}
          {message && (
            <div className="p-3 rounded-xl bg-[#4ADE80]/15 border border-[#4ADE80]/30 text-xs text-[#4ADE80]">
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
                    placeholder="e.g. Arjun Kumar"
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

              <button
                type="button"
                disabled={loading}
                onClick={handleContinueWithGoogle}
                className="w-full py-2.5 px-4 rounded-xl bg-[#272A31] text-white border border-[#44474F]/60 text-sm font-medium hover:bg-[#32353C] transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
              >
                <GoogleGIcon className="w-4 h-4 shrink-0" />
                Continue with Google
              </button>
            </>
          )}
        </div>
      </motion.div>

      {/* Google Account Chooser Modal */}
      <AnimatePresence>
        {googleChooserOpen && (
          <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0, scale: 0.96, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.96, y: 8 }}
              className="w-full max-w-sm rounded-3xl bg-[#191C23] border border-[#44474F]/60 shadow-2xl overflow-hidden"
            >
              <header className="px-5 py-4 border-b border-[#44474F]/40 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <GoogleGIcon className="w-5 h-5" />
                  <div>
                    <h2 className="text-sm font-semibold text-white">Choose an account</h2>
                    <p className="text-[11px] text-[#A9ABB4]">to continue to MotoTrack</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setGoogleChooserOpen(false)}
                  aria-label="Close Google account chooser"
                  className="w-7 h-7 rounded-lg bg-[#272A31] text-[#A9ABB4] hover:text-white flex items-center justify-center"
                >
                  <X className="w-4 h-4" />
                </button>
              </header>

              <div className="p-4 flex flex-col gap-2">
                {savedGoogleAccounts.length > 0 && !addingAnotherGoogle && (
                  <>
                    {savedGoogleAccounts.map((acc) => (
                      <button
                        key={acc.id}
                        type="button"
                        onClick={() => handleSelectSavedGoogle(acc)}
                        className="w-full p-3 rounded-2xl bg-[#10131A] hover:bg-[#272A31] border border-[#44474F]/40 flex items-center gap-3 text-left transition-colors"
                      >
                        <div className="w-9 h-9 rounded-full bg-[#FF5A1F] text-[#0B0E15] font-bold text-sm flex items-center justify-center shrink-0">
                          {(acc.name || acc.email)[0].toUpperCase()}
                        </div>
                        <div className="min-w-0 flex-1">
                          <p className="text-sm font-medium text-white truncate">{acc.name}</p>
                          <p className="text-xs text-[#A9ABB4] truncate">{acc.email}</p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#8E9099] shrink-0" />
                      </button>
                    ))}
                    <button
                      type="button"
                      onClick={() => setAddingAnotherGoogle(true)}
                      className="w-full p-3 rounded-2xl border border-dashed border-[#44474F]/60 hover:bg-[#272A31]/50 flex items-center gap-3 text-left text-xs font-medium text-[#E0E2EC] transition-colors mt-1"
                    >
                      <div className="w-8 h-8 rounded-full bg-[#272A31] flex items-center justify-center shrink-0">
                        <Plus className="w-4 h-4 text-[#FF5A1F]" />
                      </div>
                      Use another Google account
                    </button>
                  </>
                )}

                {addingAnotherGoogle && (
                  <form onSubmit={handleGoogleSubmit} className="flex flex-col gap-3">
                    <p className="text-xs text-[#A9ABB4]">
                      Sign in with your Google account to create or restore your MotoTrack garage.
                    </p>
                    <input
                      type="text"
                      required
                      value={gName}
                      onChange={(e) => setGName(e.target.value)}
                      placeholder="Full Name (e.g. Siva)"
                      className="w-full rounded-xl bg-[#10131A] border border-[#44474F]/60 px-3 py-2 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
                    />
                    <input
                      type="email"
                      required
                      value={gEmail}
                      onChange={(e) => setGEmail(e.target.value)}
                      placeholder="yourname@gmail.com"
                      className="w-full rounded-xl bg-[#10131A] border border-[#44474F]/60 px-3 py-2 text-xs text-white focus:border-[#FF5A1F] focus:outline-none"
                    />
                    <div className="flex items-center justify-between pt-1">
                      {savedGoogleAccounts.length > 0 ? (
                        <button
                          type="button"
                          onClick={() => setAddingAnotherGoogle(false)}
                          className="text-xs text-[#A9ABB4] hover:text-white"
                        >
                          Back to saved accounts
                        </button>
                      ) : (
                        <span />
                      )}
                      <button
                        type="submit"
                        className="px-4 py-2 rounded-xl bg-[#FF5A1F] text-[#0B0E15] text-xs font-semibold hover:brightness-110"
                      >
                        Continue
                      </button>
                    </div>
                  </form>
                )}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
