"use client";
import { useRouter } from 'next/navigation';
import { ArrowLeft } from 'lucide-react';

/** Goes to the previous screen, or Home if the page was opened directly. */
export default function BackButton({ fallback = '/' }: { fallback?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label="Back"
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className="p-2 -ml-2 rounded-full hover:bg-white/[0.07] active:bg-white/10 transition"
    >
      <ArrowLeft className="w-6 h-6" />
    </button>
  );
}
