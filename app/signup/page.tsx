"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } from 'firebase/auth';
import { ref, set, serverTimestamp } from 'firebase/database';
import { auth, db } from '@/lib/firebase';
import { friendlyAuthError, passwordProblem } from '@/lib/authErrors';
import RakshaLogo from '@/components/RakshaLogo';
import Link from 'next/link';
import { LEGAL } from '@/lib/legal';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [agreed, setAgreed] = useState(false);
  const router = useRouter();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError(`Please confirm you are ${LEGAL.minAge} or older and agree to the Terms and Privacy Policy.`);
      return;
    }
    setLoading(true);

    const cleanName = name.trim().slice(0, 60);
    if (!cleanName) {
      setError('Please enter your name.');
      setLoading(false);
      return;
    }
    const pwIssue = passwordProblem(password);
    if (pwIssue) {
      setError(pwIssue);
      setLoading(false);
      return;
    }

    try {
      const { user } = await createUserWithEmailAndPassword(auth, email.trim(), password);
      await updateProfile(user, { displayName: cleanName });
      // Only the name is stored in the database; email stays in Firebase Auth.
      await set(ref(db, `users/${user.uid}/profile`), { name: cleanName });
      // Record of consent (age + terms version + server time), required by the DPDP Act.
      await set(ref(db, `users/${user.uid}/consent`), { terms: LEGAL.termsVersion, adult: true, acceptedAt: serverTimestamp() });
      sendEmailVerification(user).catch(() => { /* non-blocking */ });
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
          <RakshaLogo className="w-14 h-14 text-rose-500 mb-4" />
          <h1 className="text-3xl font-bold mb-2">Create your account</h1>
          <p className="text-slate-400">Set up Raksha in under a minute.</p>
        </div>

        {error && (
          <div className="p-4 bg-red-900/50 border border-red-500 rounded-2xl text-red-200 text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSignUp} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium text-slate-300">Full Name</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              maxLength={60}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all outline-none"
              placeholder="Jane Doe"
            />
          </div>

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
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3 bg-slate-900 border border-slate-800 rounded-xl focus:ring-2 focus:ring-rose-500 focus:border-rose-500 transition-all outline-none"
              placeholder="••••••••"
              minLength={8}
            />
            <p className="text-xs text-slate-500">At least 8 characters, with letters and numbers.</p>
          </div>

          <label htmlFor="agree" className="flex items-start gap-3 text-sm text-slate-300 cursor-pointer">
            <input
              id="agree"
              type="checkbox"
              checked={agreed}
              onChange={(e) => setAgreed(e.target.checked)}
              className="mt-0.5 w-5 h-5 shrink-0 accent-rose-600"
            />
            <span>
              I am {LEGAL.minAge} or older and agree to the{' '}
              <Link href="/terms" className="underline underline-offset-2 text-slate-100">Terms of Use</Link> and{' '}
              <Link href="/privacy#policy" className="underline underline-offset-2 text-slate-100">Privacy Policy</Link>.
            </span>
          </label>

          <button
            type="submit"
            disabled={loading || !agreed}
            className="w-full py-4 bg-rose-600 hover:bg-rose-500 text-white rounded-2xl font-bold text-lg disabled:opacity-50 transition-all"
          >
            {loading ? 'Creating...' : 'Create Account'}
          </button>
        </form>

        <p className="text-xs text-slate-500 text-center leading-relaxed">
          Raksha is not an emergency service: in danger, call 112. Your location is shared only during an alert or safe walk, and only with contacts you approve.{' '}
          <Link href="/privacy" className="underline underline-offset-2">How we protect you</Link>
        </p>

        <p className="text-center text-slate-400">
          Already have an account?{' '}
          <Link href="/login" className="text-rose-400 font-semibold hover:underline">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}
