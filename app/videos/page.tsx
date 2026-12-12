"use client";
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
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-28">
      <PageHeader title="Self-defence videos" back />
      <div className="max-w-lg mx-auto px-4 pt-2 space-y-6">

      <div className="flex flex-col gap-6">
        {videos.map((vid) => (
          <div key={vid.id} className="bg-slate-900 border border-slate-800 rounded-2xl overflow-hidden shadow-lg flex flex-col">
            <div className="w-full relative pt-[56.25%] bg-slate-950">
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
                <h3 className="text-white font-bold text-base leading-tight mb-1">{vid.title}</h3>
                <p className="text-slate-500 text-xs font-semibold uppercase tracking-wider">{vid.creator}</p>
              </div>
            </div>
          </div>
        ))}
      </div>
      
      <a href="https://www.youtube.com/results?search_query=women+self+defense" target="_blank" rel="noreferrer" className="mt-8 flex items-center justify-center gap-2 p-4 rounded-xl bg-slate-900 border border-slate-800 text-slate-300 font-bold hover:bg-slate-800 transition">
        Browse More on YouTube <ExternalLink className="w-4 h-4 text-slate-500" />
      </a>
      </div>
    </div>
  );
}
