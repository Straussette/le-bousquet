import { describe, expect, it } from 'vitest';
import { isNetworkError, retryOnNetwork } from './retry';

describe('retryOnNetwork', () => {
  const noWait = async () => {};
  it('tries again after a dropped connection', async () => {
    let n = 0;
    const r = await retryOnNetwork(async () => {
      n++;
      if (n < 3) throw new Error('Load failed');
      return 'ok';
    }, 3, noWait);
    expect([r, n]).toEqual(['ok', 3]);
  });
  it('gives up after the last try', async () => {
    let n = 0;
    await expect(retryOnNetwork(async () => {
      n++;
      throw new TypeError('Failed to fetch');
    }, 3, noWait)).rejects.toThrow('Failed to fetch');
    expect(n).toBe(3);
  });
  it('does not repeat other errors', async () => {
    let n = 0;
    await expect(retryOnNetwork(async () => {
      n++;
      throw new Error('permission denied for table photos');
    }, 3, noWait)).rejects.toThrow('permission denied');
    expect(n).toBe(1);
  });
  it('recognises how each browser words it', () => {
    expect(['Load failed', 'Failed to fetch', 'NetworkError when attempting to fetch resource.', 'The network connection was lost.'].every(isNetworkError)).toBe(true);
    expect(isNetworkError(new Error('format d’image non reconnu'))).toBe(false);
  });
});
