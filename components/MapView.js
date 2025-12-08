'use client';

import { useEffect, useState } from 'react';
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet';
import L from 'leaflet';

// Create custom marker icon
const createCustomIcon = (color) => {
  return L.divIcon({
    className: 'custom-marker',
    html: `<div style="
      background-color: ${color};
      width: 32px;
      height: 32px;
      border-radius: 50% 50% 50% 0;
      transform: rotate(-45deg);
      border: 3px solid white;
      box-shadow: 0 2px 8px rgba(0,0,0,0.3);
    "></div>`,
    iconSize: [32, 32],
    iconAnchor: [16, 32],
    popupAnchor: [0, -32],
  });
};

// Map click handler component
function MapClickHandler({ onMapClick }) {
  useMapEvents({
    click: (e) => {
      onMapClick(e.latlng);
    },
  });
  return null;
}

// Emotion colors
const EMOTIONS = [
  { name: 'love', color: '#ef4444' },
  { name: 'loss', color: '#6366f1' },
  { name: 'growth', color: '#22c55e' },
  { name: 'joy', color: '#f59e0b' },
  { name: 'gratitude', color: '#ec4899' },
  { name: 'healing', color: '#14b8a6' },
];

const getEmotionColor = (emotions) => {
  if (!emotions || emotions.length === 0) return '#6366f1';
  const emotion = EMOTIONS.find(e => e.name === emotions[0]);
  return emotion?.color || '#6366f1';
};

export default function MapView({ memories, onMapClick, onMarkerClick }) {
  const [icons, setIcons] = useState({});

  useEffect(() => {
    // Pre-create icons for all emotion colors
    const newIcons = {};
    EMOTIONS.forEach(emotion => {
      newIcons[emotion.color] = createCustomIcon(emotion.color);
    });
    newIcons['#6366f1'] = createCustomIcon('#6366f1'); // default
    setIcons(newIcons);
  }, []);

  return (
    <MapContainer
      center={[20, 0]}
      zoom={2}
      className="h-full w-full"
      scrollWheelZoom={true}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
      />
      <MapClickHandler onMapClick={onMapClick} />
      {memories.map((memory) => {
        const color = getEmotionColor(memory.emotions);
        return (
          <Marker
            key={memory.id}
            position={[memory.lat, memory.lng]}
            icon={icons[color] || icons['#6366f1']}
            eventHandlers={{
              click: () => onMarkerClick(memory),
            }}
          />
        );
      })}
    </MapContainer>
  );
}
