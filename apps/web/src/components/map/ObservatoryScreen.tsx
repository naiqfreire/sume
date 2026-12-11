'use client';

import { useEffect, useState, type ReactNode } from 'react';
import {
  validateObservatoryFilters,
  type FallbackCoordinates,
  type ObservatoryCell,
  type ObservatoryFilters,
  type ObservatoryMetric,
} from '../../lib/h3/observatory';
import type { ObservatoryService } from '../../services/observatory';
import { FilterPanel } from './FilterPanel';
import { MapLegend } from './MapLegend';
import { NearMeButton, type NearMeResolution } from './NearMeButton';
import type { ObservatoryMapProps } from './ObservatoryMap';

export interface ObservatoryScreenProps {
  service: ObservatoryService;
  /** Renders the Leaflet map (injected so the page can lazy-load it). */
  renderMap: (props: ObservatoryMapProps) => ReactNode;
  fallbackCoordinates?: FallbackCoordinates;
}

const DEBOUNCE_MS = 400;

function LoadingChip() {
  return (
    <span
      role="status"
      className="absolute right-3 top-3 z-[1000] inline-flex items-center gap-2 rounded-card border border-default bg-surface px-3 py-2 text-sm text-text shadow-sm"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        className="h-4 w-4 animate-spin"
      >
        <circle
          cx="12"
          cy="12"
          r="9"
          stroke="currentColor"
          strokeWidth="3"
          className="opacity-25"
        />
        <path
          d="M12 3a9 9 0 0 1 9 9"
          stroke="currentColor"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      Carregando…
    </span>
  );
}

/**
 * Public observatory screen (FR04/FR05): owns filter/metric state and the
 * debounced, abortable fetch cycle. The metric only recolors cells locally
 * (no refetch); filter edits are validated by the panel and again here
 * before any request leaves the device. Raw coordinates never reach the
 * service — near-me resolves to an H3 cell in `NearMeButton` and only
 * centers the map (with a fresh nonce per click); it never becomes a
 * filter query, so cells elsewhere stay visible.
 */
export function ObservatoryScreen({
  service,
  renderMap,
  fallbackCoordinates,
}: ObservatoryScreenProps) {
  const [filters, setFilters] = useState<ObservatoryFilters>({});
  const [metric, setMetric] = useState<ObservatoryMetric>('ph');
  const [cells, setCells] = useState<readonly ObservatoryCell[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [centerH3, setCenterH3] = useState<string | null>(null);
  const [centerNonce, setCenterNonce] = useState(0);
  const [sheetOpen, setSheetOpen] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);

  const validationError = validateObservatoryFilters(filters);
  const visibleError = validationError ?? error;

  useEffect(() => {
    if (validationError !== null) {
      return undefined;
    }

    const controller = new AbortController();

    const timer = setTimeout(() => {
      setLoading(true);
      setError(null);
      service
        .getCells(filters, controller.signal)
        .then((response) => {
          if (controller.signal.aborted) {
            return;
          }
          setCells(response.cells);
          setError(null);
        })
        .catch((caught: unknown) => {
          if (controller.signal.aborted) {
            return;
          }
          setError(
            caught instanceof Error
              ? caught.message
              : 'Erro inesperado. Tente novamente.',
          );
        })
        .finally(() => {
          if (!controller.signal.aborted) {
            setLoading(false);
          }
        });
    }, DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [filters, retryNonce, service, validationError]);

  const handleFiltersChange = (next: ObservatoryFilters) => {
    setFilters(next);
    setNotice(null);
  };

  const handleNearMe = (resolution: NearMeResolution) => {
    setNotice(resolution.notice);
    setCenterH3(resolution.h3Index);
    // Fresh nonce per click: repeat clicks resolve to the same cell, and
    // the map must fly back even after the user dragged it away. Filters
    // are deliberately untouched — near-me centers, it does not filter.
    setCenterNonce((nonce) => nonce + 1);
  };

  const isEmpty = !loading && visibleError === null && cells.length === 0;

  return (
    <div className="flex flex-col gap-4 py-4">
      <header>
        <h1 className="text-2xl font-semibold text-text">Observatório de Solos</h1>
        <p className="pt-1 text-sm text-muted">
          Médias de acidez e fertilidade agregadas por células hexagonais H3,
          sem expor coordenadas ou dados de produtores.
        </p>
      </header>

      <div className="flex flex-wrap items-start gap-3">
        <NearMeButton
          onResolve={handleNearMe}
          fallbackCoordinates={fallbackCoordinates}
        />
        <FilterPanel
          filters={filters}
          onChange={handleFiltersChange}
          open={sheetOpen}
          onOpenChange={setSheetOpen}
          metric={metric}
          onMetricChange={setMetric}
        />
      </div>

      {notice ? (
        <p
          role="status"
          className="rounded-card border border-info bg-surface px-4 py-3 text-sm text-info"
        >
          {notice}
        </p>
      ) : null}

      {visibleError ? (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-card border border-danger bg-surface px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
        >
          <p className="text-sm text-danger">{visibleError}</p>
          <button
            type="button"
            onClick={() => setRetryNonce((nonce) => nonce + 1)}
            className="inline-flex min-h-12 items-center justify-center rounded-card border border-default bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-alt"
          >
            Tentar novamente
          </button>
        </div>
      ) : null}

      <div className="relative isolate z-0">
        {renderMap({
          cells,
          metric,
          centerH3,
          centerNonce,
          className:
            'relative isolate z-0 h-[50dvh] min-h-[320px] w-full rounded-card',
        })}
        {loading ? <LoadingChip /> : null}
      </div>

      <div className="flex flex-col gap-3">
        {cells.length > 0 ? <MapLegend metric={metric} cells={cells} /> : null}
        {isEmpty ? (
          <div className="flex flex-col items-center gap-2 rounded-card border border-dashed border-default bg-surface px-6 py-10 text-center">
            <p className="text-base font-semibold text-text">
              Nenhuma célula encontrada
            </p>
            <p className="max-w-prose text-sm text-muted">
              Nenhuma amostra aprovada corresponde aos filtros atuais. Ajuste
              os filtros ou limpe a busca para ver outras regiões.
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
