'use client';

import dynamic from 'next/dynamic';
import { ObservatoryScreen } from '@/components/map/ObservatoryScreen';
import type { ObservatoryMapProps } from '@/components/map/ObservatoryMap';
import { parseFallbackCoordinates } from '@/lib/h3/observatory';
import { ObservatoryService } from '@/services/observatory';
import { apiClient } from '@/services/auth';

const ObservatoryMap = dynamic(
  () =>
    import('@/components/map/ObservatoryMap').then(
      (module) => module.ObservatoryMap,
    ),
  {
    ssr: false,
    loading: () => (
      <div
        role="status"
        className="flex h-[50dvh] min-h-[320px] w-full items-center justify-center rounded-card border border-default bg-surface text-sm text-muted"
      >
        Carregando mapa…
      </div>
    ),
  },
);

const observatoryService = new ObservatoryService(apiClient);

const fallbackCoordinates = parseFallbackCoordinates({
  NEXT_PUBLIC_MAP_FALLBACK_LAT: process.env.NEXT_PUBLIC_MAP_FALLBACK_LAT,
  NEXT_PUBLIC_MAP_FALLBACK_LNG: process.env.NEXT_PUBLIC_MAP_FALLBACK_LNG,
});

export default function HomePage() {
  return (
    <ObservatoryScreen
      service={observatoryService}
      fallbackCoordinates={fallbackCoordinates}
      renderMap={(props: ObservatoryMapProps) => (
        <ObservatoryMap {...props} />
      )}
    />
  );
}
