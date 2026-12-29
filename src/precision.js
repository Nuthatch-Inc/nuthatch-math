// Every finite binary64 is an integer coefficient times a power of two.
// Keeping the coefficient odd makes equivalent powers share one representation.
const bits = new DataView(new ArrayBuffer(8));

// Zero has exponent -Infinity. Cap the largest finite binade because
// Math.log2 can round its exponent up to 1024.
export function binaryExponent(magnitude) {
  return Math.min(1023, Math.floor(Math.log2(magnitude)));
}

function storedParts(value) {
  bits.setFloat64(0, value);
  const word = bits.getBigUint64(0);
  const biased = Number((word >> 52n) & 2047n);
  const coefficient = (word & ((1n << 52n) - 1n)) | (biased ? 1n << 52n : 0n);
  return { coefficient: value < 0 ? -coefficient : coefficient, shift: biased ? biased - 1075 : -1074 };
}

export function binaryParts(value) {
  if (value === 0) return { coefficient: 0n, shift: 0 };
  let { coefficient, shift } = storedParts(value);
  while ((coefficient & 1n) === 0n) { coefficient >>= 1n; shift++; }
  return { coefficient, shift };
}

// Exact integer multiples of the smallest positive binary64.
export function binary64Units(value) {
  const { coefficient, shift } = storedParts(value);
  return coefficient << BigInt(shift + 1074);
}

// Exact difference of two squared complex magnitudes, in units of 2^shift.
// Align the squared coefficients only when a rounded norm is ambiguous.
export function squaredMagnitudeDifference(x, y, u, v = 0) {
  const a = storedParts(x), b = storedParts(y), c = storedParts(u), d = storedParts(v);
  const exponent = part => part.coefficient ? part.shift : Infinity;
  const base = Math.min(exponent(a), exponent(b), exponent(c), exponent(d));
  if (base === Infinity) return { coefficient: 0n, shift: 0 };
  const square = part => part.coefficient === 0n ? 0n
    : (part.coefficient * part.coefficient) << BigInt(2 * (part.shift - base));
  return { coefficient: square(a) + square(b) - square(c) - square(d), shift: 2 * base };
}

// Successive prefixes often stay at the same binary precision. Retain the
// divisor for that interval, even when smaller samples require an exact sum.
export function binary64UnitDivider(length) {
  const count = BigInt(length);
  const binaryLength = (count & (count - 1n)) === 0n;
  const lengthShift = binaryLength
    ? BigInt(typeof length === 'bigint' ? count.toString(2).length - 1 : Math.log2(length)) : 0n;
  let divisor = count, shiftBy = lengthShift, quantum = Number.MIN_VALUE;
  let lower = 0n, upper = count << 53n;

  return units => {
    const magnitude = units < 0n ? -units : units;
    if (magnitude < lower || magnitude >= upper) {
      const integer = magnitude / count;
      const shift = Math.max(0, integer.toString(2).length - 53);
      divisor = count << BigInt(shift);
      shiftBy = lengthShift + BigInt(shift);
      quantum = 2 ** (shift - 1074);
      lower = shift ? divisor << 52n : 0n;
      upper = divisor << 53n;
    }
    let significand = binaryLength ? magnitude >> shiftBy : magnitude / divisor;
    const remainder = binaryLength ? magnitude & (divisor - 1n) : magnitude - significand * divisor;
    const twiceRemainder = 2n * remainder;
    if (twiceRemainder > divisor || (twiceRemainder === divisor && (significand & 1n))) significand++;
    const rounded = Number(significand) * quantum;
    return units < 0n ? -rounded : rounded;
  };
}

export function divideBinary64Units(units, length) {
  return binary64UnitDivider(length)(units);
}
