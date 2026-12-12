"use client";

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createUserWithEmailAndPassword, updateProfile, sendEmailVerification } from 'firebase/auth';
import { ref, set } from 'firebase/database';
import { auth, db } from '@/lib/firebase';
import { friendlyAuthError, passwordProblem, indianMobile, PENDING_PHONE_KEY } from '@/lib/authErrors';
import RakshaLogo from '@/components/RakshaLogo';
import Link from 'next/link';
import ConsentChecklist from '@/components/ConsentChecklist';
import { NO_CONSENT, allGiven, recordConsent, type ConsentChoices } from '@/lib/consent';

export default function SignUp() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [consent, setConsent] = useState<ConsentChoices>(NO_CONSENT);
  const agreed = allGiven(consent);
  const router = useRouter();

  const handleSignUp = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (!agreed) {
      setError('Please give every confirmation below to create your account.');
      return;
    }
    setLoading(true);

    const cleanName = name.trim().slice(0, 60);
    if (!cleanName) {
      setError('Please enter your name.');
      setLoading(false);
      return;
    }
    const mobile = indianMobile(phone);
    if (!mobile) {
      setError('Enter a valid 10-digit Indian mobile number.');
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
      // Record of consent (each confirmation, document versions, server time), required by the DPDP Act.
      // Kept on the phone first; normally in the database within a moment, otherwise sent when back online.
      const { synced } = await recordConsent(user.uid, consent);
      await Promise.race([synced, new Promise(r => setTimeout(r, 8000))]);
      sendEmailVerification(user).catch(() => { /* can be resent from /verify */ });
      // The number is confirmed by SMS on the next screen.
      try { sessionStorage.setItem(PENDING_PHONE_KEY, mobile); } catch { /* storage blocked: typed again there */ }
      router.replace('/verify');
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
          <RakshaLogo className="w-14 h-14 text-sos mb-4" />
          <h1 className="text-[30px] leading-tight font-bold mb-1.5 tracking-[-0.025em]">Create your account</h1>
          <p className="text-secondary">Set up Raksha in under a minute.</p>
        </div>

        {error && (
          <div className="p-4 bg-sos/10 rounded-2xl text-sos text-sm">
            {error}
          </div>
        )}

        <form onSubmit={handleSignUp} className="space-y-5">
          <div className="space-y-2">
            <label htmlFor="name" className="text-sm font-medium text-secondary">Full name</label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              maxLength={60}
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-3.5 field rounded-2xl text-[16px]"
              placeholder="Jane Doe"
            />
          </div>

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
            <label htmlFor="phone" className="text-sm font-medium text-secondary">Mobile number</label>
            <div className="flex items-center gap-2">
              <span className="field rounded-2xl px-3.5 py-3.5 text-[16px] text-secondary">+91</span>
              <input
                id="phone"
                type="tel"
                inputMode="numeric"
                autoComplete="tel-national"
                maxLength={16}
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                className="w-full px-4 py-3.5 field rounded-2xl text-[16px]"
                placeholder="98765 43210"
              />
            </div>
            <p className="text-xs text-tertiary">We&apos;ll send a code by SMS to confirm it. Your number is never shown to other users.</p>
          </div>

          <div className="space-y-2">
            <label htmlFor="password" className="text-sm font-medium text-secondary">Password</label>
            <input
              id="password"
              type="password"
              autoComplete="new-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-3.5 field rounded-2xl text-[16px]"
              placeholder="••••••••"
              minLength={8}
            />
            <p className="text-xs text-tertiary">At least 8 characters, with letters and numbers.</p>
          </div>

          <ConsentChecklist value={consent} onChange={setConsent} />

          <button
            type="submit"
            disabled={loading || !agreed}
            className="w-full py-4 bg-ink text-on-ink hover:opacity-90 rounded-2xl font-semibold text-[17px] disabled:opacity-40"
          >
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>

        <p className="text-xs text-tertiary text-center leading-relaxed">
          Raksha is not an emergency service: in danger, call 112. Your location is shared only during an alert or safe walk, and only with contacts you approve.{' '}
          <Link href="/legal" className="underline underline-offset-2">Legal documents</Link>
        </p>

        <p className="text-center text-secondary">
          Already have an account?{' '}
          <Link href="/login" className="text-fg font-semibold underline underline-offset-2">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
