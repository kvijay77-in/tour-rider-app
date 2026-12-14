/** Payment launchers by provider. */

import type { PaymentLauncher } from './PaymentLauncher';

const launchers = new Map<string, PaymentLauncher>();

/** The session names a provider this build has no launcher for. */
export class UnsupportedPaymentProviderError extends Error {
  constructor(public readonly provider: string) {
    super(`No payment launcher for provider "${provider}"`);
    this.name = 'UnsupportedPaymentProviderError';
  }
}

/** Add a launcher; a later one for the same provider replaces it. */
export function registerLauncher(launcher: PaymentLauncher): void {
  launchers.set(launcher.provider, launcher);
}

/**
 * The launcher for `session.provider`.
 *
 * @throws UnsupportedPaymentProviderError
 */
export function getLauncher(provider: string): PaymentLauncher {
  const launcher = launchers.get(provider);
  if (!launcher) {
    throw new UnsupportedPaymentProviderError(provider);
  }
  return launcher;
}
