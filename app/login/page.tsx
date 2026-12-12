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
    <div className="flex flex-col min-h-screen px-6 justify-center">
      <div className="w-full max-w-sm mx-auto space-y-8">
        <div className="text-center flex flex-col items-center">
          <RakshaLogo className="w-16 h-16 text-sos mb-5" />
          <h1 className="text-[34px] leading-tight font-bold mb-1.5 tracking-[-0.03em]">Raksha</h1>
          <p className="text-secondary">Your personal safety network</p>
        </div>

        {error && (
          <div role="alert" className="p-4 bg-sos/10 rounded-2xl text-sos text-sm">
            {error}
          </div>
        )}
        {info && (
          <div className="p-4 bg-safe/10 rounded-2xl text-safe text-sm">
            {info}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-6">
          <div className="space-y-2">
            <label htmlFor="email" className="text-sm font-medium text-secondary">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-3.5 field rounded-2xl text-[16px]"
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium text-secondary">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 field rounded-2xl text-[16px]"
              placeholder="••••••••"
            />
          </div>

          <button type="button" onClick={handleReset} className="text-sm text-secondary hover:text-fg -mt-2">
            Forgot password?
          </button>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-4 bg-ink text-on-ink hover:opacity-90 rounded-2xl font-semibold text-[17px] disabled:opacity-40 flex items-center justify-center gap-2"
          >
            {loading ? 'Signing in…' : (
              <>
                <LogIn className="w-5 h-5" />
                Sign in
              </>
            )}
          </button>
        </form>

        <p className="text-center text-secondary">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-fg font-semibold underline underline-offset-2">
            Sign up
          </Link>
        </p>
      </div>
    </div>
  );
}
