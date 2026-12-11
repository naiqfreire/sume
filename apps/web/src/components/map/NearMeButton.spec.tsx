import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { latLngToCell } from 'h3-js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { resolveFallbackCell } from '../../lib/h3/observatory';
import { NearMeButton } from './NearMeButton';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

type PositionCallback = (position: {
  coords: { latitude: number; longitude: number };
}) => void;
type ErrorCallback = (error: { code: number; message: string }) => void;
type GetCurrentPosition = (
  success: PositionCallback,
  error: ErrorCallback,
  options?: PositionOptions,
) => void;

const stubGeolocation = (getCurrentPosition: GetCurrentPosition) => {
  Object.defineProperty(window.navigator, 'geolocation', {
    value: { getCurrentPosition },
    configurable: true,
  });
};

describe('NearMeButton', () => {
  it('resolves the current position to a resolution-7 cell only', async () => {
    const onResolve = vi.fn();
    stubGeolocation((success) => {
      success({ coords: { latitude: -6.1, longitude: -49.9 } });
    });
    render(<NearMeButton onResolve={onResolve} />);

    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));

    await waitFor(() => expect(onResolve).toHaveBeenCalledTimes(1));
    expect(onResolve).toHaveBeenCalledWith({
      h3Index: latLngToCell(-6.1, -49.9, 7),
      source: 'geolocation',
      notice: null,
    });
  });

  it('falls back to Parauapebas when permission is denied', async () => {
    const onResolve = vi.fn();
    stubGeolocation((_success, error) => {
      error({ code: 1, message: 'denied' });
    });
    render(<NearMeButton onResolve={onResolve} />);

    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));

    await waitFor(() => expect(onResolve).toHaveBeenCalledTimes(1));
    expect(onResolve).toHaveBeenCalledWith({
      h3Index: resolveFallbackCell(),
      source: 'fallback',
      notice: expect.stringContaining('negada'),
    });
  });

  it('falls back when geolocation is unsupported', async () => {
    const onResolve = vi.fn();
    Object.defineProperty(window.navigator, 'geolocation', {
      value: undefined,
      configurable: true,
    });
    render(<NearMeButton onResolve={onResolve} />);

    fireEvent.click(screen.getByRole('button', { name: /perto de mim/i }));

    await waitFor(() => expect(onResolve).toHaveBeenCalledTimes(1));
    expect(onResolve).toHaveBeenCalledWith({
      h3Index: resolveFallbackCell(),
      source: 'fallback',
      notice: expect.stringContaining('não suportada'),
    });
  });

  it('shows a loading state while waiting for the position', () => {
    stubGeolocation(() => undefined);
    render(<NearMeButton onResolve={() => undefined} />);

    const button = screen.getByRole('button', { name: /perto de mim/i });
    fireEvent.click(button);

    const loading = screen.getByRole('button', { name: /obtendo localização/i });
    expect(loading.hasAttribute('disabled')).toBe(true);
    expect(loading.getAttribute('aria-busy')).toBe('true');
  });

  it('honours the disabled state', () => {
    stubGeolocation(() => undefined);
    render(<NearMeButton onResolve={() => undefined} disabled />);

    expect(
      screen.getByRole('button', { name: /perto de mim/i }).hasAttribute('disabled'),
    ).toBe(true);
  });
});
