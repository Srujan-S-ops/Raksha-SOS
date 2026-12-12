"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/authErrors';
import { LogIn } from 'lucide-react';
import Link from 'next/link';
import RakshaLogo from '@/components/RakshaLogo';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [info, setInfo] = useState('');
  const router = useRouter();

  const handleReset = async () => {
    setError('');
    setInfo('');
    if (!email.trim()) {
      setError('Enter your email above first, then tap "Forgot password?".');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
    } catch {
      // Ignore: we show the same message either way so nobody can probe which emails have accounts.
    }
    setInfo('If an account exists for that email, a reset link is on its way.');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setInfo('');

    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace('/');
    } catch (err) {
      setError(friendlyAuthError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col min-h-screen bg-slate-950 text-white px-6 justify-center">
      <div className="w-full max-w-sm mx-auto space-y-8">
        <div className="text-center flex flex-col items-center">
          <RakshaLogo className="w-16 h-16 text-rose-500 mb-4" />
          <h1 className="text-4xl font-bold mb-2 tracking-tight">Raksha</h1>
          <p className="text-slate-400">Your personal safety network</p>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-red-900/50 border border-red-500 rounded-2xl text-red-200 text-sm">
            {error}
          </div>
        )}
        {info && (
          <div className="p-4 bg-emerald-900/40 border border-emerald-600 rounded-2xl text-emerald-200 text-sm">
            {info}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium text-slate-300">Email Address</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all outline-none"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium text-slate-300">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all outline-none"
              placeholder="••••••••"
            />
          </div>

          <button type="button" onClick={handleReset} className="text-sm text-slate-400 hover:text-white -mt-2">
            Forgot password?
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-bold text-lg disabled:opacity-50 transition-all flex items-center justify-center gap-2"
          >
            {loading ? 'Signing In...' : (
              <>
                <LogIn className="w-5 h-5" />
                Sign In
              </>
            )}
          </button>
        </form>

        <p className="text-center text-slate-400">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-rose-400 font-semibold hover:underline">
            Sign Up
          </Link>
        </p>
      </div>
    </div>
  );
}
