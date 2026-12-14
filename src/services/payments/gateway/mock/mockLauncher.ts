/**
 * Launcher of the backend's `mock` provider: the Mock UPI app screen stands in
 * for a real UPI app, and the rider's choice there is sent to the backend,
 * which answers with the matching callback.
 *
 * See docs/design/payments.md § Mock gateway.
 */

import { navigationRef } from '../../../../navigation/navigationRef';
import { simulateMockOutcome } from '../../../api/paymentsApi';
import { logger } from '../../../../utils/logger';
import type { ClientOutcome, MockPaymentOutcome, PaymentSession } from '../../../../types/payment';
import type { LaunchContext, PaymentLauncher } from '../../integration/PaymentLauncher';

const TAG = 'MockLauncher';

const CLIENT_OUTCOMES: Record<MockPaymentOutcome, ClientOutcome> = {
  SUCCESS: 'SUCCESS',
  FAILURE: 'FAILURE',
  PENDING: 'PENDING',
  CANCEL: 'CANCELLED',
  TIMEOUT: 'FAILURE',
};

/** The launch waiting for the Mock UPI app screen. */
let waiting: { launchId: number; resolve: (choice: MockPaymentOutcome | null) => void } | null = null;
let launchCount = 0;

/**
 * Called by the Mock UPI app screen with the rider's choice, or `null` when it
 * was closed without one. Only the first call for a launch counts.
 */
export function completeMockPayment(launchId: number, choice: MockPaymentOutcome | null): void {
  if (waiting?.launchId !== launchId) return;
  const { resolve } = waiting;
  waiting = null;
  resolve(choice);
}

/** Open the Mock UPI app and wait until the rider chooses or leaves. */
function askRider(context: LaunchContext): Promise<MockPaymentOutcome | null> {
  // A launch still waiting is over once another starts.
  if (waiting) completeMockPayment(waiting.launchId, null);
  const launchId = ++launchCount;
  return new Promise((resolve) => {
    waiting = { launchId, resolve };
    navigationRef.navigate('MockUpiApp', {
      launchId,
      merchantDisplayName: context.merchantDisplayName,
      title: context.title,
      amountPaise: context.amountPaise,
    });
  });
}

export const mockLauncher: PaymentLauncher = {
  provider: 'mock',

  async launch(session: PaymentSession, context: LaunchContext): Promise<ClientOutcome> {
    if (!navigationRef.isReady()) {
      logger.warn(TAG, 'Navigation is not ready; the Mock UPI app cannot open');
      return 'UNKNOWN';
    }

    const choice = await askRider(context);
    // Closed without a choice: send nothing, so the attempt can be resumed.
    if (!choice) return 'CANCELLED';

    try {
      const response = await simulateMockOutcome({
        tourId: context.tourId,
        orderId: context.orderId,
        attemptId: session.attemptId,
        outcome: choice,
      });
      if (!response.success) {
        logger.warn(TAG, response.error?.message ?? 'The mock outcome was not accepted');
        return 'UNKNOWN';
      }
    } catch (error) {
      logger.warn(TAG, 'Unable to send the mock outcome', error);
      return 'UNKNOWN';
    }
    return CLIENT_OUTCOMES[choice];
  },
};
