/**
 * Unit tests for src/services/payments/integration/registry.ts
 */

import {
  getLauncher,
  registerLauncher,
  UnsupportedPaymentProviderError,
} from '../../../src/services/payments/integration/registry';
import type { PaymentLauncher } from '../../../src/services/payments/integration/PaymentLauncher';

const launcher = (provider: string): PaymentLauncher => ({
  provider,
  launch: jest.fn(),
});

it('returns the launcher registered for a provider', () => {
  const first = launcher('first');
  const second = launcher('second');
  registerLauncher(first);
  registerLauncher(second);

  expect(getLauncher('first')).toBe(first);
  expect(getLauncher('second')).toBe(second);
});

it('replaces the launcher of a provider registered again', () => {
  const replacement = launcher('again');
  registerLauncher(launcher('again'));
  registerLauncher(replacement);

  expect(getLauncher('again')).toBe(replacement);
});

it('throws UnsupportedPaymentProviderError for an unknown provider', () => {
  expect(() => getLauncher('unknown')).toThrow(UnsupportedPaymentProviderError);
  expect(() => getLauncher('unknown')).toThrow(
    expect.objectContaining({ name: 'UnsupportedPaymentProviderError', provider: 'unknown' }),
  );
});
