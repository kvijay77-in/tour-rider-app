import { getMyApplication } from '../../src/services/api/applicantApi';
import { ApiError, apiClient } from '../../src/services/api/apiClient';

jest.mock('../../src/services/api/apiClient', () => {
  class MockApiError extends Error {
    constructor(message: string, public statusCode: number, public errorCode?: string) {
      super(message);
    }
  }
  return { ApiError: MockApiError, apiClient: { get: jest.fn() } };
});

jest.mock('../../src/utils/logger', () => ({
  logger: { debug: jest.fn(), info: jest.fn(), warn: jest.fn(), error: jest.fn() },
}));

const mockedGet = apiClient.get as jest.MockedFunction<typeof apiClient.get>;

beforeEach(() => jest.clearAllMocks());

describe('getMyApplication', () => {
  it('reads the caller application from the encoded tour path', async () => {
    mockedGet.mockResolvedValueOnce({
      success: true,
      data: { preRegistrationId: 'P7', status: 'CONFIRMED' },
      timestamp: '',
    });

    await expect(getMyApplication('TOUR/1')).resolves.toMatchObject({ preRegistrationId: 'P7' });
    expect(mockedGet.mock.calls[0]?.[0]).toBe('/v1/tours/TOUR%2F1/applicants/me');
  });

  it('returns null when the rider has not applied (404)', async () => {
    mockedGet.mockRejectedValueOnce(new ApiError('Not found', 404, 'APPLICATION_NOT_FOUND'));

    await expect(getMyApplication('T1')).resolves.toBeNull();
  });

  it('throws other failures', async () => {
    mockedGet.mockRejectedValueOnce(new ApiError('No profile', 403, 'RIDER_NOT_IN_TOUR'));

    await expect(getMyApplication('T1')).rejects.toMatchObject({ statusCode: 403 });
  });
});
