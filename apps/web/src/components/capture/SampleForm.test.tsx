import 'fake-indexeddb/auto';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { db } from '@/lib/db/dexie';
import { SampleForm } from './SampleForm';

const originalGeolocation = Object.getOwnPropertyDescriptor(
  navigator,
  'geolocation',
);

function deniedGeolocation(): Geolocation {
  return {
    getCurrentPosition: (success, error) => {
      void success;
      error?.({
        code: 1,
        message: 'User denied geolocation',
        PERMISSION_DENIED: 1,
        POSITION_UNAVAILABLE: 2,
        TIMEOUT: 3,
      } as GeolocationPositionError);
    },
    watchPosition: vi.fn(),
    clearWatch: vi.fn(),
  };
}

afterEach(async () => {
  await db.sampleQueue.clear();

  if (originalGeolocation) {
    Object.defineProperty(navigator, 'geolocation', originalGeolocation);
  } else {
    Reflect.deleteProperty(navigator, 'geolocation');
  }
});

describe('SampleForm', () => {
  it('blocks submit after geolocation denial with no coordinates and a clear message', async () => {
    const user = userEvent.setup();
    Object.defineProperty(navigator, 'geolocation', {
      configurable: true,
      value: deniedGeolocation(),
    });

    render(<SampleForm />);

    await user.click(
      screen.getByRole('button', { name: 'Usar minha localização' }),
    );

    expect(
      await screen.findByText(
        'Permissão de localização negada. Informe as coordenadas manualmente.',
      ),
    ).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Salvar coleta' }));

    expect(await screen.findByText('Informe a latitude.')).toBeInTheDocument();
    expect(screen.getByText('Informe a longitude.')).toBeInTheDocument();
    expect(await db.sampleQueue.count()).toBe(0);
  });
});
