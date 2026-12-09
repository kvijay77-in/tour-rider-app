import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react-native';

import { TourContextPicker } from '../../../src/components/tour/TourContextPicker';
import { TourStatus, type Tour } from '../../../src/types/tour';

jest.mock('@expo/vector-icons', () => ({ Ionicons: () => null }));
jest.mock('../../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const tour = (tourId: string, name: string): Tour => ({
  tourId,
  name,
  startDate: '2026-02-10',
  endDate: '2026-02-17',
  status: TourStatus.ACTIVE,
  createdAt: '2026-01-01T00:00:00Z',
  updatedAt: '2026-01-01T00:00:00Z',
});

const tours = [tour('T1', 'Tour One'), tour('T2', 'Tour Two')];

function isChecked(element: { props: { accessibilityState?: { checked?: boolean } } }): boolean {
  return element.props.accessibilityState?.checked === true;
}

describe('TourContextPicker', () => {
  it('requires a choice before confirming when nothing is preselected', () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const { getByText, getByTestId } = render(
      <TourContextPicker
        tours={tours}
        defaultTourId={null}
        registeredTourIds={['T2']}
        confirmLabel="Continue"
        onConfirm={onConfirm}
      />,
    );

    expect(isChecked(getByTestId('tour-option-T1'))).toBe(false);
    expect(isChecked(getByTestId('tour-option-T2'))).toBe(false);
    expect(getByText('Registered')).toBeTruthy();

    fireEvent.press(getByText('Continue'));
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('confirms the chosen tour with the default option', async () => {
    const onConfirm = jest.fn().mockResolvedValue(undefined);
    const { getByText, getByTestId } = render(
      <TourContextPicker
        tours={tours}
        defaultTourId={null}
        registeredTourIds={[]}
        confirmLabel="Continue"
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(getByTestId('tour-option-T2'));
    fireEvent.press(getByTestId('tour-set-default'));
    fireEvent.press(getByText('Continue'));

    await waitFor(() => expect(onConfirm).toHaveBeenCalledWith('T2', true));
  });

  it('preselects the current tour and ticks the default option for the default tour', () => {
    const { getByTestId, getByText } = render(
      <TourContextPicker
        tours={tours}
        currentTourId="T1"
        defaultTourId="T1"
        registeredTourIds={[]}
        confirmLabel="Switch tour"
        onConfirm={jest.fn()}
      />,
    );

    expect(isChecked(getByTestId('tour-option-T1'))).toBe(true);
    expect(isChecked(getByTestId('tour-set-default'))).toBe(true);
    expect(getByText('Current')).toBeTruthy();
    expect(getByText('Default')).toBeTruthy();

    fireEvent.press(getByTestId('tour-option-T2'));
    expect(isChecked(getByTestId('tour-set-default'))).toBe(false);
  });

  it('shows an error when the switch fails', async () => {
    const onConfirm = jest.fn().mockRejectedValue(new Error('offline'));
    const { getByText, getByTestId, findByText } = render(
      <TourContextPicker
        tours={tours}
        defaultTourId={null}
        registeredTourIds={[]}
        confirmLabel="Continue"
        onConfirm={onConfirm}
      />,
    );

    fireEvent.press(getByTestId('tour-option-T1'));
    fireEvent.press(getByText('Continue'));

    expect(await findByText('The tour could not be loaded. Please try again.')).toBeTruthy();
  });
});
