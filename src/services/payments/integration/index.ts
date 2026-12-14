/**
 * Payment Integration: what Foundation imports to start a payment.
 *
 * The available launchers are registered here, so importing from this module
 * is enough to have them all: the mock gateway now, a real provider later.
 */

import { mockLauncher } from '../gateway/mock/mockLauncher';
import { registerLauncher } from './registry';

registerLauncher(mockLauncher);

export type { LaunchContext, PaymentLauncher } from './PaymentLauncher';
export { getLauncher, UnsupportedPaymentProviderError } from './registry';
export { registerLauncher };
