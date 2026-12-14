/**
 * Unit tests for the payments URL in src/config/subscription.config.ts.
 */

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

type ConfigModule = typeof import('../../src/config/subscription.config');

const BASE_ENV = {
  EXPO_PUBLIC_SUBSCRIPTION_MODE: 'single',
  EXPO_PUBLIC_AWS_USER_POOL_ID: 'ap-south-1_POOL',
  EXPO_PUBLIC_AWS_USER_POOL_WEB_CLIENT_ID: 'client',
  EXPO_PUBLIC_TOUR_DATA_API_BASE_URL: 'https://api.example.com/',
};

const originalEnv = process.env;

function loadOrganizer(paymentsUrl: string) {
  process.env = { ...originalEnv, ...BASE_ENV, EXPO_PUBLIC_PAYMENTS_API_BASE_URL: paymentsUrl };
  let loaded: ConfigModule | undefined;
  jest.isolateModules(() => {
    loaded = require('../../src/config/subscription.config') as ConfigModule;
  });
  return loaded!.getOrganizerConfig();
}

describe('subscription config payments URL', () => {
  afterAll(() => {
    process.env = originalEnv;
  });

  it('loads the payments URL without trailing slashes', () => {
    expect(loadOrganizer('https://pay.example.com//').paymentsApiBaseUrl).toBe('https://pay.example.com');
  });

  it('leaves the payments URL out when it is not set', () => {
    expect(loadOrganizer('')).not.toHaveProperty('paymentsApiBaseUrl');
  });
});
