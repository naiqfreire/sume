import { Injectable } from '@nestjs/common';
import { latLngToCell } from 'h3-js';

export const H3_RESOLUTION = 7;

@Injectable()
export class SampleH3Service {
  toCell(latitude: number, longitude: number): string {
    return latLngToCell(latitude, longitude, H3_RESOLUTION);
  }
}
