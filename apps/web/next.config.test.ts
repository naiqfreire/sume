import { networkInterfaces } from 'node:os';
import { describe, expect, it } from 'vitest';
import nextConfig from './next.config';
import { allowedDevOriginsFor } from './src/lib/dev-origins';

describe('next.config allowedDevOrigins', () => {
  it('allows this machine LAN addresses so Network-URL devices can load dev resources', () => {
    expect(nextConfig.allowedDevOrigins).toEqual(
      allowedDevOriginsFor(networkInterfaces()),
    );
  });
});
