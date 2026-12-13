"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { signInWithEmailAndPassword, sendPasswordResetEmail } from 'firebase/auth';
import { auth } from '@/lib/firebase';
import { friendlyAuthError } from '@/lib/authErrors';
import { LogIn } from 'lucide-react';
import Link from 'next/link';
import RakshaLogo from '@/components/RakshaLogo';
import { motion } from 'motion/react';
import { Button, Notice, inputCls } from '@/components/ui';
import { list, listItem } from '@/lib/motion';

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
    <div className="flex flex-col min-h-screen px-5 justify-center pt-safe pb-safe">
      <motion.div className="w-full max-w-sm mx-auto space-y-7 py-10" variants={list} initial="hidden" animate="show">
        <motion.div variants={listItem} className="text-center flex flex-col items-center">
          <span className="w-[84px] h-[84px] rounded-[26px] glass-elevated flex items-center justify-center mb-6">
            <RakshaLogo className="w-12 h-12 text-sos" />
          </span>
          <h1 className="t-hero">Raksha</h1>
          <p className="text-secondary font-medium mt-1.5">Your personal safety network</p>
        </motion.div>

        {error && (
          <Notice tone="sos" role="alert">{error}</Notice>
        )}
        {info && (
          <Notice tone="safe" role="status">{info}</Notice>
        )}

        <motion.form variants={listItem} onSubmit={handleLogin} className="glass rounded-[28px] p-5 space-y-5">
          <div className="space-y-2">
            <label htmlFor="email" className="block text-[14px] font-semibold text-secondary">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputCls}
              placeholder="you@example.com"
            />
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="block text-[14px] font-semibold text-secondary">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className={inputCls}
              placeholder="••••••••"
            />
          </div>

          <button type="button" onClick={handleReset} className="text-[14px] font-semibold text-secondary hover:text-fg -mt-1 min-h-[44px] -my-2">
            Forgot password?
          </button>

          <Button type="submit" variant="primary" loading={loading}>
            {loading ? 'Signing in…' : <><LogIn className="w-5 h-5" /> Sign in</>}
          </Button>
        </motion.form>

        <motion.p variants={listItem} className="text-center text-secondary font-medium">
          Don&apos;t have an account?{' '}
          <Link href="/signup" className="text-fg font-semibold underline underline-offset-2">
            Sign up
          </Link>
        </motion.p>
      </motion.div>
    </div>
  );
}
