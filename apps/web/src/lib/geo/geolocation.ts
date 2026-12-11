export type GeolocationFailureReason =
  | 'denied'
  | 'unavailable'
  | 'timeout'
  | 'unsupported';

export interface CapturedLocation {
  ok: true;
  latitude: number;
  longitude: number;
  accuracy: number;
}

export interface GeolocationFailure {
  ok: false;
  reason: GeolocationFailureReason;
  message: string;
}

export type GeolocationResult = CapturedLocation | GeolocationFailure;

export interface CaptureLocationOptions {
  geolocation?: Geolocation | null;
  timeoutMs?: number;
  maximumAgeMs?: number;
}

const MESSAGES: Record<GeolocationFailureReason, string> = {
  denied: 'Permissão de localização negada. Informe as coordenadas manualmente.',
  unavailable:
    'Não foi possível obter a localização. Informe as coordenadas manualmente.',
  timeout:
    'Tempo esgotado ao obter a localização. Informe as coordenadas manualmente.',
  unsupported:
    'Geolocalização não disponível neste dispositivo. Informe as coordenadas manualmente.',
};

function reasonFor(code: number): GeolocationFailureReason {
  if (code === 1) return 'denied';
  if (code === 3) return 'timeout';
  return 'unavailable';
}

function defaultGeolocation(): Geolocation | null {
  if (typeof navigator === 'undefined') return null;
  return navigator.geolocation ?? null;
}

export function captureCurrentLocation(
  options: CaptureLocationOptions = {},
): Promise<GeolocationResult> {
  const geolocation =
    options.geolocation === undefined ? defaultGeolocation() : options.geolocation;

  if (geolocation === null) {
    return Promise.resolve({
      ok: false,
      reason: 'unsupported',
      message: MESSAGES.unsupported,
    });
  }

  return new Promise((resolve) => {
    geolocation.getCurrentPosition(
      (position) => {
        resolve({
          ok: true,
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        });
      },
      (error) => {
        const reason = reasonFor(error.code);
        resolve({ ok: false, reason, message: MESSAGES[reason] });
      },
      {
        enableHighAccuracy: true,
        timeout: options.timeoutMs ?? 15_000,
        maximumAge: options.maximumAgeMs ?? 60_000,
      },
    );
  });
}
