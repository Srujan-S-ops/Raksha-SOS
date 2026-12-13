"use client";
import { t } from '@/lib/i18n';
import { useRouter } from 'next/navigation';
import { ChevronLeft } from 'lucide-react';

/** Goes to the previous screen, or Home if the page was opened directly. */
export default function BackButton({ fallback = '/' }: { fallback?: string }) {
  const router = useRouter();
  return (
    <button
      type="button"
      aria-label={t('Back')}
      onClick={() => (window.history.length > 1 ? router.back() : router.push(fallback))}
      className="w-10 h-10 rounded-full flex items-center justify-center hover:bg-fill active:bg-fill-strong"
    >
      <ChevronLeft className="w-6 h-6" strokeWidth={2.2} />
    </button>
  );
}
