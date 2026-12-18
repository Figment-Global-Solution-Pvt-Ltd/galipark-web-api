/** Price for a stay. Free slots cost 0, paid slots are charged per started minute, rounded up to a rupee, at least ₹1. */
export function calcFee(pricePerHour, minutes) {
  if (pricePerHour <= 0) return 0;
  return Math.max(1, Math.ceil((pricePerHour * minutes) / 60));
}
