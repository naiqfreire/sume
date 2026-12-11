'use client';

import L from 'leaflet';
import { useEffect, useRef } from 'react';
import {
  METRIC_LABELS,
  METRICS,
  boundaryForCell,
  fillForCell,
  type ObservatoryCell,
  type ObservatoryMetric,
} from '../../lib/h3/observatory';

/** Mirrors the `--color-primary` design token (earth; polygon stroke). */
const PRIMARY_STROKE = '#6B4C42';
const FILL_OPACITY = 0.55;
const STROKE_WEIGHT = 1;

export interface H3LayerProps {
  map: L.Map | null;
  cells: readonly ObservatoryCell[];
  metric: ObservatoryMetric;
}

function formatMetricValue(value: number): string {
  return value.toFixed(2).replace('.', ',');
}

function tooltipForCell(cell: ObservatoryCell): string {
  const countLabel = cell.sampleCount === 1 ? 'amostra' : 'amostras';
  const averages = METRICS.map(
    (metric) => `${METRIC_LABELS[metric]}: ${formatMetricValue(cell.averages[metric])}`,
  ).join('<br/>');
  return `<strong>${cell.sampleCount} ${countLabel}</strong><br/>${averages}`;
}

/**
 * Synchronizes H3 cell polygons on a Leaflet map instance. Each cell is
 * drawn as a hexagon (never a point/marker) colored by the selected metric:
 * fixed pH acidity classes for pH, the dynamic five-step scale otherwise
 * (see `fillForCell`); the tooltip shows the sample count and the cell
 * averages in pt-BR. Only numbers and fixed labels reach the tooltip HTML —
 * no user-supplied markup.
 */
export function H3Layer({ map, cells, metric }: H3LayerProps) {
  const groupRef = useRef<L.LayerGroup | null>(null);

  useEffect(() => {
    if (map === null) {
      return;
    }
    if (groupRef.current === null) {
      groupRef.current = L.layerGroup().addTo(map);
    }

    const group = groupRef.current;
    group.clearLayers();
    for (const cell of cells) {
      const layer = L.polygon(boundaryForCell(cell.h3Index), {
        color: PRIMARY_STROKE,
        weight: STROKE_WEIGHT,
        fillColor: fillForCell(cell, cells, metric),
        fillOpacity: FILL_OPACITY,
      });
      layer.bindTooltip(tooltipForCell(cell), { sticky: true });
      group.addLayer(layer);
    }
  }, [map, cells, metric]);

  useEffect(
    () => () => {
      groupRef.current?.remove();
      groupRef.current = null;
    },
    [],
  );

  return null;
}
