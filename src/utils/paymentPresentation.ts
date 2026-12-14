/** How payments are shown. Pure functions. */

/** Paise as rupees with Indian grouping, for example `₹1,23,456.50`. */
export function formatPaise(amountPaise: number): string {
  const sign = amountPaise < 0 ? '-' : '';
  const total = Math.abs(Math.round(amountPaise));
  const rupees = String(Math.floor(total / 100));
  const paise = String(total % 100).padStart(2, '0');
  // The last three digits form one group; the digits before them go in pairs.
  const head = rupees.slice(0, -3).replace(/\B(?=(\d{2})+$)/g, ',');
  const grouped = head ? `${head},${rupees.slice(-3)}` : rupees;
  return `${sign}₹${grouped}.${paise}`;
}
