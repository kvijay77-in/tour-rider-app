/**
 * Bottom sheet for pickers: the screen underneath stays visible and dimmed.
 *
 * A short list gets a sheet only as tall as its options, and grows tall while
 * the user is searching. A long list always gets the tall sheet.
 */

import React, { useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { MaterialIcons } from '@expo/vector-icons';

import { COLORS } from '../../constants';

/** Lists longer than this always get the tall sheet. */
const SHORT_LIST_MAX = 8;
/** Share of the screen a keyboard can cover. */
const KEYBOARD_SHARE = 0.45;

export function isLongList(optionCount: number): boolean {
  return optionCount > SHORT_LIST_MAX;
}

/**
 * Extra scroll room so the last results can be brought above the keyboard.
 * Android does not report the keyboard inside a `Modal`, so this is based on
 * the search box having focus rather than on the keyboard height.
 */
export function useSearchKeyboardRoom() {
  const { height } = useWindowDimensions();
  const [focused, setFocused] = useState(false);

  return {
    focused,
    listPadding: focused ? Math.round(height * KEYBOARD_SHARE) : 0,
    onFocus: () => setFocused(true),
    onBlur: () => setFocused(false),
  };
}

interface BottomSheetProps {
  visible: boolean;
  title: string;
  onClose: () => void;
  /** Use the tall sheet: long list, or the keyboard is in use. */
  tall: boolean;
  children: React.ReactNode;
}

export function BottomSheet({ visible, title, onClose, tall, children }: BottomSheetProps) {
  const insets = useSafeAreaInsets();

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      statusBarTranslucent
      navigationBarTranslucent
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessible={false} />
        <View
          style={[styles.sheet, tall ? styles.tall : styles.fitted, { paddingBottom: insets.bottom }]}
          accessibilityViewIsModal
        >
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">{title}</Text>
            <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close selector">
              <MaterialIcons name="close" size={26} color={COLORS.textPrimary} />
            </Pressable>
          </View>
          {children}
        </View>
      </View>
    </Modal>
  );
}

interface SheetSearchProps {
  value: string;
  onChangeText: (value: string) => void;
  placeholder: string;
  onFocus: () => void;
  onBlur: () => void;
}

/** Search box for a sheet. The keyboard opens only when the user taps it. */
export function SheetSearch(props: SheetSearchProps) {
  return (
    <View style={styles.search}>
      <MaterialIcons name="search" size={21} color={COLORS.textSecondary} />
      <TextInput style={styles.searchInput} placeholderTextColor={COLORS.textDisabled} {...props} />
    </View>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(0, 0, 0, 0.5)' },
  sheet: { backgroundColor: COLORS.background, borderTopLeftRadius: 16, borderTopRightRadius: 16 },
  tall: { height: '90%' },
  fitted: { maxHeight: '80%' },
  header: {
    minHeight: 56,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  title: { flex: 1, fontSize: 18, fontWeight: '700', color: COLORS.textPrimary },
  search: {
    margin: 16,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    minHeight: 48,
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
  },
  searchInput: { flex: 1, paddingHorizontal: 10, fontSize: 16, color: COLORS.textPrimary },
});
