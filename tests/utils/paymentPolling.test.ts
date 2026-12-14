/**
 * Unit tests for src/utils/paymentPolling.ts
 */

import { POLL_DELAYS_MS, startPolling } from '../../src/utils/paymentPolling';

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

function setup(read: jest.Mock) {
  const callbacks = {
    read,
    isSettled: (value: string) => value === 'PAID',
    onValue: jest.fn(),
    onError: jest.fn(() => false),
    onTimeout: jest.fn(),
  };
  return { callbacks, stop: startPolling<string>(callbacks) };
}

it('reads at once, waits 2, 3, 5, 8, 13 then 15 seconds, and gives up after about 2 minutes', async () => {
  const times: number[] = [];
  const start = Date.now();
  const read = jest.fn(async () => {
    times.push((Date.now() - start) / 1000);
    return 'IN_PROGRESS';
  });
  const { callbacks } = setup(read);

  await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

  expect(times).toEqual([0, 2, 5, 10, 18, 31, 46, 61, 76, 91, 106, 121]);
  expect(callbacks.onTimeout).toHaveBeenCalledTimes(1);
  expect(POLL_DELAYS_MS).toHaveLength(11);
});

it('stops when the value is settled', async () => {
  const read = jest.fn().mockResolvedValueOnce('IN_PROGRESS').mockResolvedValue('PAID');
  const { callbacks } = setup(read);

  await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

  expect(read).toHaveBeenCalledTimes(2);
  expect(callbacks.onValue).toHaveBeenLastCalledWith('PAID');
  expect(callbacks.onTimeout).not.toHaveBeenCalled();
});

it('keeps polling after a failed read unless told to stop', async () => {
  const read = jest.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue('PAID');
  const first = setup(read);
  await jest.advanceTimersByTimeAsync(2000);
  expect(first.callbacks.onValue).toHaveBeenCalledWith('PAID');

  const gone = jest.fn().mockRejectedValue(new Error('not found'));
  const callbacks = {
    read: gone,
    isSettled: () => false,
    onValue: jest.fn(),
    onError: jest.fn(() => true),
    onTimeout: jest.fn(),
  };
  startPolling(callbacks);
  await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

  expect(gone).toHaveBeenCalledTimes(1);
  expect(callbacks.onTimeout).not.toHaveBeenCalled();
});

it('reads no more, and reports nothing, once stopped', async () => {
  let resolve: (value: string) => void = () => {};
  const read = jest.fn(() => new Promise<string>((done) => { resolve = done; }));
  const { callbacks, stop } = setup(read);

  stop();
  resolve('IN_PROGRESS');
  await jest.advanceTimersByTimeAsync(10 * 60 * 1000);

  expect(read).toHaveBeenCalledTimes(1);
  expect(callbacks.onValue).not.toHaveBeenCalled();
});
