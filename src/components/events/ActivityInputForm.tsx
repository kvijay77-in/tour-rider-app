/** Generic, controlled renderer for an activity's `inputFields`. */

import React from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';

import { COLORS } from '../../constants';
import { getEnabledOptions } from '../../utils/activityInputs';
import type { ActivityInputValues, EnabledInputOptions } from '../../utils/activityInputs';
import type { ActivityInputField } from '../../types/event';

type Props = {
  fields: ActivityInputField[];
  values: ActivityInputValues;
  errors: Record<string, string>;
  enabledOptions?: EnabledInputOptions;
  /** Example shown for pre-registration ID entry, e.g. `P12`. */
  participantIdExample: string;
  disabled?: boolean;
  onChange: (key: string, value: ActivityInputValues[string]) => void;
};

function ChoiceRow({ label, checked, multiple, disabled, onPress }: {
  label: string;
  checked: boolean;
  multiple: boolean;
  disabled: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole={multiple ? 'checkbox' : 'radio'}
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={styles.choice}
    >
      <View style={[styles.mark, multiple ? styles.square : styles.circle, checked ? styles.markChecked : null]} />
      <Text style={styles.choiceLabel}>{label}</Text>
    </Pressable>
  );
}

export function ActivityInputForm({
  fields,
  values,
  errors,
  enabledOptions,
  participantIdExample,
  disabled = false,
  onChange,
}: Props) {
  return (
    <View>
      {fields.map((field) => {
        const value = values[field.key];
        const options = getEnabledOptions(field, enabledOptions);
        const multiple = field.type === 'MULTI_SELECT';
        const selected = Array.isArray(value) ? value : [];

        return (
          <View key={field.key} style={styles.field}>
            {field.type !== 'BOOLEAN' ? (
              <Text style={styles.label}>{field.label}{field.required ? ' *' : ''}</Text>
            ) : null}

            {field.type === 'BOOLEAN' ? (
              <ChoiceRow
                label={`${field.label}${field.required ? ' *' : ''}`}
                checked={value === true}
                multiple
                disabled={disabled}
                onPress={() => onChange(field.key, value !== true)}
              />
            ) : null}

            {field.type === 'SELECT' || multiple ? options.map((option) => (
              <ChoiceRow
                key={option.value}
                label={option.label}
                checked={multiple ? selected.includes(option.value) : value === option.value}
                multiple={multiple}
                disabled={disabled}
                onPress={() => onChange(field.key, multiple
                  ? selected.includes(option.value)
                    ? selected.filter((item) => item !== option.value)
                    : [...selected, option.value]
                  // Tapping the chosen option again clears an optional choice.
                  : value === option.value && !field.required ? '' : option.value)}
              />
            )) : null}
            {(field.type === 'SELECT' || multiple) && options.length === 0 ? (
              <Text style={styles.hint}>No options are available right now.</Text>
            ) : null}

            {field.type === 'TEXT' || field.type === 'PARTICIPANT_REF' ? (
              <>
                <TextInput
                  accessibilityLabel={field.label}
                  style={styles.input}
                  value={typeof value === 'string' ? value : ''}
                  onChangeText={(text) => onChange(field.key, text)}
                  editable={!disabled}
                  maxLength={field.type === 'TEXT' ? field.maxLength : undefined}
                  autoCapitalize={field.type === 'PARTICIPANT_REF' ? 'characters' : 'sentences'}
                  autoCorrect={field.type === 'TEXT'}
                  placeholder={field.type === 'PARTICIPANT_REF' ? `e.g. ${participantIdExample}` : undefined}
                  placeholderTextColor={COLORS.textDisabled}
                />
                {field.type === 'PARTICIPANT_REF' ? (
                  <Text style={styles.hint}>Enter the other rider&apos;s pre-registration ID.</Text>
                ) : null}
              </>
            ) : null}

            {errors[field.key] ? (
              <Text accessibilityRole="alert" style={styles.error}>{errors[field.key]}</Text>
            ) : null}
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 12 },
  label: { color: COLORS.textPrimary, fontSize: 14, fontWeight: '600', marginBottom: 6 },
  choice: { minHeight: 36, flexDirection: 'row', alignItems: 'center', gap: 9 },
  mark: { width: 18, height: 18, borderWidth: 1, borderColor: COLORS.gray[500] },
  circle: { borderRadius: 9 },
  square: { borderRadius: 3 },
  markChecked: { borderWidth: 5, borderColor: COLORS.primary },
  choiceLabel: { color: COLORS.textPrimary, fontSize: 14, flex: 1 },
  input: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 16,
    color: COLORS.textPrimary,
  },
  hint: { color: COLORS.textSecondary, fontSize: 12, marginTop: 4 },
  error: { color: COLORS.danger, fontSize: 13, marginTop: 4 },
});

export default ActivityInputForm;
