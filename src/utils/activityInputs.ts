/**
 * Form logic for activity `inputFields` (used by `ActivityInputForm`).
 * The backend remains authoritative; these checks only give early feedback.
 */

import type { ActivityInputField, EventActivity, SelfEventRecordRequest } from '../types/event';
import type { ActivityInputValue, IdKindFormat } from '../types/registration';

export type ActivityInputValues = Record<string, ActivityInputValue>;
/** Option values still offered, keyed by field key (`enabledInputOptions`). */
export type EnabledInputOptions = Record<string, string[]>;

/** Pseudo field for activities with `variantOptions`; submitted as `variantSelected`. */
export const VARIANT_FIELD_KEY = 'variantSelected';

const PARTICIPANT_ID_PATTERN = /^[A-Z]{1,4}[0-9]{1,6}$/;
const DEFAULT_TEXT_MAX_LENGTH = 500;
const EXAMPLE_ID_NUMBER = 12;

/** The activity's input fields, plus a required choice for its variant options. */
export function getActivityFormFields(activity: EventActivity): ActivityInputField[] {
  const fields = activity.inputFields ?? [];
  const variants = activity.variantOptions ?? [];
  if (variants.length === 0) return fields;
  return [
    ...fields,
    {
      key: VARIANT_FIELD_KEY,
      label: 'Option',
      type: 'SELECT',
      required: true,
      options: variants.map((option) => (
        typeof option === 'string'
          ? { value: option, label: option }
          : { value: option.value, label: option.label ?? option.value }
      )),
    },
  ];
}

/** Example pre-registration ID in the tour's format, e.g. `P12` or `P012`. */
export function getParticipantIdExample(format?: IdKindFormat): string {
  const digits = String(EXAMPLE_ID_NUMBER).padStart(format?.padLength ?? 0, '0');
  return `${format?.prefix || 'P'}${digits}`;
}

export function getEnabledOptions(
  field: ActivityInputField,
  enabled?: EnabledInputOptions,
): Array<{ value: string; label: string }> {
  const allowed = enabled?.[field.key];
  const options = field.options ?? [];
  return allowed ? options.filter((option) => allowed.includes(option.value)) : options;
}

function chosenValues(value: ActivityInputValue | undefined): string[] {
  if (Array.isArray(value)) return value;
  return typeof value === 'string' && value !== '' ? [value] : [];
}

/** Form values from the latest submission, without options that are no longer offered. */
export function getInitialInputValues(
  fields: ActivityInputField[],
  submitted?: ActivityInputValues,
  enabled?: EnabledInputOptions,
): ActivityInputValues {
  const values: ActivityInputValues = {};
  for (const field of fields) {
    const previous = submitted?.[field.key];
    const offered = new Set(getEnabledOptions(field, enabled).map((option) => option.value));
    if (field.type === 'BOOLEAN') {
      values[field.key] = previous === true;
    } else if (field.type === 'MULTI_SELECT') {
      values[field.key] = chosenValues(previous).filter((value) => offered.has(value));
    } else if (field.type === 'SELECT') {
      values[field.key] = typeof previous === 'string' && offered.has(previous) ? previous : '';
    } else {
      values[field.key] = typeof previous === 'string' ? previous : '';
    }
  }
  return values;
}

/** Labels of previously chosen options that resubmitting would drop. */
export function getUnavailableSelections(
  fields: ActivityInputField[],
  submitted?: ActivityInputValues,
  enabled?: EnabledInputOptions,
): string[] {
  return fields.flatMap((field) => {
    const offered = new Set(getEnabledOptions(field, enabled).map((option) => option.value));
    return (field.options ?? [])
      .filter((option) => chosenValues(submitted?.[field.key]).includes(option.value) && !offered.has(option.value))
      .map((option) => option.label);
  });
}

/** Human-readable `label: value` lines for submitted inputs. */
export function describeInputs(
  fields: ActivityInputField[],
  inputs?: ActivityInputValues,
): string[] {
  if (!inputs) return [];
  return fields.flatMap((field) => {
    const value = inputs[field.key];
    if (value === undefined) return [];
    const optionLabel = (item: string) => field.options?.find((option) => option.value === item)?.label ?? item;
    if (typeof value === 'boolean') return [`${field.label}: ${value ? 'Yes' : 'No'}`];
    const text = chosenValues(value).map(optionLabel).join(', ');
    return text ? [`${field.label}: ${text}`] : [];
  });
}

export interface ValidatedInputs {
  /** Error message per field key. */
  errors: Record<string, string>;
  /** Error that does not belong to one field. */
  formError?: string;
  /** Values to submit; empty optional fields are left out. */
  payload: ActivityInputValues;
  valid: boolean;
}

export function validateActivityInputs(
  fields: ActivityInputField[],
  values: ActivityInputValues,
  options: {
    enabled?: EnabledInputOptions;
    ownParticipantId?: string;
    /**
     * Require at least one value. The backend keeps the previous submission when
     * a record carries no values, so an empty update would silently do nothing.
     */
    requireValue?: boolean;
  } = {},
): ValidatedInputs {
  const errors: Record<string, string> = {};
  const payload: ActivityInputValues = {};

  for (const field of fields) {
    const raw = values[field.key];

    if (field.type === 'BOOLEAN') {
      payload[field.key] = raw === true;
      continue;
    }

    let value: string | string[] = field.type === 'MULTI_SELECT'
      ? chosenValues(raw)
      : typeof raw === 'string' ? raw.trim() : '';

    if (value.length === 0) {
      if (field.required) errors[field.key] = `${field.label} is required.`;
      continue;
    }

    if (field.type === 'SELECT' || field.type === 'MULTI_SELECT') {
      const offered = new Set(getEnabledOptions(field, options.enabled).map((option) => option.value));
      if (!chosenValues(value).every((item) => offered.has(item))) {
        errors[field.key] = `${field.label} has an option that is no longer available.`;
      }
    } else if (field.type === 'PARTICIPANT_REF') {
      value = (value as string).toUpperCase();
      if (!PARTICIPANT_ID_PATTERN.test(value)) {
        errors[field.key] = `${field.label} must be a pre-registration ID.`;
      } else if (value === options.ownParticipantId) {
        errors[field.key] = `${field.label} cannot be yourself.`;
      }
    } else if ((value as string).length > (field.maxLength ?? DEFAULT_TEXT_MAX_LENGTH)) {
      errors[field.key] = `${field.label} is too long.`;
    }

    payload[field.key] = value;
  }

  const hasErrors = Object.keys(errors).length > 0;
  const formError = !hasErrors && options.requireValue && fields.length > 0 && Object.keys(payload).length === 0
    ? 'Enter or choose at least one value.'
    : undefined;

  return { errors, formError, payload, valid: !hasErrors && !formError };
}

/** Self-record body; the variant pseudo field is sent as `variantSelected`. */
export function buildSelfRecordRequest(
  activityId: string,
  payload: ActivityInputValues = {},
): SelfEventRecordRequest {
  const { [VARIANT_FIELD_KEY]: variant, ...inputs } = payload;
  return {
    activityId,
    ...(Object.keys(inputs).length > 0 ? { inputs } : {}),
    ...(typeof variant === 'string' ? { variantSelected: variant } : {}),
  };
}
