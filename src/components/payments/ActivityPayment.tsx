/** The payment part of an activity row: amount, status and what can be done. */

import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Button } from '../common/Button';
import { PayButton } from './PayButton';
import { PaymentAmount } from './PaymentAmount';
import { RESUME_WARNING } from './PaymentRows';
import { PaymentStatusBadge } from './PaymentStatusBadge';
import { COLORS } from '../../constants';
import { DESK_MESSAGE, UNAVAILABLE_LABELS, type ActivityPaymentRow } from '../../utils/paymentPresentation';

export interface ActivityPaymentProps {
  payment: ActivityPaymentRow;
  /** Whether payments are on could not be read: no desk message either. */
  switchUnknown?: boolean;
  /** Say why it cannot be paid now, where the row does not already. */
  showReason?: boolean;
  /** This activity's payment is being started. */
  busy: boolean;
  /** Something else is being saved or paid. */
  locked: boolean;
  onPay: () => void;
  onCheckStatus: () => void;
}

export function ActivityPayment({
  payment,
  switchUnknown = false,
  showReason = false,
  busy,
  locked,
  onPay,
  onCheckStatus,
}: ActivityPaymentProps) {
  const { state, amountPaise, description, badge } = payment;
  const disabled = locked && !busy;

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <PaymentAmount amountPaise={amountPaise} />
        {badge ? <PaymentStatusBadge order={badge} /> : null}
      </View>
      {description ? <Text style={styles.meta}>{description}</Text> : null}

      {state.kind === 'payable' ? (
        <PayButton
          amountPaise={amountPaise}
          retry={state.retry}
          busy={busy}
          disabled={disabled}
          onPress={onPay}
        />
      ) : null}
      {state.kind === 'pending' ? (
        <>
          <Button title="Check status" variant="secondary" onPress={onCheckStatus} disabled={locked} />
          {state.canResume ? (
            <>
              <Text style={styles.meta}>{RESUME_WARNING}</Text>
              <Button title="Resume payment" onPress={onPay} loading={busy} disabled={disabled} />
            </>
          ) : null}
        </>
      ) : null}
      {state.kind === 'desk' && !switchUnknown ? <Text style={styles.desk}>{DESK_MESSAGE}</Text> : null}
      {state.kind === 'unavailable' && showReason
        ? <Text style={styles.meta}>{UNAVAILABLE_LABELS[state.reason]}</Text>
        : null}
    </View>
  );
}

const styles = StyleSheet.create({
  container: { marginTop: 8, gap: 8 },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
  meta: { color: COLORS.textSecondary, fontSize: 13 },
  desk: { color: COLORS.textPrimary, fontSize: 14 },
});
