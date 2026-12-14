/** What is due and the payment history, for the tour context or all tours. */

import React, { useCallback, useEffect, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation, useRoute, type RouteProp } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';

import { Button } from '../../components/common/Button';
import { DueRow, HistoryRow } from '../../components/payments/PaymentRows';
import { COLORS } from '../../constants';
import { useAllPayments } from '../../hooks/useAllPayments';
import { useDueItems } from '../../hooks/useDueItems';
import { usePayments } from '../../hooks/usePayments';
import { useStartPayment } from '../../hooks/useStartPayment';
import { useTour } from '../../hooks/useTour';
import { useTourPaymentSwitch } from '../../hooks/useTourPaymentSwitch';
import { getRequestedPaymentsView, orderDueItems, type DueItem } from '../../utils/paymentPresentation';
import type { AppStackParamList, MainDrawerParamList } from '../../types/navigation';

type PaymentsView = 'thisTour' | 'all';

const VIEWS: Array<{ key: PaymentsView; label: string }> = [
  { key: 'thisTour', label: 'This tour' },
  { key: 'all', label: 'All tours' },
];

export function PaymentsScreen() {
  const navigation = useNavigation<NativeStackNavigationProp<AppStackParamList>>();
  const route = useRoute<RouteProp<MainDrawerParamList, 'Payments'>>();
  const { activeTour } = useTour();
  const { tourPayments, refresh, refreshTourPayments } = usePayments();
  const tourId = activeTour?.tourId;
  const [view, setView] = useState<PaymentsView>(
    getRequestedPaymentsView(route.params, tourId) ?? (tourId ? 'thisTour' : 'all'),
  );
  const [refreshing, setRefreshing] = useState(false);
  const isAll = view === 'all';

  // Each navigation brings new params, also when they ask for the same view.
  useEffect(() => {
    const requested = getRequestedPaymentsView(route.params, tourId);
    if (requested) setView(requested);
  }, [route.params, tourId]);

  const thisTour = useDueItems();
  const all = useAllPayments(isAll);
  const tourSwitch = useTourPaymentSwitch(
    isAll ? orderDueItems(all.orders, () => undefined).map((item) => item.tourId) : [],
  );

  const due = isAll ? orderDueItems(all.orders, tourSwitch.enabledFor) : thisTour.items;
  const dueOrderIds = new Set(due.map((item) => item.orderId));
  const history = (isAll ? all.orders : tourPayments).filter((order) => !dueOrderIds.has(order.orderId));
  const error = isAll ? all.error : thisTour.error;

  useFocusEffect(useCallback(() => {
    if (tourId) void refreshTourPayments(tourId);
  }, [refreshTourPayments, tourId]));

  const reloadThisTour = thisTour.reload;
  const reloadAll = all.reload;
  const reloadSwitch = tourSwitch.reload;
  const reload = useCallback(async (): Promise<void> => {
    await Promise.all([reloadThisTour(), reloadAll(), reloadSwitch()]);
  }, [reloadAll, reloadSwitch, reloadThisTour]);

  const { pay, busyKey } = useStartPayment(useCallback(() => void reload(), [reload]));

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // Not awaited: an unreachable payments API must not hold the spinner.
    void refresh();
    try {
      await reload();
    } finally {
      setRefreshing(false);
    }
  }, [refresh, reload]);

  const payItem = (item: DueItem) => {
    if (item.orderId) void pay(item.key, { tourId: item.tourId, orderId: item.orderId });
    else if (item.activity) void pay(item.key, { tourId: item.tourId, activity: item.activity });
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={['left', 'right', 'bottom']}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => void onRefresh()} />}
      >
        <View style={styles.toggle} accessibilityRole="tablist">
          {VIEWS.map((option) => (
            <Pressable
              key={option.key}
              style={[styles.tab, view === option.key ? styles.tabSelected : null]}
              onPress={() => setView(option.key)}
              accessibilityRole="tab"
              accessibilityState={{ selected: view === option.key }}
            >
              <Text style={[styles.tabText, view === option.key ? styles.tabTextSelected : null]}>
                {option.label}
              </Text>
            </Pressable>
          ))}
        </View>

        {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

        {!isAll && !activeTour ? (
          <Text style={styles.empty}>You have no current tour. See All tours.</Text>
        ) : (
          <>
            <Text style={styles.sectionTitle} accessibilityRole="header">Due</Text>
            {due.length === 0 ? <Text style={styles.empty}>Nothing is due.</Text> : null}
            {due.map((item) => (
              <DueRow
                key={item.key}
                item={item}
                showTour={isAll}
                busy={busyKey === item.key}
                locked={busyKey !== null}
                onPay={() => payItem(item)}
                onCheckStatus={() => {
                  if (item.orderId) {
                    navigation.navigate('PaymentStatus', { tourId: item.tourId, orderId: item.orderId });
                  }
                }}
              />
            ))}

            <Text style={styles.sectionTitle} accessibilityRole="header">History</Text>
            {history.length === 0 ? (
              <Text style={styles.empty}>{isAll && all.loading ? 'Loading…' : 'No payments yet.'}</Text>
            ) : null}
            {history.map((order) => (
              <HistoryRow
                key={order.orderId}
                order={order}
                showTour={isAll}
                onPress={() => navigation.navigate('PaymentReceipt', {
                  tourId: order.tourId,
                  orderId: order.orderId,
                })}
              />
            ))}
            {isAll && all.hasMore ? (
              <Button
                title="Load more"
                variant="secondary"
                loading={all.loading}
                onPress={() => void all.loadMore()}
              />
            ) : null}
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: COLORS.background },
  content: { padding: 16, paddingBottom: 30, flexGrow: 1 },
  toggle: { flexDirection: 'row', backgroundColor: COLORS.gray[200], borderRadius: 8, padding: 3 },
  tab: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  tabSelected: { backgroundColor: COLORS.surface },
  tabText: { color: COLORS.textSecondary, fontSize: 14, fontWeight: '600' },
  tabTextSelected: { color: COLORS.textPrimary },
  sectionTitle: { color: COLORS.textPrimary, fontSize: 17, fontWeight: '700', marginTop: 16, marginBottom: 8 },
  error: { color: COLORS.danger, fontSize: 14, marginTop: 12 },
  empty: { color: COLORS.textSecondary, fontSize: 14, paddingVertical: 8 },
});

export default PaymentsScreen;
