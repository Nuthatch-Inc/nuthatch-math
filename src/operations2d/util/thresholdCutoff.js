import { binaryParts } from '../../math/binaryParts.js';

// A GPU component is binary32, but a saved cutoff is binary64. An inclusive
// component comparison needs the first binary32 value at or above the cutoff.
function ceilingFloat32Bits(value) {
  const view = new DataView(new ArrayBuffer(4));
  view.setFloat32(0, value);
  const rounded = view.getFloat32(0);
  let bits = view.getUint32(0);
  if (rounded < value) bits += rounded < 0 ? -1 : 1;
  return bits === 0x80000000 ? 0 : bits;
}

// Align the exact square of the saved cutoff to a power of 2^16. Its
// 106-bit significand and up to 15 alignment bits fit in four uints.
export function setThresholdCutoff(gl, locs, threshold, magnitude) {
  gl.uniform1ui(locs.u_cutoffBits, ceilingFloat32Bits(threshold));
  if (!magnitude || threshold <= 0) return;
  const squared = threshold * threshold;
  // Even a flushed subnormal product is below the margin on this range.
  // Its upper bound keeps the sum of the two component squares finite.
  const normalRange = squared >= 2 ** -100 && squared <= 2 ** 126;
  const margin = squared * 2 ** -20;
  const integerSquare = Number.isInteger(threshold) && squared <= 2 ** 23 ? squared : -1;
  gl.uniform3f(locs.u_squaredBounds, normalRange ? squared - margin : 0,
    normalRange ? squared + margin : Infinity, integerSquare);
  const { coefficient, shift } = binaryParts(threshold);
  const base = Math.floor(2 * shift / 16);
  const square = coefficient * coefficient << BigInt(2 * shift - 16 * base);
  const word = n => Number((square >> BigInt(32 * n)) & 0xffffffffn);
  gl.uniform1i(locs.u_cutoffBase, base);
  gl.uniform4ui(locs.u_cutoffSquare, word(0), word(1), word(2), word(3));
}

export const MAGNITUDE_CUTOFF_GLSL = `
uniform highp uint u_cutoffBits;
uniform highp vec3 u_squaredBounds;

// Preserve cutoff and coefficient bits even on GPUs that flush tiny floats.
bool passesComponent(float value) {
    uint bits = floatBitsToUint(value);
    if ((bits & 0x7fffffffu) > 0x7f800000u) return false;
    if (bits == 0x80000000u) bits = 0u;
    if ((bits >> 31u) != (u_cutoffBits >> 31u)) return bits < u_cutoffBits;
    return (bits >> 31u) == 0u ? bits >= u_cutoffBits : bits <= u_cutoffBits;
}
uniform int u_cutoffBase;
uniform highp uvec4 u_cutoffSquare;

// Square the 24-bit significand and align its base-65536 digits to the
// same absolute binary positions as the cutoff. All products fit in uint.
uvec4 squareDigits(uint bits, out int base) {
    int e = int(bits >> 23u);
    uint m = (bits & 0x7fffffu) | (e == 0 ? 0u : 0x800000u);
    int shift = 2 * (max(e, 1) - 150);
    base = shift >> 4;
    uint slide = uint(shift & 15);
    uint lo = m & 65535u, hi = m >> 16u;
    uint a = lo * lo, b = 2u * lo * hi + (a >> 16u), c = hi * hi + (b >> 16u);
    uvec4 digits = uvec4(a & 65535u, b & 65535u, c, 0u);
    return ((digits << slide) & 65535u) | (uvec4(0u, digits.xyz) >> (16u - slide));
}

uint digitAt(uvec4 digits, int index) {
    return index < 0 || index >= 4 ? 0u : digits[index];
}

bool passesMagnitude(vec2 z) {
    uvec2 bits = floatBitsToUint(z) & 0x7fffffffu;
    uint largest = max(bits.x, bits.y);
    if (largest > 0x7f800000u) return false;
    if ((u_cutoffBits >> 31u) != 0u || largest >= u_cutoffBits) return true;
    if (min(bits.x, bits.y) == 0u) return false;
    float t = uintBitsToFloat(u_cutoffBits);
    if (u_cutoffBits >= 0x01000000u && !isinf(t) && uintBitsToFloat(largest) < t * 0.5) return false;
    vec2 v = uintBitsToFloat(bits);
    float squared = dot(v, v);
    if (squared < u_squaredBounds.x) return false;
    if (squared > u_squaredBounds.y) return true;
    // Both components are smaller than the cutoff here. For this small
    // integer case, both products and their sum are exact in binary32.
    if (u_squaredBounds.z >= 0.0 && all(equal(floor(v), v))) return squared >= u_squaredBounds.z;

    // Resolve the remaining boundary using the exact component squares.
    int reBase, imBase;
    uvec4 re = squareDigits(bits.x, reBase), im = squareDigits(bits.y, imBase);
    int last = max(max(reBase, imBase) + 4, u_cutoffBase + 7);
    uint carry = 0u;
    bool atLeast = true;
    for (int pos = min(min(reBase, imBase), u_cutoffBase); pos <= last; ++pos) {
        uint sum = digitAt(re, pos - reBase) + digitAt(im, pos - imBase) + carry;
        carry = sum >> 16u;
        int k = pos - u_cutoffBase;
        uint cutoff = k < 0 || k >= 8 ? 0u : (u_cutoffSquare[k / 2] >> uint(16 * (k & 1))) & 65535u;
        if ((sum & 65535u) != cutoff) atLeast = (sum & 65535u) > cutoff;
    }
    return atLeast;
}
`;
