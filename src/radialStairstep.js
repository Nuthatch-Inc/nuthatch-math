// Choose the radial plateau from the integer pixel lattice and the authored
// binary64 parameters. The cached uniform pack and its GLSL decoder share this layout.
import { binaryParts } from './math/binaryParts.js';

// u_auxA.y selects a method or gives the transition count. u_paramsA.x carries the amplitude.
// method                     u_paramsA.y, z, w                  u_auxA.x
// DIRECT                     center, width, 0                   unused
// SITE_LEVELS (whole)        unused, unused, 0                  shorter axis
// SITE_LEVELS (packed)       estimate bias, rate, bits          shorter axis
// BINARY_ROOT                remaining digits, sign/tie, start  twice-level offset
//                            (signed 2 for a tie below, otherwise signed 1)
// BINARY_ROOT_SITES          remaining digits, sign, start      floored level offset
// transition count >= 0      unused, width, first fraction      initial level
const DIRECT = -1;
const SITE_LEVELS = -2;
const BINARY_ROOT = -3;
const BINARY_ROOT_SITES = -4;

const maxTableEntries = 65536;
const maxTransitions = maxTableEntries / 2;
const rowWidth = 256;

// Across all octants, short <= long. The triangular rows below the shorter
// axis and fixed-width rows beyond it cover each attainable pair only once.
function radialLevelTable(shortAxis, longAxis, center, width, radiusMax, sites, bits = 0) {
  // This bound guarantees one candidate integer jump at most in the
  // uncertainty interval, including cancellation against the rounded sqrt.
  const error = 4 * Number.EPSILON * (1 + (radiusMax + Math.abs(center)) / Math.abs(width));
  if (!(error < 0.25)) return null;
  const c = binaryParts(center), w = binaryParts(width);
  const shift = Math.min(c.coefficient ? c.shift : 0, w.shift, 0);
  const centerUnits = c.coefficient << BigInt(c.shift - shift);
  const widthUnits = w.coefficient << BigInt(w.shift - shift);
  const squareShift = BigInt(-2 * shift);
  const levelsPerWord = bits ? Math.floor(24 / bits) : 1;
  const entries = Math.ceil(sites / levelsPerWord);
  const textureWidth = Math.min(rowWidth, entries);
  const data = new Float32Array(Math.ceil(entries / textureWidth) * textureWidth);
  const mask = (1 << bits) - 1;
  let i = 0, word = 0, bit = 0;
  for (let long = 0; long <= longAxis; long++) {
    for (let short = 0; short <= Math.min(shortAxis, long); short++) {
      const squared = long * long + short * short;
      const q = (Math.sqrt(squared) - center) / width * 0.5 + 0.5;
      const nearest = Math.round(q);
      let level = Math.floor(q);
      if (Math.abs(q - nearest) <= error) {
        // Decide sqrt(squared) against the exact authored dyadic jump.
        const jump = centerUnits + (2n * BigInt(nearest) - 1n) * widthUnits;
        const difference = jump < 0n ? 1n : (BigInt(squared) << squareShift) - jump * jump;
        const reached = width > 0 ? difference >= 0n : difference <= 0n;
        level = reached ? nearest : nearest - 1;
      }
      if (bits) {
        word |= (level & mask) << bit;
        bit += bits;
        if (bit + bits > 24) {
          data[i++] = word;
          bit = 0;
          word = 0;
        }
      } else data[i++] = level;
    }
  }
  if (bit) data[i] = word;
  return { data, width: textureWidth };
}

function radialStairstepUniforms(acc, center, width) {
  const maxX = acc.zeroCentered ? Math.floor(acc.dimX / 2) : acc.dimX - 1;
  // Centered Math coordinates use centerY-row; Image uses its negative.
  const maxY = acc.zeroCentered ? Math.floor(acc.dimY / 2) : acc.dimY - 1;
  const maxSquared = maxX * maxX + maxY * maxY;
  const shortAxis = Math.min(maxX, maxY), longAxis = Math.max(maxX, maxY);
  const cached = acc._radialStairstep;
  if (cached?.center === center && cached.width === width && cached.maxSquared === maxSquared && cached.shortAxis === shortAxis) return cached;
  const result = { center, width, maxSquared, shortAxis,
    paramY: center, paramZ: width, paramW: 0, auxX: 0, modeOrCount: DIRECT };
  acc._radialStairstep = result;

  const radiusMax = Math.sqrt(maxSquared);
  const capacity = Math.ceil(radiusMax / Math.abs(width) * 0.5) + 1;
  const sites = (shortAxis + 1) * (shortAxis + 2) / 2 + (longAxis - shortAxis) * (shortAxis + 1);
  if (sites <= maxTableEntries && sites < 2 * capacity) {
    // A small field may contain vastly more possible jumps than sample sites.
    const levels = radialLevelTable(shortAxis, longAxis, center, width, radiusMax, sites);
    if (levels) {
      result.modeOrCount = SITE_LEVELS; // Zero bits selects a complete level per site.
      result.auxX = shortAxis;
      result.table = levels;
      return result;
    }
  }
  if (capacity > maxTransitions && maxSquared <= 2 ** 24) {
    // The squared lattice radius is exact in Float32. For r*rate+bias the
    // highp sqrt (two-ulp inverse sqrt plus a 2.5-ulp reciprocal),
    // rounded uniforms, multiply and add
    // together cost less than 8 float epsilons of this absolute bound.
    const rate = 0.5 / width, bias = 0.5 - center * rate;
    const bound = 1 + (radiusMax + Math.abs(center)) * Math.abs(rate);
    if (bound < 2 ** 24) {
      const levelError = 1 + 8 * 2 ** -23 * bound; // Includes flooring the estimate.
      const bits = Math.floor(Math.log2(2 * levelError)) + 1;
      if (Math.ceil(sites / Math.floor(24 / bits)) <= maxTableEntries) {
        // One true level modulo 2^bits lies within levelError of the GPU estimate.
        result.modeOrCount = SITE_LEVELS;
        result.auxX = shortAxis;
        result.paramW = bits;
        result.paramZ = rate;
        result.paramY = bias;
        result.table = radialLevelTable(shortAxis, longAxis, center, width, radiusMax, sites, bits);
        return result;
      }
    }
    // At a power-of-two sampling rate the scaled radial coordinate is sqrt(N)
    // for an integer N. A noninteger root differs from its nearest integer k
    // by |N-k²|/(sqrt(N)+k), at least 1/(2*scaledRadius+1).
    const digits = -Math.round(Math.log2(Math.abs(width)));
    const scale = 2 ** digits;
    const scaledRadius = radiusMax * scale;
    if (digits >= 0 && digits <= 27 && Math.abs(width) === 1 / scale
        && scaledRadius < 2 ** 28) {
      const signedScale = Math.sign(width) * scale;
      // Twice the level before flooring is ±sqrt(N) + 1 - center/width.
      // Doubling also admits the usual zero-centered generator offsets.
      const origin = Math.round(1 - center * signedScale);
      const tail = (1 - origin) - center * signedScale;
      if (Math.abs(origin) <= 2 ** 24 && Math.abs(tail) < 0.25 / (scaledRadius + 1)) {
        result.modeOrCount = BINARY_ROOT;
        result.auxX = origin;
        result.paramZ = Math.sign(width) * (tail < 0 ? 2 : 1);
      } else {
        // floor(offset + radius/period) is the sum of the individual floors
        // plus one carry. Store one exact plateau bit per octant site.
        const c = -center * signedScale * 0.5;
        const whole = Math.floor(c);
        const offset = whole + Number(c >= whole + 0.5);
        if (Math.abs(offset) > 2 ** 24 || Math.ceil(sites / 24) > maxTableEntries) return result;
        const table = radialLevelTable(shortAxis, longAxis, center, width, radiusMax, sites, 1);
        if (!table) return result;
        result.modeOrCount = BINARY_ROOT_SITES;
        result.auxX = offset;
        result.paramZ = Math.sign(width);
        result.table = table;
      }
      // Begin below 2^30, then extend the root. All trial products fit uint32.
      const startDigits = Math.min(digits, Math.floor(Math.log2(32767 / Math.max(1, radiusMax))));
      result.paramW = startDigits;
      result.paramY = digits - startDigits;
      return result;
    }
  }
  if (capacity > maxTransitions || maxSquared > 0xffffffff) return result;

  const c = binaryParts(center), w = binaryParts(width);
  const exponent = Math.min(c.coefficient ? c.shift : 0, w.shift, 0);
  const units = p => p.coefficient << BigInt(p.shift - exponent);
  const direction = Math.sign(width), half = units(w) * BigInt(direction);
  const period = 2n * half;
  const numerator = half - BigInt(direction) * units(c);
  const initial = numerator / period - (numerator < 0n && numerator % period !== 0n ? 1n : 0n);
  // Adjacent levels must be separately representable by the float output.
  if (initial < -16777216n || initial > 16777216n) return result;
  const first = direction > 0 ? period - (numerator - initial * period) : numerator - initial * period;
  const squareShift = BigInt(-2 * exponent);
  const fractionMask = (1n << squareShift) - 1n;
  const textureWidth = Math.min(rowWidth, 2 * capacity);
  const data = new Float32Array(Math.ceil(2 * capacity / textureWidth) * textureWidth);
  let count = 0;
  for (let boundary = first; count < capacity; boundary += period) {
    const square = boundary * boundary;
    // Increasing steps include their exact boundary. Decreasing steps leave
    // the old plateau only strictly beyond it (ties go to the larger level).
    const increment = direction < 0 || (square & fractionMask) !== 0n ? 1n : 0n;
    const start = Number((square >> squareShift) + increment);
    if (start > maxSquared) break;
    data[2 * count] = Math.floor(start / 65536);
    data[2 * count + 1] = start % 65536;
    count++;
  }
  result.modeOrCount = count;
  result.auxX = Number(initial);
  // The fractional offset is used only to select the nearest candidate jump.
  // Its exact side is decided using the two integer words in the texture.
  result.paramW = Number((first << 24n) / period) / 2 ** 24;
  result.table = { data, width: textureWidth };
  return result;
}

// Pack the radial-specific meanings of the generic polar slots once per
// geometry/parameter change. Keep the caller's amplitude, channel and default sampler.
export function applyRadialStairstepUniforms(acc, spec) {
  const uniforms = radialStairstepUniforms(acc, spec.center, spec.width);
  spec.aux1 = uniforms.modeOrCount;
  spec.aux0 = uniforms.auxX;
  spec.center = uniforms.paramY;
  spec.width = uniforms.paramZ;
  spec.extra = uniforms.paramW;
  if (uniforms.table) spec.table = uniforms.table;
}

// The matching decoder runs only for corrected modes. DIRECT uses the ordinary
// generator. All corrected modes return one plateau before amplitude and channel selection.
export const RADIAL_STAIRSTEP_GLSL = `
const float RADIAL_STEP_DIRECT = ${DIRECT}.0;

int radialSiteIndex(vec2 pos, int shortAxis) {
    ivec2 xy = abs(ivec2(pos));
    int hi = max(xy.x, xy.y), lo = min(xy.x, xy.y);
    int rows = min(hi, shortAxis + 1);
    return rows * (rows + 1) / 2 + (hi - rows) * rows + lo;
}

float radialStairstepLevel(vec2 pos, float r, float radiusSquared) {
    const float SITE_LEVELS = ${SITE_LEVELS}.0;
    const float BINARY_ROOT = ${BINARY_ROOT}.0;
    const float BINARY_ROOT_SITES = ${BINARY_ROOT_SITES}.0;
    if (u_auxA.y == SITE_LEVELS) {
        int index = radialSiteIndex(pos, int(u_auxA.x));
        int stride = textureSize(u_waveletA, 0).x;
        int bits = int(u_paramsA.w);
        int perWord = bits > 0 ? 24 / bits : 1;
        int word = index / perWord;
        float level = texelFetch(u_waveletA, ivec2(word % stride, word / stride), 0).r;
        if (bits > 0) {
            int modulus = 1 << bits;
            int residue = (int(level) >> ((index % perWord) * bits)) & (modulus - 1);
            int estimate = int(floor(r * u_paramsA.z + u_paramsA.y));
            int correction = ((residue - estimate + modulus / 2) & (modulus - 1)) - modulus / 2;
            level = float(estimate + correction);
        }
        return level;
    }
    if (u_auxA.y == BINARY_ROOT || u_auxA.y == BINARY_ROOT_SITES) {
        uint shift = uint(u_paramsA.w);
        uint squared = uint(radiusSquared) << (2u * shift);
        uint root = uint(r * float(1u << shift));
        if (root * root > squared) root--;
        else if ((root + 1u) * (root + 1u) <= squared) root++;
        uint remainder = squared - root * root;
        for (int i = 0; i < int(u_paramsA.y); i++) {
            // (2*root+1)^2 exceeds (2*root)^2 by 4*root+1.
            uint trial = 4u * root + 1u;
            remainder *= 4u;
            root *= 2u;
            if (remainder >= trial) { remainder -= trial; root++; }
        }
        // A negative noninteger floors to -root-1. At an exact root the
        // authored offset alone decides which side of the integer to take.
        bool negative = u_paramsA.z < 0.0;
        if (u_auxA.y == BINARY_ROOT_SITES) {
            int shortDim = int(min(u_dimX, u_dimY));
            int shortAxis = u_zeroCentered == 1 ? shortDim / 2 : shortDim - 1;
            int index = radialSiteIndex(pos, shortAxis);
            int word = index / 24, stride = textureSize(u_waveletA, 0).x;
            int packedBits = int(texelFetch(u_waveletA, ivec2(word % stride, word / stride), 0).r);
            int parity = (packedBits >> (index % 24)) & 1;
            int signedRoot = negative ? -int(root) - int(remainder != 0u) : int(root);
            int base = int(u_auxA.x) + (signedRoot >> 1);
            return float(base + ((parity ^ base) & 1));
        }
        bool below = remainder == 0u ? abs(u_paramsA.z) == 2.0 : negative;
        int level = (int(u_auxA.x) + (negative ? -int(root) : int(root)) - int(below)) >> 1;
        return float(level);
    }
    // A nonnegative tag counts the transitions stored in the texture.
    int count = int(u_auxA.y), passed = 0;
    if (count > 0) {
        float position = (r / abs(u_paramsA.z)) * 0.5 - u_paramsA.w;
        float nearest = floor(position + 0.5);
        // Away from a jump even rounded sqrt/division identify the plateau.
        // Within their error bound the exact integer comparison decides.
        float uncertainty = 16.0 * exp2(-23.0) * max(1.0, abs(position));
        if (abs(position - nearest) > uncertainty) {
            passed = clamp(int(floor(position)) + 1, 0, count);
        } else {
            int i = clamp(int(nearest), 0, count - 1) * 2;
            int stride = textureSize(u_waveletA, 0).x;
            ivec2 texel = ivec2(i % stride, i / stride);
            uint high = uint(texelFetch(u_waveletA, texel, 0).r);
            uint low = uint(texelFetch(u_waveletA, texel + ivec2(1, 0), 0).r);
            uvec2 xy = uvec2(abs(pos));
            uint squared = xy.x * xy.x + xy.y * xy.y;
            passed = i / 2 + int(squared >= ((high << 16u) | low));
        }
    }
    return u_auxA.x + sign(u_paramsA.z) * float(passed);
}
`;
