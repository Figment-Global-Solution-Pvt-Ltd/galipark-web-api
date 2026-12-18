// Vehicle number rules. Same rules as the app and the website.

const STANDARD = /^([A-Z]{2})(\d{2})([A-Z]{1,3})(\d{4})$/; // MH31AB1234
const BH_SERIES = /^(\d{2})(BH)(\d{4})([A-Z]{1,2})$/; // 22BH1234AA

/** "mh 31-ab 1234" -> "MH31AB1234" */
export const normalizePlate = (input) => String(input).toUpperCase().replace(/[^A-Z0-9]/g, '');

export const isValidPlate = (plate) => STANDARD.test(plate) || BH_SERIES.test(plate);

/** Other drivers only ever see a part of the number: MH 31 •• 1234 */
export function maskPlate(plate) {
  const match = STANDARD.exec(plate) || BH_SERIES.exec(plate);
  if (!match) return plate;
  const [, a, b, , d] = match;
  return `${a} ${b} •• ${d}`;
}
