/**
 * The port between Payment Foundation and a payment gateway.
 *
 * See docs/design/payments.md § Launcher interface.
 */

import type { ClientOutcome, PaymentSession } from '../../../types/payment';

/** What a launcher may show about the payment, beside the provider's session. */
export interface LaunchContext {
  tourId: string;
  orderId: string;
  title: string;
  amountPaise: number;
  merchantDisplayName: string;
}

export interface PaymentLauncher {
  /** Matches `PaymentSession.provider`. */
  provider: string;
  /**
   * Take the rider through the payment and report what was seen on return.
   * The outcome is a hint only: the server's order status is the result.
   */
  launch(session: PaymentSession, context: LaunchContext): Promise<ClientOutcome>;
}
