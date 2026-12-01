import { cached, clearCache } from './cache';

describe('cached', () => {
  beforeEach(() => clearCache());

  it('reuses a value until it expires', async () => {
    let calls = 0;
    const load = async () => ++calls;
    expect(await cached('k', 60_000, load)).toBe(1);
    expect(await cached('k', 60_000, load)).toBe(1);
    expect(calls).toBe(1);
  });

  it('loads again after clearCache', async () => {
    let calls = 0;
    const load = async () => ++calls;
    await cached('k', 60_000, load);
    clearCache();
    expect(await cached('k', 60_000, load)).toBe(2);
  });

  it('loads again once the time is up', async () => {
    let calls = 0;
    const load = async () => ++calls;
    await cached('k', -1, load);
    expect(await cached('k', 60_000, load)).toBe(2);
  });

  it('does not keep a failed load', async () => {
    let fail = true;
    const load = async () => {
      if (fail) throw new Error('down');
      return 'ok';
    };
    await expect(cached('k', 60_000, load)).rejects.toThrow('down');
    await Promise.resolve();
    fail = false;
    expect(await cached('k', 60_000, load)).toBe('ok');
  });
});
