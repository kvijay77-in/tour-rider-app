/** The status of a payment order. */

import React from 'react';

import { StatusBadge } from '../common/StatusBadge';
import { getOrderStatusPresentation } from '../../utils/paymentPresentation';
import type { PaymentOrder } from '../../types/payment';

export function PaymentStatusBadge({ order }: { order: PaymentOrder }) {
  const { label, color } = getOrderStatusPresentation(order);
  return <StatusBadge status={label} color={color} />;
}
