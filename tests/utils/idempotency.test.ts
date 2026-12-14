import { newIdempotencyKey } from '../../src/utils/idempotency';

const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newIdempotencyKey', () => {
  afterEach(() => jest.restoreAllMocks());

  it('returns a new UUID v4 each time', () => {
    const keys = Array.from({ length: 50 }, () => newIdempotencyKey());

    keys.forEach((key) => expect(key).toMatch(UUID_V4));
    expect(new Set(keys).size).toBe(keys.length);
  });

  it.each([
    [0x00, '00000000-0000-4000-8000-000000000000'],
    [0xff, 'ffffffff-ffff-4fff-bfff-ffffffffffff'],
  ])('sets the version and variant bits for random bytes of %i', (byte, expected) => {
    jest.spyOn(crypto, 'getRandomValues').mockImplementation((array) => {
      (array as Uint8Array).fill(byte);
      return array;
    });

    expect(newIdempotencyKey()).toBe(expected);
  });
});
