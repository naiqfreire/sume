import { describe, expect, it, vi } from 'vitest';
import { captureCurrentLocation } from './geolocation';

function fakePosition(latitude: number, longitude: number): GeolocationPosition {
  return {
    coords: {
      latitude,
      longitude,
      accuracy: 8,
      altitude: null,
      altitudeAccuracy: null,
      heading: null,
      speed: null,
      toJSON: () => ({}),
    },
    timestamp: Date.now(),
    toJSON: () => ({}),
  };
}

function fakeError(code: number, message: string): GeolocationPositionError {
  return {
    code,
    message,
    PERMISSION_DENIED: 1,
    POSITION_UNAVAILABLE: 2,
    TIMEOUT: 3,
  } as GeolocationPositionError;
}

function geolocationStub(
  run: (
    success: PositionCallback,
    error: PositionErrorCallback | null | undefined,
  ) => void,
): Geolocation {
  return {
    getCurrentPosition: (success, error) => run(success, error),
    watchPosition: vi.fn(),
    clearWatch: vi.fn(),
  };
}

describe('captureCurrentLocation', () => {
  it('returns coordinates when the browser grants permission', async () => {
    const geolocation = geolocationStub((success) =>
      success(fakePosition(-6.0678, -49.9022)),
    );

    await expect(captureCurrentLocation({ geolocation })).resolves.toEqual({
      ok: true,
      latitude: -6.0678,
      longitude: -49.9022,
      accuracy: 8,
    });
  });

  it('returns a pt-BR denial notice without coordinates', async () => {
    const geolocation = geolocationStub((_success, error) =>
      error?.(fakeError(1, 'User denied geolocation')),
    );

    const result = await captureCurrentLocation({ geolocation });

    expect(result).toEqual({
      ok: false,
      reason: 'denied',
      message: 'Permissão de localização negada. Informe as coordenadas manualmente.',
    });
    expect(result).not.toHaveProperty('latitude');
    expect(result).not.toHaveProperty('longitude');
  });

  it('maps timeouts and unavailable positions', async () => {
    const timeout = geolocationStub((_success, error) =>
      error?.(fakeError(3, 'Timeout')),
    );
    const unavailable = geolocationStub((_success, error) =>
      error?.(fakeError(2, 'Unavailable')),
    );

    await expect(captureCurrentLocation({ geolocation: timeout })).resolves.toMatchObject({
      ok: false,
      reason: 'timeout',
    });
    await expect(
      captureCurrentLocation({ geolocation: unavailable }),
    ).resolves.toMatchObject({
      ok: false,
      reason: 'unavailable',
    });
  });

  it('reports unsupported devices', async () => {
    await expect(captureCurrentLocation({ geolocation: null })).resolves.toEqual({
      ok: false,
      reason: 'unsupported',
      message:
        'Geolocalização não disponível neste dispositivo. Informe as coordenadas manualmente.',
    });
  });
});
