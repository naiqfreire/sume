import { describe, expect, it } from 'vitest';
import { allowedDevOriginsFor } from './dev-origins';

describe('allowedDevOriginsFor', () => {
  it('collects sorted, deduplicated non-internal IPv4 addresses', () => {
    const origins = allowedDevOriginsFor({
      wlan0: [
        { address: '192.168.3.47', family: 'IPv4', internal: false },
        { address: 'fe80::1', family: 'IPv6', internal: false },
      ],
      eth0: [
        { address: '10.0.0.8', family: 'IPv4', internal: false },
        { address: '192.168.3.47', family: 'IPv4', internal: false },
      ],
    });

    expect(origins).toEqual(['10.0.0.8', '192.168.3.47']);
  });

  it('ignores loopback, IPv6 and missing interface entries', () => {
    const origins = allowedDevOriginsFor({
      lo: [{ address: '127.0.0.1', family: 'IPv4', internal: true }],
      docker0: undefined,
      eth0: [{ address: '::1', family: 'IPv6', internal: true }],
    });

    expect(origins).toEqual([]);
  });

  it('returns an empty list when there are no interfaces', () => {
    expect(allowedDevOriginsFor({})).toEqual([]);
  });
});
