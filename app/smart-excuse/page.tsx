"use client";
import { t, tk } from '@/lib/i18n';
import { PageHeader, Card } from '@/components/ui';
import React, { useState } from 'react';
import { MessageSquare, Car, HeartCrack, Footprints, RefreshCcw } from 'lucide-react';

type Situation = 'uber' | 'date' | 'walking' | 'party';

const excuses = {
  uber: [
    tk("Hey! Yes, I just shared my live location with you and my brother. He's waiting for me outside the drop-off point right now. See you in 10 minutes!"),
    tk("Hi dad! Yes, I'm in the Uber now. You're tracking the ride, right? Perfect. I'll call you the second I pull up to the driveway."),
    tk("My mom is actually a police officer and she's extremely paranoid, she tracks all my rides. Sorry if my phone keeps pinging!")
  ],
  date: [
    tk("Oh my god, I am so sorry... my roommate just called in a total panic. Our apartment pipe burst and water is everywhere. I have to leave immediately!"),
    tk("I'm so sorry to do this, but my best friend just got into a car accident. She's okay, but she's at the hospital and I need to go get her right now."),
    tk("Hey, my mom just called and there's a family emergency. I really have to take off, I'm so sorry!")
  ],
  walking: [
    tk("Hey! Yeah I'm walking up to your house right now. Come outside and meet me halfway? I see you!"),
    tk("Hi! Yeah, my boyfriend is walking the dog down my street right now, we're about to meet up at the corner."),
    tk("Can you hear me? Yeah, I'm almost there, tell dad to leave the porch light on and open the front door for me.")
  ],
  party: [
    tk("Hey, my ride is here outside right now. I have to go catch them before they leave without me!"),
    tk("I have an incredibly early shift at work tomorrow that I cannot miss. I'm going to have to head out now."),
    tk("My allergies are flaring up really badly right now, I need to go home and get my medication.")
  ]
};

/** A random line for the situation. Kept outside the component: it only runs on a tap. */
function pickExcuse(situation: Situation) {
  const list = excuses[situation];
  return t(list[Math.floor(Math.random() * list.length)]);
}

export default function SmartExcusePage() {
  const [activeSituation, setActiveSituation] = useState<Situation | null>(null);
  const [currentExcuse, setCurrentExcuse] = useState<string>("");

  const generateExcuse = (situation: Situation) => {
    setActiveSituation(situation);
    setCurrentExcuse(pickExcuse(situation));
  };

  const situations: { key: Situation; label: string; icon: React.ReactNode }[] = [
    { key: 'date', label: t('Uncomfortable date'), icon: <HeartCrack className="w-5 h-5" /> },
    { key: 'uber', label: t('Unsafe cab or ride'), icon: <Car className="w-5 h-5" /> },
    { key: 'walking', label: t('Being followed'), icon: <Footprints className="w-5 h-5" /> },
    { key: 'party', label: t('Leaving a party'), icon: <MessageSquare className="w-5 h-5" /> },
  ];

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Exit scripts')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-3 space-y-6">
        <p className="text-secondary text-[15px] leading-relaxed px-1">
          {t('Pick your situation for a believable line you can say or text to leave safely.')}</p>

        <div className="grid grid-cols-2 gap-3">
          {situations.map(({ key, label, icon }) => {
            const active = activeSituation === key;
            return (
              <button
                key={key}
                onClick={() => generateExcuse(key)}
                aria-pressed={active}
                className={`p-4 rounded-[20px] text-left flex flex-col gap-3 ${active ? 'bg-ink text-on-ink' : 'card hover:bg-surface-2'}`}
              >
                <span className={`w-9 h-9 rounded-[10px] flex items-center justify-center ${active ? 'bg-on-ink/15' : 'bg-fill'}`}>{icon}</span>
                <span className="font-semibold text-[15px] leading-tight">{label}</span>
              </button>
            );
          })}
        </div>

        {currentExcuse && (
          <Card key={currentExcuse} className="p-5 anim-rise-in">
            <p className="text-[12px] font-semibold text-tertiary uppercase tracking-[0.06em]">{t('Your script')}</p>
            <p className="text-[19px] leading-relaxed mt-2 tracking-[-0.01em]">&ldquo;{currentExcuse}&rdquo;</p>
            <button
              onClick={() => generateExcuse(activeSituation!)}
              className="mt-5 w-full py-3 rounded-xl chip flex items-center justify-center gap-2 font-semibold text-[15px]"
            >
              <RefreshCcw className="w-4 h-4" /> {t('Another one')}
            </button>
          </Card>
        )}
      </div>
    </div>
  );
}
