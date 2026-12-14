/** Pay or retry an amount. Disabled while a payment is being started, against double taps. */

import React from 'react';

import { Button } from '../common/Button';
import { formatPaise } from '../../utils/paymentPresentation';

export interface PayButtonProps {
  amountPaise: number;
  onPress: () => void;
  /** The last attempt failed. */
  retry?: boolean;
  /** This payment is being started. */
  busy?: boolean;
  /** Another payment is being started. */
  disabled?: boolean;
}

export function PayButton({ amountPaise, onPress, retry = false, busy = false, disabled = false }: PayButtonProps) {
  return (
    <Button
      title={`${retry ? 'Retry' : 'Pay'} ${formatPaise(amountPaise)}`}
      onPress={onPress}
      loading={busy}
      disabled={disabled}
    />
  );
}
