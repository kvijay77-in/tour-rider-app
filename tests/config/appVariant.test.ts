/**
 * Unit tests for src/config/appVariant.ts (app variant and environment strip label).
 */

import Constants from 'expo-constants';

import { getAppVariant, getEnvBannerLabel } from '../../src/config/appVariant';

jest.mock('expo-constants', () => ({
  __esModule: true,
  default: { expoConfig: { extra: {} } },
}));

const constants = Constants as unknown as { expoConfig: { extra?: Record<string, unknown> } | null };

function setVariant(appVariant?: unknown) {
  constants.expoConfig = { extra: { appVariant } };
}

describe('appVariant', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    process.env = { ...originalEnv };
    delete process.env.EXPO_PUBLIC_ENV_BANNER;
    setVariant();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  it.each(['dev', 'test', 'production'])('reads %s from extra.appVariant', (variant) => {
    setVariant(variant);
    expect(getAppVariant()).toBe(variant);
  });

  it('falls back to dev when the variant is missing or unknown', () => {
    expect(getAppVariant()).toBe('dev');
    setVariant('prod');
    expect(getAppVariant()).toBe('dev');
    constants.expoConfig = null;
    expect(getAppVariant()).toBe('dev');
  });

  it.each([
    ['dev', undefined, 'DEV'],
    ['test', undefined, 'TEST'],
    ['dev', '', 'DEV'],
    ['test', 'on', 'TEST'],
    ['dev', 'off', null],
    ['test', ' OFF ', null],
    ['production', undefined, null],
    ['production', 'on', null],
  ])('variant %s with EXPO_PUBLIC_ENV_BANNER=%s gives label %s', (variant, banner, label) => {
    setVariant(variant);
    if (banner !== undefined) process.env.EXPO_PUBLIC_ENV_BANNER = banner;
    expect(getEnvBannerLabel()).toBe(label);
  });
});
