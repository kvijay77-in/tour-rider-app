import { formatPaise } from '../../src/utils/paymentPresentation';

describe('formatPaise', () => {
  it.each([
    [0, '₹0.00'],
    [5, '₹0.05'],
    [100, '₹1.00'],
    [99900, '₹999.00'],
    [123450, '₹1,234.50'],
    [2500000, '₹25,000.00'],
    [12345650, '₹1,23,456.50'],
    [1234567890, '₹1,23,45,678.90'],
    [-123450, '-₹1,234.50'],
  ])('shows %i paise as %s', (paise, expected) => {
    expect(formatPaise(paise)).toBe(expected);
  });
});
