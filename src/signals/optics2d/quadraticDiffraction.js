import { binaryParts, binary64UnitDivider } from '../../math/binaryParts.js';

export function diffractionAxes(wavelength, distance, rows, cols, pitch) {
  const x = diffractionAxis(wavelength, distance, cols, pitch.dx);
  const y = rows === cols && Math.abs(pitch.dx) === Math.abs(pitch.dy)
    ? x : diffractionAxis(wavelength, distance, rows, pitch.dy);
  return { x, y };
}

// The two paraxial models have opposite quadratic phases. In quarter
// turns each axis contributes 2λz·(k/(N·pitch))². Reduce this rational
// before introducing π so exact nodes stay zero and nearby phases keep
// their sign. Only the nonnegative bins of each axis need preparation.
// The point-transfer API supplies a single frequency instead of a grid.
export function diffractionAxis(wavelength, distance, count, pitch, frequency) {
  const point = frequency !== undefined;
  const l = binaryParts(wavelength), z = binaryParts(distance);
  const f = binaryParts(point ? frequency : 1), p = binaryParts(point ? 1 : pitch);
  const shift = BigInt(l.shift + z.shift + 2 * (f.shift - p.shift) + 1);
  let numerator = l.coefficient * z.coefficient * f.coefficient ** 2n;
  let denominator = (p.coefficient * BigInt(point ? 1 : count)) ** 2n;
  if (shift > 0n) numerator <<= shift;
  else denominator <<= -shift;
  // An integer number of half turns per k² makes the whole axis
  // constant or alternating, since k² and k have the same parity.
  // Only even grids can realize alternating signs as a periodic shift.
  // Test the exact coefficient before rounding any phasor.
  let sampleShift = null;
  if (!point) {
    if (count === 1 || numerator % (4n * denominator) === 0n) sampleShift = 0;
    else if (!(count & 1) && numerator % (2n * denominator) === 0n) sampleShift = count / 2;
  }
  const divide = binary64UnitDivider(denominator);
  const size = point ? 1 : Math.floor(count / 2) + 1;
  const quarters = new Uint8Array(size), residual = new Float64Array(size);
  const real = new Float64Array(size), imag = new Float64Array(size), value = { re: 0, im: 0 };
  for (let i = 0; i < size; i++) {
    const n = point ? numerator : numerator * BigInt(i * i);
    let q = n / denominator, r = n % denominator;
    if (2n * r > denominator) { q++; r -= denominator; }
    if (2n * r < -denominator) { q--; r += denominator; }
    quarters[i] = Number(q & 3n);
    residual[i] = r ? divide(r << 1074n) : 0;
    rotateQuarterTurns(quarters[i], residual[i], value);
    real[i] = value.re;
    imag[i] = value.im;
  }
  return { quarters, residual, real, imag, sampleShift };
}

export function rotateQuarterTurns(quadrant, offset, out) {
  const angle = Math.PI / 2 * offset;
  const c = Math.cos(angle), s = Math.sin(angle);
  switch (quadrant & 3) {
    case 0: out.re = c; out.im = s; break;
    case 1: out.re = -s; out.im = c; break;
    case 2: out.re = -c; out.im = -s; break;
    case 3: out.re = s; out.im = -c; break;
  }
}

export function diffractionPhasor(x, y, col, row, out) {
  const a = x.real[col], b = x.imag[col], c = y.real[row], d = y.imag[row];
  out.re = a * c - b * d;
  out.im = a * d + b * c;
  // If the product could lose the 24 bits needed at publication, combine
  // the reduced angles before rounding the small component. Two eighth
  // turns on different axes must give a true quarter turn. A pure real or
  // imaginary factor already makes the multiplication an exact rotation.
  if ((Math.abs(out.re) < 2 ** -24 || Math.abs(out.im) < 2 ** -24) && a && b && c && d) {
    let quadrant = x.quarters[col] + y.quarters[row];
    const u = x.residual[col], v = y.residual[row];
    let offset = u + v;
    if (offset > .5) { offset = (u - .5) + (v - .5); quadrant++; }
    else if (offset < -.5) { offset = (u + .5) + (v + .5); quadrant--; }
    rotateQuarterTurns(quadrant, offset, out);
  }
}
