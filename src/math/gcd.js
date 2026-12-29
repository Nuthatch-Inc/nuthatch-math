/** Greatest common divisor of nonnegative integer grid strides. */
export function gcd(a, b) {
  while (b) {
    const next = a % b;
    a = b;
    b = next;
  }
  return a;
}
