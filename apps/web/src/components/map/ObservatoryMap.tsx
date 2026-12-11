'use client';

import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import { useEffect, useRef, useState } from 'react';
import {
  centerForCell,
  resolveFallbackCell,
  type ObservatoryCell,
  type ObservatoryMetric,
} from '../../lib/h3/observatory';
import { H3Layer } from './H3Layer';

const OSM_TILE_URL = 'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
const OSM_ATTRIBUTION =
  '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors';
const INITIAL_ZOOM = 11;
const NEAR_ME_ZOOM = 12;

export interface ObservatoryMapProps {
  cells: readonly ObservatoryCell[];
  metric: ObservatoryMetric;
  /** H3 cell to fly to (near-me lookup); `null` keeps the current view. */
  centerH3?: string | null;
  /**
   * Incremented on every near-me request. Repeat clicks resolve to the same
   * cell string, so without this nonce the fly effect would not re-run after
   * the user dragged the map away.
   */
  centerNonce?: number;
  className?: string;
}

/**
 * Leaflet map centered on Parauapebas-PA with OpenStreetMap tiles.
 * Must be loaded client-side only (`dynamic(..., { ssr: false })` from the
 * screen): Leaflet touches `window` on import. The map instance is created
 * once and kept in state so `H3Layer` can attach to it; changing cells,
 * metric, or center never recreates it.
 */
export function ObservatoryMap({
  cells,
  metric,
  centerH3 = null,
  centerNonce = 0,
  className,
}: ObservatoryMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const [map, setMap] = useState<L.Map | null>(null);

  useEffect(() => {
    const container = containerRef.current;
    if (container === null) {
      return;
    }

    const instance = L.map(container, {
      center: centerForCell(resolveFallbackCell()),
      zoom: INITIAL_ZOOM,
    });
    L.tileLayer(OSM_TILE_URL, {
      attribution: OSM_ATTRIBUTION,
      maxZoom: 19,
    }).addTo(instance);
    setMap(instance);

    const handleResize = () => {
      instance.invalidateSize();
    };
    window.addEventListener('resize', handleResize);

    return () => {
      window.removeEventListener('resize', handleResize);
      instance.remove();
    };
  }, []);

  useEffect(() => {
    if (map !== null && centerH3 !== null) {
      map.flyTo(centerForCell(centerH3), NEAR_ME_ZOOM);
    }
  }, [map, centerH3, centerNonce]);

  return (
    <>
      <div
        ref={containerRef}
        aria-label="Mapa do observatório"
        className={className ?? 'h-80 w-full'}
      />
      <H3Layer map={map} cells={cells} metric={metric} />
    </>
  );
}
