import React, { useDeferredValue, useState } from 'react';
import { FlatList, StyleSheet, Text, TouchableOpacity } from 'react-native';
import { MaterialIcons } from '@expo/vector-icons';

import { COLORS } from '../../constants';
import { BottomSheet, SheetSearch, isLongList, useSearchKeyboardRoom } from './BottomSheet';

export interface SelectOption {
  value: string;
  label: string;
  leading?: string;
  detail?: string;
  /** Optional group heading; a heading is shown above each run of options sharing the same section. */
  section?: string;
}

interface Props {
  label: string;
  value: string;
  options: SelectOption[];
  onSelect: (option: SelectOption) => void;
  placeholder: string;
  searchPlaceholder: string;
  disabled?: boolean;
  hasError?: boolean;
  compact?: boolean;
  selectedLabel?: string;
}

export function SearchableSelectField({
  label,
  value,
  options,
  onSelect,
  placeholder,
  searchPlaceholder,
  disabled = false,
  hasError = false,
  compact = false,
  selectedLabel,
}: Props) {
  const [visible, setVisible] = useState(false);
  const [query, setQuery] = useState('');
  const deferredQuery = useDeferredValue(query.trim().toLowerCase());
  const selectedOption = options.find((option) => option.value === value);
  const hasSelectedValue = Boolean(selectedOption || selectedLabel);
  const filteredOptions = deferredQuery
    ? options.filter((option) => `${option.label} ${option.detail ?? ''}`.toLowerCase().includes(deferredQuery))
    : options;

  const keyboardRoom = useSearchKeyboardRoom();
  const tall = isLongList(options.length) || keyboardRoom.focused;

  const close = () => {
    setVisible(false);
    setQuery('');
    keyboardRoom.onBlur();
  };

  return (
    <>
      {label ? <Text style={styles.label}>{label}</Text> : null}
      <TouchableOpacity
        style={[styles.field, compact ? styles.compactField : null, hasError ? styles.errorField : null]}
        onPress={() => setVisible(true)}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityLabel={label || placeholder}
      >
        <Text style={[styles.value, !hasSelectedValue ? styles.placeholder : null]} numberOfLines={1}>
          {selectedOption?.leading ? `${selectedOption.leading} ` : ''}
          {selectedLabel ?? selectedOption?.label ?? placeholder}
        </Text>
        <MaterialIcons name="keyboard-arrow-down" size={22} color={COLORS.textSecondary} />
      </TouchableOpacity>

      <BottomSheet visible={visible} title={label || placeholder} onClose={close} tall={tall}>
        <SheetSearch
          value={query}
          onChangeText={setQuery}
          placeholder={searchPlaceholder}
          onFocus={keyboardRoom.onFocus}
          onBlur={keyboardRoom.onBlur}
        />
        <FlatList
          style={styles.list}
          contentContainerStyle={{ paddingBottom: keyboardRoom.listPadding }}
          data={filteredOptions}
          keyExtractor={(option) => option.value}
          keyboardShouldPersistTaps="handled"
          renderItem={({ item, index }) => (
            <>
              {item.section && item.section !== filteredOptions[index - 1]?.section ? (
                <Text style={styles.sectionHeader} accessibilityRole="header">{item.section}</Text>
              ) : null}
              <TouchableOpacity
                style={styles.option}
                onPress={() => {
                  onSelect(item);
                  close();
                }}
              >
                {item.leading ? <Text style={styles.leading}>{item.leading}</Text> : null}
                <Text style={styles.optionLabel}>{item.label}</Text>
                {item.detail ? <Text style={styles.optionDetail}>{item.detail}</Text> : null}
                {item.value === value ? (
                  <MaterialIcons name="check" size={21} color={COLORS.primary} />
                ) : null}
              </TouchableOpacity>
            </>
          )}
          ListEmptyComponent={<Text style={styles.emptyText}>No matching options</Text>}
        />
      </BottomSheet>
    </>
  );
}

const styles = StyleSheet.create({
  label: {
    fontSize: 13,
    fontWeight: '700',
    color: COLORS.textPrimary,
    marginBottom: 7,
  },
  field: {
    minHeight: 50,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 13,
    backgroundColor: COLORS.surface,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  compactField: {
    width: 116,
    marginBottom: 0,
  },
  errorField: {
    borderColor: COLORS.danger,
    borderWidth: 2,
  },
  value: {
    flex: 1,
    color: COLORS.textPrimary,
    fontSize: 15,
  },
  placeholder: {
    color: COLORS.textDisabled,
  },
  list: {
    flexGrow: 0,
    flexShrink: 1,
  },
  option: {
    minHeight: 54,
    paddingHorizontal: 18,
    flexDirection: 'row',
    alignItems: 'center',
    borderBottomWidth: 1,
    borderBottomColor: COLORS.borderLight,
    backgroundColor: COLORS.surface,
  },
  sectionHeader: {
    paddingHorizontal: 18,
    paddingTop: 16,
    paddingBottom: 6,
    fontSize: 12,
    fontWeight: '700',
    color: COLORS.textSecondary,
    textTransform: 'uppercase',
    letterSpacing: 0.8,
  },
  leading: {
    width: 34,
    fontSize: 21,
  },
  optionLabel: {
    flex: 1,
    fontSize: 15,
    color: COLORS.textPrimary,
  },
  optionDetail: {
    marginRight: 12,
    fontSize: 14,
    color: COLORS.textSecondary,
  },
  emptyText: {
    color: COLORS.textSecondary,
    textAlign: 'center',
    padding: 28,
  },
});