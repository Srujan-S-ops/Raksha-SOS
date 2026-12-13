"use client";
import { t } from '@/lib/i18n';
import React, { useState, useEffect } from 'react';
import { useRingtone } from '@/hooks/useRingtone';
import { Phone, PhoneOff, MicOff, Grid, Volume2, Plus, Video, User } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function FakeCallPage() {
  const router = useRouter();
  const [caller] = useState('Mom');
  const [status, setStatus] = useState<'idle' | 'incoming' | 'active' | 'ended'>('idle');
  const [time, setTime] = useState(0);
  const { playRingtone, stopRingtone } = useRingtone();

  useEffect(() => {
    if (status === 'ended' || status === 'idle' || status === 'active') {
      stopRingtone();
    }
  }, [status, stopRingtone]);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    if (status === 'active') {
      interval = setInterval(() => {
        setTime(t => t + 1);
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [status]);

  const triggerCall = () => {
    setStatus('incoming');
    playRingtone(); // Called synchronously during the user gesture!
  };

  const handleAccept = () => setStatus('active');
  const handleDecline = () => {
    setStatus('ended');
    setTimeout(() => {
      router.push('/');
    }, 1500);
  };

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m.toString().padStart(2, '0')}:${s.toString().padStart(2, '0')}`;
  };

  if (status === 'ended') {
    return (
      <div className="min-h-screen bg-black flex items-center justify-center">
        <p className="text-neutral-500 font-semibold text-xl">{t('Call Ended')}</p>
      </div>
    );
  }

  if (status === 'idle') {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 text-center">
        <Link href="/tools" className="absolute left-4 px-3 py-2 rounded-full chip text-[15px] font-medium" style={{ top: 'calc(var(--safe-area-inset-top, env(safe-area-inset-top)) + 1rem)' }}>{t('Close')}</Link>
        <div className="w-20 h-20 bg-safe/12 rounded-full flex items-center justify-center mb-7">
          <Phone className="w-9 h-9 text-safe" />
        </div>
        <h1 className="text-[30px] font-bold mb-3 tracking-[-0.025em]">{t('Fake incoming call')}</h1>
        <p className="text-secondary mb-10 max-w-xs leading-relaxed">
          {t('Your phone will show an incoming call and ring, giving you a reason to step away.')}</p>
        <button
          onClick={triggerCall}
          className="bg-safe-fill text-white font-semibold py-4 px-10 rounded-full text-[17px] w-full max-w-xs shadow-[inset_0_1px_0_rgb(255_255_255/0.22)]"
        >
          {t('Ring my phone')}</button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#3a3a3c] to-black text-white flex flex-col items-center justify-between pb-16 pt-32 px-6 font-sans">
      
      {/* Caller Info */}
      <div className="text-center w-full">
        <h1 className="text-4xl font-medium mb-3 tracking-tight">{caller}</h1>
        <p className="text-lg text-white/60 font-light">
          {status === 'incoming' ? 'mobile' : formatTime(time)}
        </p>
      </div>

      {/* Active Call UI Grid */}
      {status === 'active' && (
        <div className="w-full max-w-[280px] mb-8 mt-auto">
          <div className="grid grid-cols-3 gap-y-10 gap-x-6">
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white active:text-black transition">
                <MicOff className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/80">{t('mute')}</span>
            </div>
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white active:text-black transition">
                <Grid className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/80">{t('keypad')}</span>
            </div>
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white active:text-black transition">
                <Volume2 className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/80">{t('speaker')}</span>
            </div>
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white active:text-black transition">
                <Plus className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/80">{t('add call')}</span>
            </div>
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white/40 transition">
                <Video className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/40">{t('FaceTime')}</span>
            </div>
            <div className="flex flex-col items-center gap-2 group cursor-pointer">
              <button className="w-[72px] h-[72px] rounded-full bg-white/15 flex items-center justify-center text-white active:bg-white active:text-black transition">
                <User className="w-7 h-7" />
              </button>
              <span className="text-[13px] text-white/80">{t('contacts')}</span>
            </div>
          </div>
        </div>
      )}

      {/* Main Bottom Actions */}
      <div className={`w-full max-w-[280px] flex px-2 ${status === 'incoming' ? 'justify-between' : 'justify-center'} mt-auto pb-8`}>
        
        {status === 'incoming' ? (
          <>
            <div className="flex flex-col items-center gap-3">
              <button 
                onClick={handleDecline}
                className="w-[76px] h-[76px] rounded-full bg-red-500 hover:bg-red-400 flex items-center justify-center transform active:scale-95 transition"
              >
                <PhoneOff className="w-9 h-9 text-white" />
              </button>
              <span className="text-white text-sm">{t('Decline')}</span>
            </div>
            <div className="flex flex-col items-center gap-3">
              <button 
                onClick={handleAccept}
                className="w-[76px] h-[76px] rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center transform active:scale-95 transition"
              >
                <Phone className="w-9 h-9 text-white animate-pulse" />
              </button>
              <span className="text-white text-sm">{t('Accept')}</span>
            </div>
          </>
        ) : (
          <button 
            onClick={handleDecline}
            className="w-[76px] h-[76px] rounded-full bg-red-500 hover:bg-red-400 flex items-center justify-center transform active:scale-95 transition mt-4"
          >
            <PhoneOff className="w-9 h-9 text-white" />
          </button>
        )}
      </div>
      
    </div>
  );
}
