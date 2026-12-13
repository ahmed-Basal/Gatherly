'use client';

import React from 'react';
import { MapContainer, TileLayer, Marker, Popup } from 'react-leaflet';
import L from 'leaflet';
import Link from 'next/link';
import { Box, Typography } from '@mui/material';

const emeraldMarkerIcon = L.divIcon({
  className: 'gatherly-emerald-pin',
  html: `<div style="width:18px;height:18px;border-radius:50%;background:#059669;border:3px solid #ffffff;box-shadow:0 3px 10px rgba(6,78,59,0.45);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export interface MapMarkerPoint {
  id: string;
  title: string;
  city: string;
  venue: string;
  latitude: number;
  longitude: number;
}

export default function EventMap({
  points,
  height = 380,
  zoom = 12,
}: {
  points: MapMarkerPoint[];
  height?: number;
  zoom?: number;
}) {
  const center: [number, number] =
    points.length === 1
      ? [points[0].latitude, points[0].longitude]
      : points.length > 1
        ? [
            points.reduce((sum, p) => sum + p.latitude, 0) / points.length,
            points.reduce((sum, p) => sum + p.longitude, 0) / points.length,
          ]
        : [51.5074, -0.1278];

  const effectiveZoom = points.length > 1 ? 2 : zoom;

  return (
    <Box sx={{ height, width: '100%', borderRadius: 3, overflow: 'hidden' }}>
      <MapContainer
        center={center}
        zoom={effectiveZoom}
        scrollWheelZoom={false}
        style={{ height: '100%', width: '100%' }}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png"
        />
        {points.map((point) => (
          <Marker
            key={point.id}
            position={[point.latitude, point.longitude]}
            icon={emeraldMarkerIcon}
          >
            <Popup>
              <Box sx={{ minWidth: 160 }}>
                <Typography variant="subtitle2" fontWeight={700} sx={{ mb: 0.4 }}>
                  <Link href={`/activities/${point.id}`} style={{ color: '#064E3B', textDecoration: 'none' }}>
                    {point.title}
                  </Link>
                </Typography>
                <Typography variant="caption" color="text.secondary" display="block">
                  {point.city} · {point.venue}
                </Typography>
              </Box>
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </Box>
  );
}
