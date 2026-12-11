import { useState } from 'react';
import {
  cellFromLatLng,
  resolveFallbackCell,
  type FallbackCoordinates,
} from '../../lib/h3/observatory';

export type NearMeSource = 'geolocation' | 'fallback';

export interface NearMeResolution {
  h3Index: string;
  source: NearMeSource;
  notice: string | null;
}

export interface NearMeButtonProps {
  onResolve: (resolution: NearMeResolution) => void;
  /** Fallback center (Parauapebas-PA) when geolocation is unavailable. */
  fallbackCoordinates?: FallbackCoordinates;
  disabled?: boolean;
}

const FALLBACK_CITY = 'Parauapebas-PA';

function noticeForErrorCode(code: number): string {
  switch (code) {
    case 1:
      return `Localização negada. Mostrando ${FALLBACK_CITY}.`;
    case 3:
      return `Tempo esgotado ao obter localização. Mostrando ${FALLBACK_CITY}.`;
    default:
      return `Localização indisponível. Mostrando ${FALLBACK_CITY}.`;
  }
}

/**
 * "Perto de mim" lookup: the device position is converted to a
 * resolution-7 H3 cell on the spot and only the cell index leaves this
 * component — raw coordinates are never stored or sent to the observatory.
 * Permission denial, timeout, or an unsupported browser fall back to the
 * Parauapebas-PA cell with a non-blocking notice.
 */
export function NearMeButton({
  onResolve,
  fallbackCoordinates,
  disabled = false,
}: NearMeButtonProps) {
  const [loading, setLoading] = useState(false);

  const resolveFallback = (notice: string) => {
    setLoading(false);
    onResolve({
      h3Index: resolveFallbackCell(fallbackCoordinates),
      source: 'fallback',
      notice,
    });
  };

  const handleClick = () => {
    if (loading || disabled) {
      return;
    }

    const geolocation =
      typeof navigator === 'undefined' ? undefined : navigator.geolocation;
    if (geolocation === undefined || geolocation === null) {
      resolveFallback(
        `Geolocalização não suportada neste aparelho. Mostrando ${FALLBACK_CITY}.`,
      );
      return;
    }

    setLoading(true);
    geolocation.getCurrentPosition(
      (position) => {
        let h3Index: string;
        try {
          h3Index = cellFromLatLng(
            position.coords.latitude,
            position.coords.longitude,
          );
        } catch {
          resolveFallback(
            `Localização indisponível. Mostrando ${FALLBACK_CITY}.`,
          );
          return;
        }
        setLoading(false);
        onResolve({ h3Index, source: 'geolocation', notice: null });
      },
      (error) => {
        resolveFallback(noticeForErrorCode(error.code));
      },
      { timeout: 8000, maximumAge: 60000 },
    );
  };

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={disabled || loading}
      aria-busy={loading ? true : undefined}
      className="inline-flex min-h-12 items-center justify-center gap-2 rounded-card border border-default bg-surface px-5 text-base font-semibold text-text transition-colors hover:bg-surface-alt disabled:cursor-not-allowed disabled:opacity-60"
    >
      <svg
        aria-hidden="true"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
        className="h-5 w-5"
      >
        <path d="M12 21s6-4.6 6-10a6 6 0 1 0-12 0c0 5.4 6 10 6 10Z" />
        <circle cx="12" cy="11" r="2.2" />
      </svg>
      {loading ? 'Obtendo localização…' : 'Perto de mim'}
    </button>
  );
}
