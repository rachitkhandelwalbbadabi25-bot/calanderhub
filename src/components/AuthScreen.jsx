import React, { useState } from 'react';
import { CalendarDays, Lock, ArrowRight, ShieldCheck, AlertCircle } from 'lucide-react';
import { loginWithId, signUpMember, loginWithGoogle } from '../lib/api';
import { isFirebaseConfigured } from '../lib/firebase';

export default function AuthScreen({ onAuthenticated }) {
  const [mode, setMode] = useState('signin'); // 'signin' | 'signup'
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [department, setDepartment] = useState('Media');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const user =
        mode === 'signin'
          ? await loginWithId(username, password)
          : await signUpMember({ username, password, name, department, title });
      onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setError('');
    setLoading(true);
    try {
      const user = await loginWithGoogle();
      if (user) onAuthenticated(user);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-[#F7F8FA] flex flex-col lg:flex-row">
      {/* Mobile-first: Auth Form appears first on phones, right side on desktop */}
      <div className="order-1 lg:order-2 flex-1 flex items-center justify-center p-5 sm:p-10 lg:p-12 bg-white lg:bg-transparent border-b lg:border-b-0 border-zinc-200">
        <div className="w-full max-w-sm">
          {/* Mobile Brand Header */}
          <div className="flex lg:hidden items-center gap-2.5 mb-6">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <CalendarDays className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base text-zinc-950">CouncilFlow</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600">
              NHRDN 2026
            </span>
          </div>

          {!isFirebaseConfigured && (
            <div className="mb-5 p-3.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1.5">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertCircle className="w-4 h-4 text-amber-600 shrink-0" />
                Firebase Config Needed
              </div>
              <p className="text-[11px] text-amber-800 leading-relaxed">
                Add your Firebase Web App keys to <code className="font-mono bg-amber-100 px-1 rounded">.env.local</code> (or Vercel Environment Variables) and enable <strong>Email/Password</strong> in Firebase Auth + <strong>Firestore</strong>.
              </p>
            </div>
          )}

          <div className="mb-6">
            <h2 className="font-display text-2xl font-bold text-zinc-950">
              {mode === 'signin' ? 'Sign in' : 'Create / Activate ID'}
            </h2>
            <p className="text-xs text-zinc-500 mt-1">
              {mode === 'signin'
                ? 'Sign in with your registered council Email ID and private password.'
                : 'Use your official NHRDN Email ID and set your own private password.'}
            </p>
          </div>

          <div className="grid grid-cols-2 p-1 rounded-lg bg-zinc-200/70 mb-5">
            <button
              type="button"
              onClick={() => {
                setMode('signin');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                mode === 'signin' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('signup');
                setError('');
              }}
              className={`py-2 text-xs font-semibold rounded-md transition cursor-pointer ${
                mode === 'signup' ? 'bg-white text-zinc-950 shadow-xs' : 'text-zinc-600 hover:text-zinc-900'
              }`}
            >
              Sign Up
            </button>
          </div>

          {error && (
            <div className="mb-4 px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium">
              {error}
            </div>
          )}

          <button
            type="button"
            disabled={loading || !isFirebaseConfigured}
            onClick={handleGoogleSignIn}
            className="w-full py-2.5 px-4 rounded-lg border border-zinc-300 bg-white hover:bg-zinc-50 text-zinc-900 font-semibold text-sm flex items-center justify-center gap-2.5 transition disabled:opacity-60 cursor-pointer shadow-xs mb-4"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
              />
              <path
                fill="#34A853"
                d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
              />
              <path
                fill="#FBBC05"
                d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"
              />
              <path
                fill="#EA4335"
                d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"
              />
            </svg>
            Continue with Google
          </button>

          <div className="relative flex items-center my-4">
            <div className="flex-grow border-t border-zinc-200" />
            <span className="shrink-0 px-3 text-[11px] font-medium text-zinc-400 uppercase tracking-wider">
              or with email
            </span>
            <div className="flex-grow border-t border-zinc-200" />
          </div>

          <form onSubmit={handleSubmit} className="space-y-4">
            {mode === 'signup' && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Full Name</label>
                    <input
                      type="text"
                      required
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Full Name"
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-zinc-700 mb-1">Role / Title</label>
                    <input
                      type="text"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      placeholder="Auto if in directory"
                      className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-medium text-zinc-700 mb-1">Track</label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Media', 'Operations'].map((dept) => (
                      <button
                        key={dept}
                        type="button"
                        onClick={() => setDepartment(dept)}
                        className={`py-2.5 px-3 rounded-lg border text-xs font-semibold transition cursor-pointer ${
                          department === dept
                            ? dept === 'Media'
                              ? 'border-rose-500 bg-rose-50 text-rose-700'
                              : 'border-sky-500 bg-sky-50 text-sky-700'
                            : 'border-zinc-200 bg-white text-zinc-600 hover:bg-zinc-50'
                        }`}
                      >
                        {dept === 'Media' ? 'Media' : 'Operations (Tech)'}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Email ID</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="name@gla.ac.in or Gmail ID"
                className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-zinc-700 mb-1">Password</label>
              <div className="relative">
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="w-full px-3 py-2.5 rounded-lg border border-zinc-300 bg-white text-sm focus:outline-none focus:ring-2 focus:ring-indigo-600/20 focus:border-indigo-600 pr-9"
                />
                <Lock className="w-3.5 h-3.5 text-zinc-400 absolute right-3 top-1/2 -translate-y-1/2" />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading || !isFirebaseConfigured}
              className="w-full py-2.5 px-4 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-sm flex items-center justify-center gap-2 transition disabled:opacity-60 cursor-pointer shadow-xs"
            >
              {loading ? 'Authenticating...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
              <ArrowRight className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>

      {/* Left (Desktop) / Bottom (Mobile): Crisp Product Preview */}
      <div className="order-2 lg:order-1 lg:w-[52%] bg-zinc-50 lg:bg-white lg:border-r border-zinc-200 p-6 sm:p-10 lg:p-16 flex flex-col justify-between">
        <div>
          <div className="hidden lg:flex items-center gap-2.5 mb-10">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 flex items-center justify-center text-white">
              <CalendarDays className="w-4 h-4" />
            </div>
            <span className="font-display font-bold text-base text-zinc-950">CouncilFlow</span>
            <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-zinc-100 text-zinc-600">
              NHRDN Mathura 2026
            </span>
          </div>

          <h1 className="font-display text-2xl sm:text-4xl font-extrabold text-zinc-950 tracking-tight leading-[1.12] max-w-md">
            One shared calendar.
            <span className="text-indigo-600 block mt-1">Clear accountability.</span>
          </h1>
          <p className="text-sm text-zinc-500 mt-3 max-w-md leading-relaxed">
            Media &amp; Branding, Operations &amp; Tech, and Core Council stay on the exact same page —
            with pre-assigned council permissions and a live GS Control audit log.
          </p>

          <div className="mt-7 rounded-xl border border-zinc-200 bg-white lg:bg-zinc-50/70 p-4 max-w-lg shadow-xs">
            <div className="flex items-center justify-between mb-3 pb-2.5 border-b border-zinc-200/80">
              <span className="text-xs font-semibold text-zinc-900">NHRDN 2026 Shared Schedule</span>
              <div className="flex items-center gap-2 text-[11px] font-medium">
                <span className="inline-flex items-center gap-1 text-rose-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-rose-500" /> Media
                </span>
                <span className="inline-flex items-center gap-1 text-sky-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-sky-500" /> Operations
                </span>
                <span className="inline-flex items-center gap-1 text-amber-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-amber-500" /> Core
                </span>
              </div>
            </div>

            <div className="space-y-2">
              <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-zinc-200/80 border-l-[3px] border-l-rose-500">
                <div>
                  <p className="text-xs font-semibold text-zinc-900">Media &amp; Branding Launch Reel</p>
                  <p className="text-[11px] text-zinc-500">14:00 – 16:00 • Vidhi Bathija</p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-rose-50 text-rose-700">
                  Media
                </span>
              </div>

              <div className="flex items-center justify-between bg-white px-3 py-2 rounded-lg border border-zinc-200/80 border-l-[3px] border-l-sky-500">
                <div>
                  <p className="text-xs font-semibold text-zinc-900">NHRDN Tech &amp; Ops Portal Sync</p>
                  <p className="text-[11px] text-zinc-500">17:00 – 18:30 • Bansham Gupta</p>
                </div>
                <span className="text-[10px] font-semibold px-2 py-0.5 rounded bg-sky-50 text-sky-700">
                  Operations
                </span>
              </div>

              <div className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-indigo-50/70 border border-indigo-100 text-[11px] text-indigo-900">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
                  GS Control: Nrisingha Kripa Das &amp; Sushmita Ma&apos;am
                </span>
                <span className="text-indigo-600 font-mono text-[10px]">Live</span>
              </div>
            </div>
          </div>
        </div>

        <div className="mt-8 pt-5 border-t border-zinc-200/80 text-xs text-zinc-500">
          First time here? Switch to <strong className="text-zinc-800">Sign Up</strong>, enter your official
          council Email ID, and set your own private password. Your council role is assigned automatically.
        </div>
      </div>
    </div>
  );
}
