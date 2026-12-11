import { getResolution, isValidCell } from 'h3-js';
import { SampleH3Service } from './sample-h3.service.js';

const PARAUAPEBAS = { latitude: -6.0678, longitude: -49.902 };

describe('SampleH3Service', () => {
  const h3 = new SampleH3Service();

  it('maps the Parauapebas fallback coordinates to the expected cell', () => {
    expect(h3.toCell(PARAUAPEBAS.latitude, PARAUAPEBAS.longitude)).toBe(
      '87814ad30ffffff',
    );
  });

  it('produces a valid cell at resolution 7', () => {
    const cell = h3.toCell(PARAUAPEBAS.latitude, PARAUAPEBAS.longitude);

    expect(isValidCell(cell)).toBe(true);
    expect(getResolution(cell)).toBe(7);
  });

  it('is deterministic for the same coordinates', () => {
    const first = h3.toCell(PARAUAPEBAS.latitude, PARAUAPEBAS.longitude);

    expect(h3.toCell(PARAUAPEBAS.latitude, PARAUAPEBAS.longitude)).toBe(first);
  });
});
