"use client";
import { t } from '@/lib/i18n';
import React, { useEffect } from 'react';
import dynamic from 'next/dynamic';
import { MapPin, AlertCircle, Shield, Cross } from 'lucide-react';
import { useLocation } from '@/hooks/useLocation';
import { Screen, PageHeader, Content } from '@/components/ui';

// Leaflet needs the browser, so load the map client-side only.
const SafeMapViewer = dynamic(() => import('@/components/SafeMapViewer'), {
  ssr: false,
  loading: () => <div className="w-full h-full bg-surface-2 animate-pulse" />,
});

const LEGEND = [
  { color: 'bg-[#0a66d1]', label: 'Police' },
  { color: 'bg-[#d92d20]', label: 'Hospital' },
  { color: 'bg-[#1f8a46]', label: 'Pharmacy' },
  { color: 'bg-[#e8730c]', label: 'Fire' },
  { color: 'bg-[#6b7280]', label: 'Govt' },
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
      <PageHeader title={t('Safe places')} subtitle={t('Help points within 2 km of you.')} />
      <Content className="space-y-4">
        <div className="h-[55vh] min-h-80 rounded-2xl overflow-hidden border border-line bg-surface-2 relative">
          {location ? (
            <SafeMapViewer userLat={location.lat} userLng={location.lng} />
          ) : error ? (
            <div className="h-full flex flex-col items-center justify-center p-6 text-center">
              <AlertCircle className="w-10 h-10 text-warn mb-3" />
              <p className="font-semibold">{t('Can\'t get your location')}</p>
              <p className="text-secondary text-sm mt-1">{t('Turn on location for Raksha in your phone settings, then come back.')}</p>
            </div>
          ) : (
            <div className="h-full flex flex-col items-center justify-center text-secondary">
              <MapPin className="w-8 h-8 mb-3 animate-bounce" />
              {t('Finding your location…')}
            </div>
          )}
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 px-1">
          {LEGEND.map(l => (
            <span key={l.label} className="flex items-center gap-1.5 text-xs text-secondary">
              <span className={`w-2.5 h-2.5 rounded-full ${l.color}`} /> {l.label}
            </span>
          ))}
        </div>

        <div className="grid grid-cols-2 gap-3">
          <a href={directions('police station')} target="_blank" rel="noopener noreferrer"
             className="p-4 rounded-2xl card hover:bg-fill transition">
            <Shield className="w-6 h-6 text-info mb-2" />
            <p className="font-semibold">{t('Nearest police')}</p>
            <p className="text-xs text-secondary">{t('Directions in Maps')}</p>
          </a>
          <a href={directions('hospital')} target="_blank" rel="noopener noreferrer"
             className="p-4 rounded-2xl card hover:bg-fill transition">
            <Cross className="w-6 h-6 text-sos mb-2" />
            <p className="font-semibold">{t('Nearest hospital')}</p>
            <p className="text-xs text-secondary">{t('Directions in Maps')}</p>
          </a>
        </div>
      </Content>
    </Screen>
  );
}
