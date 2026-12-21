import { ApiError } from '../../src/services/api/apiClient';
import { getEventErrorMessage } from '../../src/utils/eventPresentation';
import {
  FORBIDDEN_MESSAGE,
  NETWORK_MESSAGE,
  NOT_SET_UP_MESSAGE,
  SERVER_ERROR_MESSAGE,
  SERVICE_UNAVAILABLE_MESSAGE,
  SESSION_EXPIRED_MESSAGE,
  TOO_MANY_REQUESTS_MESSAGE,
  getServerErrorMessage,
} from '../../src/utils/requestErrorPresentation';

jest.mock('../../src/config/subscription.config', () => ({
  subscriptionConfig: {
    organizer: null,
    auth: { userPoolId: 'test-pool', userPoolClientId: 'test-client' },
    api: { baseUrl: 'https://api.example.com' },
  },
  isSingleSubscriptionMode: () => false,
}));

describe('getServerErrorMessage', () => {
  it.each([
    [0, 'NETWORK_ERROR', NETWORK_MESSAGE],
    [0, 'CONFIG_ERROR', NOT_SET_UP_MESSAGE],
    [401, undefined, SESSION_EXPIRED_MESSAGE],
    [403, 'FORBIDDEN', FORBIDDEN_MESSAGE],
    [429, undefined, TOO_MANY_REQUESTS_MESSAGE],
    [500, 'INTERNAL_ERROR', SERVER_ERROR_MESSAGE],
    [503, undefined, SERVICE_UNAVAILABLE_MESSAGE],
  ])('maps %s %s', (status, code, message) => {
    expect(getServerErrorMessage(new ApiError('x', status, code))).toBe(message);
  });

  it('leaves other errors to the caller', () => {
    expect(getServerErrorMessage(new ApiError('x', 409, 'ALREADY_APPLIED'))).toBeNull();
    expect(getServerErrorMessage(new Error('x'))).toBeNull();
  });

  it('gives a business code priority over the status', () => {
    expect(getEventErrorMessage('RIDER_NOT_IN_TOUR', 'x', 403)).toBe('Your sign-in is not linked to a rider profile.');
  });
});
