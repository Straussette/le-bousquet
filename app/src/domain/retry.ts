/** A dropped connection, as browsers word it (Safari: "Load failed", Chrome: "Failed to fetch", Firefox: "NetworkError…"). */
export function isNetworkError(e: unknown): boolean {
  const msg = e instanceof Error ? e.message : String(e);
  return /load failed|failed to fetch|networkerror|network request failed|network connection was lost|timed? ?out/i.test(msg);
}

/** Runs `task`, trying again after a dropped connection: `attempts` tries in all, waiting a little longer each time. */
export async function retryOnNetwork<T>(task: () => Promise<T>, attempts = 3, wait = (ms: number) => new Promise((r) => setTimeout(r, ms))): Promise<T> {
  for (let i = 1; ; i++) {
    try {
      return await task();
    } catch (e) {
      if (i >= attempts || !isNetworkError(e)) throw e;
      await wait(1000 * i);
    }
  }
}
