import React from 'react';
import { Text } from 'react-native';
import { render, screen } from '@testing-library/react-native';

import { EnvBanner } from '../../src/components/common/EnvBanner';
import { getEnvBannerLabel } from '../../src/config/appVariant';

jest.mock('../../src/config/appVariant', () => ({ getEnvBannerLabel: jest.fn() }));
jest.mock('react-native-safe-area-context', () => ({
  SafeAreaProvider: 'SafeAreaProvider',
  useSafeAreaInsets: () => ({ top: 20, bottom: 0, left: 0, right: 0 }),
}));

const mockLabel = getEnvBannerLabel as jest.Mock;

function renderBanner() {
  render(React.createElement(EnvBanner, null, React.createElement(Text, null, 'content')));
}

describe('EnvBanner', () => {
  it.each(['DEV', 'TEST'])('shows the %s strip above the content', (label) => {
    mockLabel.mockReturnValue(label);
    renderBanner();
    expect(screen.getByText(label)).toBeTruthy();
    expect(screen.getByText('content')).toBeTruthy();
  });

  it('renders only the content, with no wrapper, when there is no label', () => {
    mockLabel.mockReturnValue(null);
    renderBanner();
    expect(screen.toJSON()).toEqual(expect.objectContaining({ type: 'Text', children: ['content'] }));
  });
});
