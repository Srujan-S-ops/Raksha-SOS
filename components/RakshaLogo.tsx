"use client";
import React from 'react';

/** Raksha mark: a solid shield in the current colour with a white profile inside. Reads on light and dark. */
export default function RakshaLogo({ className = "w-12 h-12", color = "currentColor" }: { className?: string, color?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" fill={color} stroke={color} strokeWidth="1.5" />
      <path d="M9 14.5c0-1.5 1-2.5 1.5-3 .5-.5.5-1.5.5-1.5s0-1 1-1 1 .5 1 .5S14 8 14 7c0-2-1.5-3-3-3s-3 1.5-3 3c0 2 2 3 2 5v2" stroke="#fff" strokeWidth="1.6" />
      <path d="M11 11.5c-1 1-2 2-2 3.5" stroke="#fff" strokeWidth="1.6" />
    </svg>
  );
}
