/**
 * Unit tests for src/services/tourContextPreferenceStore.ts
 */

const mockStorage = new Map<string, string>();

jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async (key: string) => mockStorage.get(key) ?? null),
  setItemAsync: jest.fn(async (key: string, value: string) => {
    mockStorage.set(key, value);
  }),
  deleteItemAsync: jest.fn(async (key: string) => {
    mockStorage.delete(key);
  }),
}));

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

import {
  clearDefaultTourId,
  clearSessionTourId,
  getDefaultTourId,
  getSessionTourId,
  setDefaultTourId,
  setSessionTourId,
} from '../../src/services/tourContextPreferenceStore';
import { DEFAULT_TOUR_CONTEXT_KEY } from '../../src/constants/storageKeys';

beforeEach(() => {
  mockStorage.clear();
});

describe('default tour', () => {
  it('is kept per rider profile', async () => {
    await setDefaultTourId('P1', 'T1');
    await setDefaultTourId('P2', 'T2');

    await expect(getDefaultTourId('P1')).resolves.toBe('T1');
    await expect(getDefaultTourId('P2')).resolves.toBe('T2');
    await expect(getDefaultTourId('P3')).resolves.toBeNull();
  });

  it('clears only the given profile and removes the key when empty', async () => {
    await setDefaultTourId('P1', 'T1');
    await setDefaultTourId('P2', 'T2');

    await clearDefaultTourId('P1');
    await expect(getDefaultTourId('P1')).resolves.toBeNull();
    await expect(getDefaultTourId('P2')).resolves.toBe('T2');

    await clearDefaultTourId('P2');
    expect(mockStorage.has(DEFAULT_TOUR_CONTEXT_KEY)).toBe(false);
  });

  it('treats unreadable storage as no default', async () => {
    mockStorage.set(DEFAULT_TOUR_CONTEXT_KEY, 'not json');
    await expect(getDefaultTourId('P1')).resolves.toBeNull();
  });
});

describe('session tour', () => {
  it('only applies to the rider profile that chose it', async () => {
    await setSessionTourId('P1', 'T1');

    await expect(getSessionTourId('P1')).resolves.toBe('T1');
    await expect(getSessionTourId('P2')).resolves.toBeNull();
  });

  it('is forgotten when cleared', async () => {
    await setSessionTourId('P1', 'T1');
    await clearSessionTourId();
    await expect(getSessionTourId('P1')).resolves.toBeNull();
  });
});
