"use client";
import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, AlertCircle, Shield, Cross } from 'lucide-react';
import { useLocation } from '@/hooks/useLocation';
import { Screen, PageHeader, Content } from '@/components/ui';

// Leaflet needs the browser, so load the map client-side only.
const SafeMapViewer = dynamic(() => import('@/components/SafeMapViewer'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-slate-900 animate-pulse" />,
});

const LEGEND = [
  { color: 'bg-blue-500', label: 'Police' },
  { color: 'bg-red-500', label: 'Hospital' },
  { color: 'bg-teal-500', label: 'Pharmacy' },
  { color: 'bg-orange-500', label: 'Fire' },
  { color: 'bg-purple-500', label: 'Govt' },
];

export default function SafePlacesPage() {
  const { location, error, startTracking, stopTracking } = useLocation();

  useEffect(() => {
    startTracking();
    return () => stopTracking();
  }, [startTracking, stopTracking]);

  const directions = (query: string) =>
    location
      ? `https://www.google.com/maps/search/${encodeURIComponent(query)}/@${location.lat},${location.lng},15z`
      : `https://www.google.com/maps/search/${encodeURIComponent(query + ' near me')}`;

  return (
    <Screen>
      <PageHeader title="Safe places" subtitle="Help points within 2 km of you." />
      <Content className="space-y-4">
        <div className="h-[55vh] min-h-80 rounded-2xl overflow-hidden border border-slate-800 bg-slate-900 relative">
          {location ? (
            <SafeMapViewer userLat={location.lat} userLng={location.lng} />
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <AlertCircle className="w-10 h-10 text-amber-400 mb-3" />
              <p className="font-semibold">Can&apos;t get your location</p>
              <p className="text-slate-400 text-sm mt-1">Turn on location for Raksha in your phone settings, then come back.</p>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-slate-400">
              <MapPin className="w-8 h-8 mb-3 animate-bounce" />
              Finding your location…
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 px-1">
          {LEGEND.map(l => (
            <span key={l.label} className="flex items-center gap-1.5 text-xs text-slate-400">
              <span className={`w-2.5 h-2.5 rounded-full ${l.color}`} /> {l.label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <a href={directions('police station')} target="_blank" rel="noopener noreferrer"
             className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:bg-slate-800/70 transition">
            <Shield className="w-6 h-6 text-blue-400 mb-2" />
            <p className="font-semibold">Nearest police</p>
            <p className="text-xs text-slate-400">Directions in Maps</p>
          </a>
          <a href={directions('hospital')} target="_blank" rel="noopener noreferrer"
             className="p-4 rounded-2xl bg-slate-900/70 border border-slate-800 hover:bg-slate-800/70 transition">
            <Cross className="w-6 h-6 text-red-400 mb-2" />
            <p className="font-semibold">Nearest hospital</p>
            <p className="text-xs text-slate-400">Directions in Maps</p>
          </a>
        </div>
      </Content>
    </Screen>
  );
}
