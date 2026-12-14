/**
 * Polling schedule of the Payment status screen: read at once, then wait
 * 2, 3, 5, 8 and 13 seconds, then 15 seconds at a time, for about 2 minutes.
 */

export const POLL_DELAYS_MS: readonly number[] = [2, 3, 5, 8, 13, 15, 15, 15, 15, 15, 15]
  .map((seconds) => seconds * 1000);

export interface PollingOptions<T> {
  read: () => Promise<T>;
  isSettled: (value: T) => boolean;
  onValue: (value: T) => void;
  /** A failed read; return true to stop polling. */
  onError: (error: unknown) => boolean;
  /** The last read is done and the value is still not settled. */
  onTimeout: () => void;
}

/** Start polling; the returned function stops it. */
export function startPolling<T>({ read, isSettled, onValue, onError, onTimeout }: PollingOptions<T>): () => void {
  let stopped = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let waits = 0;

  const poll = async (): Promise<void> => {
    try {
      const value = await read();
      if (stopped) return;
      onValue(value);
      if (isSettled(value)) return;
    } catch (error) {
      if (stopped || onError(error)) return;
    }
    const delay = POLL_DELAYS_MS[waits++];
    if (delay === undefined) {
      onTimeout();
      return;
    }
    timer = setTimeout(() => void poll(), delay);
  };

  void poll();
  return () => {
    stopped = true;
    clearTimeout(timer);
  };
}
