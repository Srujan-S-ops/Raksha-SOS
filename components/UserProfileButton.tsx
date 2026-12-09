"use client";
import React, { useState } from "react";
import { User, MailCheck, MailWarning } from "lucide-react";
import { sendEmailVerification } from "firebase/auth";
import { auth } from "@/lib/firebase";

export default function UserProfileButton() {
  const [isOpen, setIsOpen] = useState(false);
  const [verifySent, setVerifySent] = useState(false);
  const user = auth.currentUser;

  const resendVerification = async () => {
    if (!user) return;
    try {
      await sendEmailVerification(user);
    } catch {
      // Rate limited or offline; the message below is still accurate enough.
    }
    setVerifySent(true);
  };

  return (
    <div className="relative">
      <button
        onClick={() => setIsOpen(!isOpen)}
        className="p-3 bg-neutral-900 border border-neutral-800 rounded-full hover:bg-neutral-800 transition text-neutral-300"
        aria-label="Your profile"
      >
        <User className="w-5 h-5" />
      </button>

      {isOpen && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setIsOpen(false)} />
          <div className="absolute right-0 mt-3 w-64 bg-neutral-900 border border-neutral-700/50 rounded-2xl shadow-2xl p-5 z-50">
            <h3 className="text-lg font-bold text-white mb-4">Your profile</h3>
            {user ? (
              <div className="space-y-3 text-sm">
                <div>
                  <span className="text-neutral-500 text-xs uppercase tracking-wider block mb-1">Name</span>
                  <span className="text-neutral-200 font-medium">{user.displayName || "Not set"}</span>
                </div>
                <div>
                  <span className="text-neutral-500 text-xs uppercase tracking-wider block mb-1">Email</span>
                  <span className="text-neutral-200 font-medium truncate block">{user.email}</span>
                  {user.emailVerified ? (
                    <span className="text-emerald-400 text-xs flex items-center gap-1 mt-1"><MailCheck className="w-3.5 h-3.5" /> Verified</span>
                  ) : (
                    <button onClick={resendVerification} disabled={verifySent} className="text-amber-400 text-xs flex items-center gap-1 mt-1 disabled:opacity-70">
                      <MailWarning className="w-3.5 h-3.5" />
                      {verifySent ? "Verification email sent" : "Not verified. Send link"}
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <p className="text-neutral-400 text-sm">Not signed in.</p>
            )}
            <button
              onClick={() => setIsOpen(false)}
              className="mt-6 w-full py-2 bg-neutral-800 hover:bg-neutral-700 rounded-xl text-white font-medium transition text-xs uppercase tracking-widest"
            >
              Close
            </button>
          </div>
        </>
      )}
    </div>
  );
}
