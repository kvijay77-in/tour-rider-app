import {
  buildSelfRecordRequest,
  describeInputs,
  getActivityFormFields,
  getInitialInputValues,
  getParticipantIdExample,
  getUnavailableSelections,
  validateActivityInputs,
  VARIANT_FIELD_KEY,
} from '../../src/utils/activityInputs';
import type { ActivityInputField } from '../../src/types/event';

const addons: ActivityInputField = {
  key: 'addons',
  label: 'Add-ons',
  type: 'MULTI_SELECT',
  options: [
    { value: 'SINGLE', label: 'Single occupancy' },
    { value: 'JERSEY', label: 'Extra jersey' },
  ],
};
const roommate: ActivityInputField = { key: 'roommate', label: 'Roommate', type: 'PARTICIPANT_REF', required: true };

describe('validateActivityInputs', () => {
  it('normalizes a pre-registration ID and rejects a bad or own ID', () => {
    expect(validateActivityInputs([roommate], { roommate: ' p27 ' })).toMatchObject({
      valid: true, payload: { roommate: 'P27' },
    });
    expect(validateActivityInputs([roommate], { roommate: '27' }).errors.roommate).toContain('pre-registration ID');
    expect(validateActivityInputs([roommate], { roommate: 'P12' }, { ownParticipantId: 'P12' }).errors.roommate)
      .toContain('yourself');
    expect(validateActivityInputs([roommate], { roommate: '' }).errors.roommate).toBe('Roommate is required.');
  });

  it('leaves out empty optional values and rejects options that are switched off', () => {
    expect(validateActivityInputs([addons], { addons: [] })).toMatchObject({ valid: true, payload: {} });
    expect(validateActivityInputs([addons], { addons: ['SINGLE'] }, { enabled: { addons: ['JERSEY'] } }).valid)
      .toBe(false);
  });

  it('can require at least one value', () => {
    const result = validateActivityInputs([addons], { addons: [] }, { requireValue: true });
    expect(result.valid).toBe(false);
    expect(result.formError).toContain('at least one value');
  });

  it('keeps a false boolean and enforces the text length', () => {
    const fields: ActivityInputField[] = [
      { key: 'vegan', label: 'Vegan', type: 'BOOLEAN' },
      { key: 'note', label: 'Note', type: 'TEXT', maxLength: 3 },
    ];
    expect(validateActivityInputs(fields, { vegan: false, note: '' }, { requireValue: true })).toMatchObject({
      valid: true, payload: { vegan: false },
    });
    expect(validateActivityInputs(fields, { note: 'long' }).errors.note).toBe('Note is too long.');
  });
});

it('prefills from the latest submission and reports options that are no longer offered', () => {
  const enabled = { addons: ['JERSEY'] };
  const submitted = { addons: ['SINGLE', 'JERSEY'] };

  expect(getInitialInputValues([addons, roommate], submitted, enabled)).toEqual({ addons: ['JERSEY'], roommate: '' });
  expect(getUnavailableSelections([addons], submitted, enabled)).toEqual(['Single occupancy']);
  expect(describeInputs([addons, roommate], submitted)).toEqual(['Add-ons: Single occupancy, Extra jersey']);
});

it('adds a required choice for variant options', () => {
  const fields = getActivityFormFields({ activityId: 'A1', name: 'Kit', sequenceNo: 1, variantOptions: ['S', 'M'] });
  expect(fields).toEqual([expect.objectContaining({ key: VARIANT_FIELD_KEY, type: 'SELECT', required: true })]);
});

it('shows an example ID in the tour format', () => {
  expect(getParticipantIdExample()).toBe('P12');
  expect(getParticipantIdExample({ prefix: 'APP', padLength: 3 })).toBe('APP012');
});

it('builds the self-record body, sending the variant separately', () => {
  expect(buildSelfRecordRequest('A1')).toEqual({ activityId: 'A1' });
  expect(buildSelfRecordRequest('A1', { [VARIANT_FIELD_KEY]: 'S', roommate: 'P2' })).toEqual({
    activityId: 'A1', variantSelected: 'S', inputs: { roommate: 'P2' },
  });
});
