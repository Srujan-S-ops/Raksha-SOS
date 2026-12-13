"use client";
import { t } from '@/lib/i18n';
import React, { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, Popup, Circle } from 'react-leaflet';
import L from 'leaflet';
import { Shield } from 'lucide-react';
// Bundled with the app instead of loaded from a third-party CDN (no visitor IP leak, works offline).
import markerIcon2x from 'leaflet/dist/images/marker-icon-2x.png';
import markerIcon from 'leaflet/dist/images/marker-icon.png';
import markerShadow from 'leaflet/dist/images/marker-shadow.png';

// Fix Leaflet's default icon path issues in React
L.Icon.Default.mergeOptions({
  iconRetinaUrl: markerIcon2x.src,
  iconUrl: markerIcon.src,
  shadowUrl: markerShadow.src,
});

// Create custom colored icons
const createIcon = (color: string) => {
  return new L.DivIcon({
    html: `<div style="background-color: ${color}; width: 14px; height: 14px; border-radius: 50%; border: 2px solid white; box-shadow: 0 0 10px ${color}"></div>`,
    className: 'custom-leaflet-icon',
    iconSize: [14, 14],
    iconAnchor: [7, 7]
  });
};

const policeIcon = createIcon('#0a66d1'); // Blue
const hospitalIcon = createIcon('#d92d20'); // Red
const fireIcon = createIcon('#e8730c'); // Orange
const pharmacyIcon = createIcon('#1f8a46'); // Green
const govIcon = createIcon('#6b7280'); // Grey
const userIcon = createIcon('#0b0b0d'); // You

interface SafeMapViewerProps {
  userLat: number;
  userLng: number;
}

type OverpassElement = { id: number; lat?: number; lon?: number; center?: { lat: number; lon: number }; tags?: { amenity?: string; name?: string } };

export default function SafeMapViewer({ userLat, userLng }: SafeMapViewerProps) {
  const [places, setPlaces] = useState<{ id: number; lat: number; lon: number; name: string; type?: string; friendlyName: string; icon: L.DivIcon }[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchSafeSpaces = async () => {
      // 2km radius with regex matching for all secure amenities
      const query = `
        [out:json][timeout:25];
        (
          node["amenity"~"^(police|hospital|fire_station|pharmacy|townhall)$"](around:2000, ${userLat}, ${userLng});
          way["amenity"~"^(police|hospital|fire_station|pharmacy|townhall)$"](around:2000, ${userLat}, ${userLng});
        );
        out center;
      `;

      try {
        const res = await fetch('https://overpass-api.de/api/interpreter', {
          method: 'POST',
          body: query
        });
        const data = await res.json();
        
        const mapped = (data.elements as OverpassElement[]).map((el) => {
          const lat = el.lat || el.center?.lat;
          const lon = el.lon || el.center?.lon;
          const type = el.tags?.amenity;
          
          let friendlyName = t('Safe place');
          let icon = policeIcon;
          
          if (type === 'police') { friendlyName = t('Police station'); icon = policeIcon; }
          else if (type === 'hospital') { friendlyName = t('Hospital'); icon = hospitalIcon; }
          else if (type === 'fire_station') { friendlyName = t('Fire station'); icon = fireIcon; }
          else if (type === 'pharmacy') { friendlyName = t('Pharmacy'); icon = pharmacyIcon; }
          else if (type === 'townhall') { friendlyName = t('Government office'); icon = govIcon; }
          
          let name = el.tags?.name || friendlyName;
          
          if (name.toLowerCase() === 'fire' || name.toLowerCase() === 'fire station') {
            name = t('Fire station');
          }
          
          return { id: el.id, lat, lon, name, type, friendlyName, icon };
        }).filter((p): p is typeof p & { lat: number; lon: number } => !!p.lat && !!p.lon);

        setPlaces(mapped);
      } catch (e) {
        console.error("Failed to fetch safe spaces", e);
      } finally {
        setLoading(false);
      }
    };

    fetchSafeSpaces();
  }, [userLat, userLng]);

  return (
    <div className="absolute inset-0 z-0 bg-surface-2">
      {loading && (
        <div className="absolute inset-0 z-[1000] bg-bg/60 backdrop-blur-sm flex items-center justify-center">
          <div className="animate-pulse flex flex-col items-center">
            <Shield className="w-10 h-10 mb-3 text-secondary" />
            <p className="font-semibold text-center px-4">{t('Finding safe places within 2 km…')}</p>
          </div>
        </div>
      )}
      <MapContainer 
        center={[userLat, userLng]} 
        zoom={14} 
        style={{ width: '100%', height: '100%' }}
        zoomControl={false}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          className="map-tiles"
        />

        {/* User Marker */}
        <Marker position={[userLat, userLng]} icon={userIcon}>
          <Popup className="text-black font-bold text-center">{t('You are here')}</Popup>
        </Marker>

        {/* 2km Radius Circle */}
        <Circle 
          center={[userLat, userLng]} 
          radius={2000} 
          pathOptions={{ fillColor: '#0a66d1', fillOpacity: 0.06, color: '#0a66d1', weight: 1 }} 
        />

        {/* Safe Spaces Markers */}
        {places.map((place) => (
          <Marker 
            key={place.id} 
            position={[place.lat, place.lon]} 
            icon={place.icon}
          >
            <Popup className="text-black">
              <div className="font-bold text-sm mb-1">{place.name}</div>
              <div className="text-xs text-[#55555e] font-medium">
                {place.friendlyName}
              </div>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
