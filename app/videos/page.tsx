"use client";
import { t } from '@/lib/i18n';
import { PageHeader } from '@/components/ui';
import React from 'react';
import { ExternalLink } from 'lucide-react';

export default function DefenseVideosPage() {
  const videos = [
    {
      id: "KVpxP3ZZtAc",
      title: "5 Self-Defense Moves Every Woman Should Know",
      creator: "Krav Maga Expert"
    },
    {
      id: "M4_8PeMqBgk",
      title: "How To Escape a Bear Hug (Front & Back)",
      creator: "Nick Drossos"
    },
    {
      id: "-V4vEyhWDZ0",
      title: "Basic Escapes from Chokeholds",
      creator: "Gracie Jiu-Jitsu"
    },
    {
      id: "T7aNSRoDCmg",
      title: "What to do if someone grabs your wrist",
      creator: "Self Defense Tutorials"
    }
  ];

  return (
    <div className="min-h-screen pb-page">
      <PageHeader title={t('Self-defence videos')} back />
      <div className="stagger max-w-lg mx-auto px-4 pt-2 space-y-6">

      <div className="flex flex-col gap-6">
        {videos.map((vid) => (
          <div key={vid.id} className="card rounded-2xl overflow-hidden shadow-lg flex flex-col">
            <div className="w-full relative pt-[56.25%] bg-surface-2">
              <iframe 
                src={`https://www.youtube-nocookie.com/embed/${vid.id}`}
                loading="lazy"
                referrerPolicy="strict-origin-when-cross-origin" 
                title={vid.title}
                className="absolute top-0 left-0 w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" 
                allowFullScreen
              />
            </div>
            <div className="p-4 flex justify-between items-start">
              <div>
                <h3 className="font-semibold text-[16px] leading-tight mb-1">{vid.title}</h3>
                <p className="text-tertiary text-xs font-medium">{vid.creator}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <a href="https://www.youtube.com/results?search_query=self+defense+basics" target="_blank" rel="noreferrer" className="mt-8 flex items-center justify-center gap-2 p-4 rounded-xl card text-secondary font-bold hover:bg-fill transition">
        {t('Browse more on YouTube')} <ExternalLink className="w-4 h-4 text-tertiary" />
      </a>
      </div>
    </div>
  );
}
