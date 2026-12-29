import { RADIAL_STAIRSTEP_GLSL } from '../radialStairstep.js';
import { RADIAN_PHASOR_GLSL } from './trigonometry.js';
import { PHASE_PRODUCT_GLSL } from './phaseProduct.js';
import { SMALL_COMPONENT_GLSL } from '../gpuRuntime/scaledComplexGLSL.js';
import { NORMALIZED_SINC_GLSL, POLAR_PHASOR_GLSL } from '../gpuRuntime/reducedPhasorGLSL.js';
import { BESSEL_J0_GLSL, BESSEL_J1_GLSL } from '../signals/generators2d/radialBesselGLSL.js';
import { BESSEL_JN_GLSL } from './bessel.js';
import { GAUSSIAN_DERIVATIVE_NORMALIZATION } from '../signals/generators/gaussianDerivativeConstants.js';
// Full-length Cartesian factors contain the exact sample for each pixel. Raw
// callers may also provide shorter factors sampled across the same image.
const CARTESIAN_FACTOR_GLSL = `
float cartesianFactor(highp sampler2D samples, float pixel, float dimension, int row) {
    int width = textureSize(samples, 0).x;
    if (width == int(dimension)) {
        return texelFetch(samples, ivec2(int(pixel), row), 0).r;
    }
    // Texel position = pixel * width / dimension - 1/2. Pixel centers
    // are half integers. Keep the fraction exact until the final division
    // so long profiles retain the interpolation weight and exact knots.
    int span = 2 * int(dimension);
    int position = max(0, int(2.0 * pixel) * width - int(dimension));
    int left = position / span;
    float first = texelFetch(samples, ivec2(left, row), 0).r;
    int remainder = position - left * span;
    if (remainder == 0 || left == width - 1) return first;
    float weight = float(remainder) / float(span);
    return mix(first, texelFetch(samples, ivec2(left + 1, row), 0).r, weight);
}`;

/**
 * Separable Function Shaders
 *
 * These shaders render 2D signals from two 1D components (X and Y dimensions)
 * using either Cartesian or Polar coordinate systems.
 *
 * Cartesian: f(x,y) = valX(x) * valY(y)
 * Polar: f(r,θ) = valR(r) * valTheta(θ)
 *
 * Also includes single-dimension preview shaders that show only one component.
 */

/**
 * Cartesian: multiply valX(u) * valY(v)
 * u_texA is horizontal (width X), u_texB is vertical (height Y)
 *
 * Storage can be square-padded or native rectangular.
 * Authored component arrays use screen-row order; framebuffer rows run upward.
 * Positioning depends on u_zeroCentered:
 * - zeroCentered=1: data is CENTERED in the canvas
 * - zeroCentered=0: data is corner-indexed; yAxisMode is encoded in the uploaded Y data.
 */
export const FS_CARTESIAN = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA; // X component
uniform highp sampler2D u_texB; // Y component
uniform bool u_phaseFactors;
uniform vec2 u_storageSize;
uniform float u_dimX;     // Actual data width
uniform float u_dimY;     // Actual data height
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
in vec2 v_uv;
out vec4 outColor;

${CARTESIAN_FACTOR_GLSL}
${PHASE_PRODUCT_GLSL}

void main() {
    // Address storage fragments, then convert to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        // Centered: smaller dimension is centered within canvas
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        // Corner storage is bottom-left; screen rows begin above its top edge.
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // A varies with X (u), row 0
    float valA = cartesianFactor(u_texA, dataX, u_dimX, 0);
    // B varies with Y (v), row 0
    float valB = cartesianFactor(u_texB, dataY, u_dimY, 0);

    if (u_phaseFactors) {
        float lowA = cartesianFactor(u_texA, dataX, u_dimX, 1);
        float lowB = cartesianFactor(u_texB, dataY, u_dimY, 1);
        outColor = vec4(phaseProduct(vec2(valA, lowA), vec2(valB, lowB)), 0.0, 1.0);
        return;
    }
    float prod = valA * valB;
    // Output depends on target channel via colormask
    outColor = vec4(prod, prod, prod, 1.0);
}`;

/**
 * Cartesian Complex: multiply complex 1D components (Ar + i*Ai) * (Br + i*Bi)
 * Formula: Real = Ar*Br - Ai*Bi, Imag = Ar*Bi + Ai*Br
 * Takes 4 1D textures: realA, imagA, realB, imagB
 * Outputs to R channel (real result) and G channel (imag result) simultaneously
 */
export const FS_CARTESIAN_COMPLEX = `#version 300 es
precision highp float;
precision highp int;
${PHASE_PRODUCT_GLSL}
uniform highp sampler2D u_texRealA; // Real part of A (X dimension)
uniform highp sampler2D u_texImagA; // Imaginary part of A (X dimension)
uniform highp sampler2D u_texRealB; // Real part of B (Y dimension)
uniform highp sampler2D u_texImagB; // Imaginary part of B (Y dimension)
uniform float u_dimX;     // Actual data width
uniform float u_dimY;     // Actual data height
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
in vec2 v_uv;
out vec4 outColor;

${CARTESIAN_FACTOR_GLSL}

void main() {
    // Address storage fragments, then convert to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        // Centered: smaller dimension is centered within canvas
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        // Corner storage is bottom-left; screen rows begin above its top edge.
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // A components vary with X (u)
    float Ar = cartesianFactor(u_texRealA, dataX, u_dimX, 0);
    float Ai = cartesianFactor(u_texImagA, dataX, u_dimX, 0);
    // B components vary with Y (v)
    float Br = cartesianFactor(u_texRealB, dataY, u_dimY, 0);
    float Bi = cartesianFactor(u_texImagB, dataY, u_dimY, 0);

    outColor = vec4(complexProduct(vec2(Ar, Ai), vec2(Br, Bi)), 0.0, 1.0);
}`;

/**
 * Polar: R varies with radius, Theta varies with angle
 * Requires calculating r,theta from UV
 *
 * Canvas is always square (maxDim × maxDim), but data may be non-square (dimX × dimY)
 * v_uv convention: v_uv.y=0 at BOTTOM (WebGL), v_uv.y=1 at TOP
 * Positioning depends on u_zeroCentered:
 * - zeroCentered=1: origin at CENTER of canvas, r=0 at center, r extends to corners
 * - zeroCentered=0: origin at BOTTOM-LEFT corner (v_uv=(0,0)), r=0 at corner, r extends outward
 */
// A represented sample must keep its exact table entry. Native length()
// and atan() can miss integer radii and diagonal angles by several ulps.
const POLAR_LATTICE_GLSL = `
precision highp int;
${PHASE_PRODUCT_GLSL}

uint squaredRadius(vec2 pos) {
    // Preserve the integer sum before the first floating-point rounding.
    // For example, 4096² + 1 and 4096² round to the same Float32.
    uvec2 p = uvec2(abs(pos));
    return p.x * p.x + p.y * p.y;
}

vec2 polarRadius(vec2 pos) {
    uint n = squaredRadius(pos);
    float radiusSquared = float(n);
    float r = sqrt(radiusSquared);
    uint nearest = uint(r + 0.5);
    if (nearest * nearest == n) return vec2(float(nearest), 0.0);
    // Chrome on Metal can use different sqrt approximations on a later draw.
    // Recover r*r - radiusSquared before rounding the square. One Newton
    // correction keeps the side of a nearby Step boundary reproducible.
    float residual = phaseProductTail(r, r, radiusSquared) - float(int(n - uint(radiusSquared)));
    return phaseSum(r, -residual / (2.0 * r));
}
`;

// Tabulate the direction halfway between successive quarter-degree knots
// in the first octant. Split the tangent at 16 fractional bits. This lets
// the shader subtract the large terms in the cross product as integers.
const POLAR_MIDPOINTS = Array.from({ length: 180 }, (_, j) => {
    const slope = Math.tan((j + 0.5) * Math.PI / 720) * 65536;
    const whole = Math.round(slope);
    return `vec2(${whole}.0, ${(slope - whole).toPrecision(17)})`;
}).join(',\n    ');

// Both continuous functions and sampled factors need the same direction.
// Keep the exact eighth-degree tick separate from the small offset in turns.
const POLAR_DIRECTION_GLSL = `
${POLAR_LATTICE_GLSL}
const vec2 polarMidpoints[180] = vec2[180](
    ${POLAR_MIDPOINTS}
);
vec3 polarDirection(vec2 pos, bool fineOffset) {
    vec2 p = abs(pos);
    float x = max(p.x, p.y), y = min(p.x, p.y);
    // One turn is 2880 eighth-degree ticks. Preserve axes, diagonals
    // and the origin exactly. The centered negative X axis uses +180°.
    int ticks = y == 0.0 ? 0 : 360;
    vec2 offset = vec2(0.0);
    if (y > 0.0 && y < x) {
        // Native atan only selects a nearby direction. Resolve the small
        // angle from it using tan(a-b) and atan(t) = t - t³/3 + O(t⁵).
        int j = clamp(int(atan(y, x) * (720.0 / PI)), 0, 179);
        vec2 slope = polarMidpoints[j];
        int crossHigh = 65536 * int(y) - int(slope.x) * int(x);
        float t = (float(crossHigh) - slope.y * x)
                / (65536.0 * x + (slope.x + slope.y) * y);
        ticks = 2 * j + 1;
        offset.x = (t / 6.283185307179586) * (1.0 - t * t / 3.0);
        if (fineOffset) {
            // Preserve the displacement for a steep slope, a short period
            // or cancellation between samples. Two valid GPU divisions can
            // differ by an ulp. Correct the quotient before using it in the
            // series, then convert to turns with a split 1/(2π).
            vec2 top = phaseAdd(vec2(float(crossHigh), 0.0), -phaseProduct(vec2(x, 0.0), vec2(slope.y, 0.0)));
            vec2 bottom = phaseAdd(vec2(65536.0*x, 0.0), phaseProduct(vec2(y, 0.0), slope));
            vec2 error = phaseAdd(top, -phaseProduct(vec2(t, 0.0), bottom));
            vec2 ratio = phaseSum(t, error.x / bottom.x);
            float square = ratio.x * ratio.x;
            float correction = ratio.x * square * (-1.0/3.0 + square/5.0);
            vec2 angle = phaseSum(ratio.x, ratio.y + correction);
            offset = phaseProduct(angle, vec2(0.15915493667125702, 6.420638326565253e-9));
        }
    }
    if (p.y > p.x) { ticks = 720 - ticks; offset = -offset; }
    if (pos.x < 0.0) { ticks = 1440 - ticks; offset = -offset; }
    if (pos.y < 0.0) { ticks = -ticks; offset = -offset; }
    return vec3(float(ticks), offset);
}
`;

// The first component is the lower table index. The other two give the
// signed distance from the midpoint, retaining the low part of the angle.
const POLAR_THETA_INDEX_GLSL = `
${POLAR_DIRECTION_GLSL}
vec3 polarThetaIndex(vec2 pos, int sampleCount) {
    vec3 direction = polarDirection(pos, true);
    int ticks = int(direction.x);
    // Full-circle samples omit +180°. A corner grid includes 0° and 90°.
    // Raw callers can pass a different number of samples along either grid.
    int count = u_zeroCentered == 1 ? sampleCount : 4 * (sampleCount - 1);
    if (u_zeroCentered == 1) ticks += 1440;
    int scaled = ticks * count;
    int lower = scaled / 2880;
    float numerator = float(scaled - lower * 2880 - 1440);
    float fraction = numerator / 2880.0;
    // On the usual quarter-degree grid the tick is a midpoint or a knot.
    // For other spacings recover the remainder of the division as well.
    float error = count == 1440 ? 0.0 : -phaseProductTail(fraction, 2880.0, numerator) / 2880.0;
    vec2 d = phaseAdd(vec2(fraction, error), phaseProduct(vec2(float(count), 0.0), direction.yz));
    float shift = floor(d.x);
    float part = d.x - shift;
    if (part > 0.5 || (part == 0.5 && d.y >= 0.0)) shift += 1.0;
    return vec3(float(lower) + shift, d.x - shift, d.y);
}
`;

// A polar factor is a numeric table. Hardware LINEAR filtering may round its
// fractional weight to 1/256, even when the stored samples are full Float32.
const POLAR_SAMPLE_GLSL = `
${SMALL_COMPONENT_GLSL}
// A radius just below a knot can round up to that knot. Use the tail
// both to choose the interval and to interpolate within it.
vec3 polarRadiusIndex(vec2 radius) {
    float lower = floor(radius.x);
    if (radius.x == lower && radius.y < 0.0) lower -= 1.0;
    return vec3(lower, radius.x - (lower + 0.5), radius.y);
}

bool smallPolarPair(float a, float b) {
    return max(abs(a), abs(b)) < 5.048709793414476e-29; // 2^-94
}

vec2 interpolatePolarPair(vec2 a, vec2 b, vec2 fromMidpoint) {
    // The weighted terms can both fall below the GPU's normal range even
    // when the interpolated value is normal. Lift the pair before weighting.
    bool lift = smallPolarPair(a.x, b.x);
    if (lift) {
        a = scaleUp32(a);
        b = scaleUp32(b);
    }
    // Halve before subtraction to keep opposite large samples in range.
    vec2 mid = phaseAdd(0.5 * a, 0.5 * b);
    vec2 slope = phaseAdd(0.5 * b, -0.5 * a);
    vec2 value = phaseAdd(mid, phaseProduct(slope, 2.0 * fromMidpoint));
    return lift ? scaleDown32(value) : value;
}

float samplePolarFactor(highp sampler2D samples, vec3 index) {
    int last = textureSize(samples, 0).x - 1;
    int lower = clamp(int(index.x), 0, last);
    float a = texelFetch(samples, ivec2(lower, 0), 0).r;
    if (index.x < 0.0 || lower == last || index.yz == vec2(-0.5, 0.0)) return a;
    float b = texelFetch(samples, ivec2(lower + 1, 0), 0).r;
    if (floatBitsToUint(a) == floatBitsToUint(b)) return a;
    // Rounding the interpolation weight can erase a small nonzero result
    // anywhere in the interval, including next to a knot.
    if (sign(a) != sign(b) || smallPolarPair(a, b)) {
        return interpolatePolarPair(vec2(a, 0.0), vec2(b, 0.0), index.yz).x;
    }
    // For like signs, use the distance from the nearer endpoint.
    return index.y <= 0.0 ? mix(a, b, (0.5 + index.y) + index.z)
                          : mix(b, a, (0.5 - index.y) - index.z);
}
`;

export const FS_POLAR = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA; // R component
uniform highp sampler2D u_texB; // Theta component
uniform bool u_phaseFactors;
uniform float u_dimX;     // Actual data width (image width)
uniform float u_dimY;     // Actual data height (image height)
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
uniform int u_yAxisImageMode; // 0 = math Y up, 1 = image Y down
in vec2 v_uv;
out vec4 outColor;

#define PI 3.14159265359

${POLAR_THETA_INDEX_GLSL}
${POLAR_SAMPLE_GLSL}

// Keep both rows of a phase table through interpolation. A weighted sum
// of two rounded, large angles can lose the entire change between them.
vec2 phaseSample(highp sampler2D samples, int i) {
    return vec2(texelFetch(samples, ivec2(i, 0), 0).r, texelFetch(samples, ivec2(i, 1), 0).r);
}
vec2 interpolatePhase(highp sampler2D samples, int lower, vec2 fromMidpoint) {
    int last = textureSize(samples, 0).x - 1;
    if (lower < 0) return phaseSample(samples, 0);
    if (lower >= last) return phaseSample(samples, last);
    vec2 a = phaseSample(samples, lower);
    if (fromMidpoint == vec2(-0.5, 0.0)) return a;
    vec2 b = phaseSample(samples, lower + 1);
    if (a == b) return a;
    return interpolatePolarPair(a, b, fromMidpoint);
}

void main() {
    // Address storage fragments, then convert to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        // Centered: smaller dimension is centered within canvas
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        // Corner storage is bottom-left; screen rows begin above its top edge.
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Use INTEGER pixel coordinates to match CPU calculation
    // The CPU uses floor(col) and floor(row) as discrete pixel indices
    // This ensures r=0 at the center pixel, matching the 1D function evaluation
    int col = int(floor(dataX));
    int row = int(floor(dataY));

    // Calculate polar coordinates based on indexing mode
    // CRITICAL: Use integer pixel coordinates to match CPU generate2DRadiusIndices
    vec2 pos;
    float maxR;

    if (u_zeroCentered == 1) {
        // Zero-centered: origin at floor(dimX/2), floor(dimY/2)
        // This matches CPU: centerX = Math.floor(dimX / 2)
        int centerX = int(u_dimX) / 2;
        int centerY = int(u_dimY) / 2;
        float signalY = (u_yAxisImageMode == 1)
            ? float(row - centerY)
            : float(centerY - row);
        pos = vec2(float(col - centerX), signalY);
        // Max radius reaches the corners: sqrt((dimX/2)² + (dimY/2)²)
        maxR = length(vec2(u_dimX * 0.5, u_dimY * 0.5));
    } else {
        // Corner-indexed: yAxisMode controls whether y=0 is top or bottom.
        float signalY = (u_yAxisImageMode == 1)
            ? float(row)
            : float(int(u_dimY) - 1 - row);
        pos = vec2(float(col), signalY);
        // Max radius is the diagonal of the data region
        maxR = length(vec2(u_dimX, u_dimY));
    }

    vec3 theta = polarThetaIndex(pos, textureSize(u_texB, 0).x);
    vec3 radius = polarRadiusIndex(polarRadius(pos));
    if (u_phaseFactors) {
        vec2 r = interpolatePhase(u_texA, int(radius.x), radius.yz);
        vec2 t = interpolatePhase(u_texB, int(theta.x), theta.yz);
        outColor = vec4(phaseProduct(r, t), 0.0, 1.0);
        return;
    }
    float valR = samplePolarFactor(u_texA, radius);
    float valTh = samplePolarFactor(u_texB, theta);

    float prod = valR * valTh;
    outColor = vec4(prod, prod, prod, 1.0);
}`;


/**
 * Polar Complex: multiply complex 1D components (Rr + i*Ri) * (Thr + i*Thi)
 * Formula: Real = Rr*Thr - Ri*Thi, Imag = Rr*Thi + Ri*Thr
 * Takes 4 1D textures: realR, imagR, realTheta, imagTheta
 * Outputs to R channel (real result) and G channel (imag result) simultaneously
 */
export const FS_POLAR_COMPLEX = `#version 300 es
precision highp float;
uniform sampler2D u_texRealA; // Real part of R (radial dimension)
uniform sampler2D u_texImagA; // Imaginary part of R (radial dimension)
uniform sampler2D u_texRealB; // Real part of θ (angular dimension)
uniform sampler2D u_texImagB; // Imaginary part of θ (angular dimension)
uniform float u_dimX;     // Actual data width (image width)
uniform float u_dimY;     // Actual data height (image height)
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
uniform int u_yAxisImageMode; // 0 = math Y up, 1 = image Y down
in vec2 v_uv;
out vec4 outColor;

#define PI 3.14159265359

${POLAR_THETA_INDEX_GLSL}
${POLAR_SAMPLE_GLSL}

void main() {
    // Convert UV [0,1] to pixel coordinates in maxDim space
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Use INTEGER pixel coordinates to match CPU calculation
    int col = int(floor(dataX));
    int row = int(floor(dataY));

    // Calculate polar coordinates based on indexing mode
    vec2 pos;

    if (u_zeroCentered == 1) {
        int centerX = int(u_dimX) / 2;
        int centerY = int(u_dimY) / 2;
        float signalY = (u_yAxisImageMode == 1)
            ? float(row - centerY)
            : float(centerY - row);
        pos = vec2(float(col - centerX), signalY);
    } else {
        float signalY = (u_yAxisImageMode == 1)
            ? float(row)
            : float(int(u_dimY) - 1 - row);
        pos = vec2(float(col), signalY);
    }

    vec3 r = polarRadiusIndex(polarRadius(pos));
    vec3 theta = polarThetaIndex(pos, textureSize(u_texRealB, 0).x);
    float Rr = samplePolarFactor(u_texRealA, r);
    float Ri = samplePolarFactor(u_texImagA, r);
    float Thr = samplePolarFactor(u_texRealB, theta);
    float Thi = samplePolarFactor(u_texImagB, theta);

    outColor = vec4(complexProduct(vec2(Rr, Ri), vec2(Thr, Thi)), 0.0, 1.0);
}`;

/**
 * Continuous polar per-pixel GPU evaluation
 * DANGEROUS ALTERNATIVE CODEPATH: duplicates continuous CPU polar evaluation.
 * GPU authority except for documented double-precision commits. See
 * docs/2026-09-19-changelog-polar-release-parity.md for the precision exception.
 *
 * Evaluates supported 1D function families directly on GPU at per-pixel r/θ coordinates,
 * avoiding CPU generation of N² arrays in accurate polar mode.
 *
 * Supported function IDs:
 * 1 = sine
 * 2 = cosine
 * 3 = gaussian
 * 4 = sinc
 * 5 = rectangle
 * 6 = triangle
 * 7 = step
 * 8 = constant
 * 9 = line
 * 10 = signum
 * 11 = monomial
 * 12 = abs-monomial
 * 13 = stepExponential
 * 14 = zero
 * 15 = sawtooth-wave
 * 16 = triangle-wave
 * 17 = stairstep
 * 18 = square-wave
 * 19 = cosine-chirp
 * 20 = sine-chirp
 * 21 = sinc-squared
 * 22 = lorentzian
 * 23 = double-slit
 * 24 = delta
 * 25 = delta-pair-even
 * 26 = delta-pair-odd
 * 27 = comb
 * 28 = complex-exponential
 * 29 = complex-chirp
 * 30 = complex-constant
 * 31 = bessel
 * 32 = besinc
 * 33 = hamming-window
 * 34 = hann-window
 * 35 = blackman-window
 * 36 = parzen-window
 * 37 = welch-window
 * 38 = morlet-wavelet
 * 39 = gabor-wavelet
 * 40 = mexican-hat-wavelet
 *
 * Each function uses a packed vec4 params representation:
 * params = vec4(amplitude, center, width, extra)
 * - sine/cosine: extra = phase
 * - gaussian: extra = exponent
 * - others: extra unused
 */
export const FS_POLAR_DIRECT_EVAL_V1 = `#version 300 es
precision highp float;
precision highp int;
uniform int u_radialChirpPeriod;
uniform int u_angularChirpTable;
uniform vec2 u_chirpQuadrants;
uniform vec4 u_jumpA;
uniform vec4 u_jumpB;
uniform bool u_phaseFactors;
uniform vec4 u_angularStepsLow;
uniform vec4 u_angularStepsHigh;
uniform float u_dimX;
uniform float u_dimY;
uniform vec2 u_storageSize;
uniform float u_maxDim;
uniform int u_zeroCentered;
uniform int u_yAxisImageMode; // 0 = math Y up, 1 = image Y down
uniform int u_funcIdA;
uniform int u_funcIdB;
uniform highp sampler2D u_waveletA;
uniform highp sampler2D u_waveletB;
uniform int u_forceImagA;
uniform int u_forceImagB;
uniform vec4 u_paramsA;
uniform vec4 u_paramsB;
uniform vec2 u_auxA;
uniform vec2 u_auxB;
in vec2 v_uv;
out vec4 outColor;

#define PI 3.14159265359

${POLAR_DIRECTION_GLSL}

// An all-ones exponent marks infinity or NaN. On ANGLE Metal, using
// isnan/isinf here changed even finite chirp results when the program was relinked.
bool polarIsFinite(float value) {
    return (floatBitsToUint(value) & 0x7fffffffu) < 0x7f800000u;
}

// Algebraic rescaling within the same formula, not a different signal path.
float scaledExponentialV1(float amplitude, float exponent, float factor) {
    if (amplitude == 0.0 || factor == 0.0) return 0.0;
    // Float32 exp can flush a tail before a large amplitude rescales it.
    if (abs(exponent) < 70.0) {
        float direct = (amplitude * exp(exponent)) * factor;
        if (polarIsFinite(direct) && direct != 0.0) return direct;
    }
    return sign(amplitude) * sign(factor) * exp(log(abs(amplitude)) + log(abs(factor)) + exponent);
}

float powInt(float base, int exponent) {
    if (exponent <= 0) return 1.0;
    float result = 1.0;
    for (int i = 0; i < 32; i++) {
        if (i >= exponent) break;
        result *= base;
    }
    return result;
}

float scaledPowerV1(float amplitude, float value, int exponent) {
    if (amplitude == 0.0) return 0.0;
    float direct = amplitude * powInt(value, exponent);
    if (polarIsFinite(direct) && direct != 0.0) return direct;
    if (value == 0.0) return direct;
    float direction = value < 0.0 && exponent % 2 != 0 ? -1.0 : 1.0;
    return sign(amplitude) * direction * exp(log(abs(amplitude)) + float(exponent) * log(abs(value)));
}

float hermitePhysV1(int order, float t) {
    if (order <= 0) return 1.0;
    if (order == 1) return 2.0 * t;

    float hPrev = 1.0;
    float hCurr = 2.0 * t;
    for (int k = 2; k <= 32; k++) {
        if (k > order) break;
        float hNext = 2.0 * t * hCurr - 2.0 * float(k - 1) * hPrev;
        hPrev = hCurr;
        hCurr = hNext;
    }
    return hCurr;
}

const float GAUSSIAN_DERIVATIVE_NORMS[9] = float[](
    ${GAUSSIAN_DERIVATIVE_NORMALIZATION.map(value => value.toExponential(16)).join(', ')}
);
float gaussianDerivativeNormV1(int order) {
    return GAUSSIAN_DERIVATIVE_NORMS[order];
}

// Reduce in coordinate units before dividing. Float reciprocal multiplication
// can turn exact quarter cycles (e.g. 135/180) into a neighboring phase. Correct
// the residual interval after floor and preserve exact boundary comparisons.
float centeredPeriodicPositionV1(float x, float center, float width, float phaseCycles) {
    float period = abs(width);
    float shifted = (x - center) * sign(width) + phaseCycles * period;
    float wrapped = shifted - floor(shifted / period + 0.5) * period;
    if (wrapped >= period * 0.5) wrapped -= period;
    if (wrapped < -period * 0.5) wrapped += period;
    return wrapped;
}

float edgeWord(highp sampler2D edges, int index) {
    int w = textureSize(edges, 0).x;
    return texelFetch(edges, ivec2(index % w, index / w), 0).r;
}

// Compare in physical coordinates only near a jump. The period number
// identifies the copy of this edge. The last word decides an exact hit
// on its neighboring grid circle or ray, including the boundary value 0.
float jumpSide(highp sampler2D edges, int index, vec2 pos, bool angular, float direction) {
    int hi = int(edgeWord(edges, index));
    int lo = int(edgeWord(edges, index+1));
    if (angular) {
        int crossProduct = hi * int(pos.y) - lo * int(pos.x);
        if (crossProduct != 0) return direction * float(sign(crossProduct));
    } else {
        uint threshold = (uint(hi) << 16u) | uint(lo);
        uint n = squaredRadius(pos);
        if (n != threshold) return n < threshold ? -direction : direction;
    }
    return edgeWord(edges, index+2);
}

// A nearest copy is enough to count crossings. If the pixel precedes
// copy k, its last crossing was k−1. Either copy gives the same count
// at the midpoint. Keep the low period and coordinate in the ramp.
vec3 periodicCut(vec2 v, vec2 edge, vec2 period, vec2 pos, bool angular, float direction,
                 highp sampler2D edges, float offset, int stride, int slot) {
    float k = floor((v.x - edge.x) / period.x + 0.5);
    vec2 residual = phaseAdd(phaseAdd(v, -phaseProduct(vec2(k, 0.0), period)), -edge);
    float d = residual.x + residual.y;
    float side = sign(d);
    // This band selects an exact comparison, never a snap to the jump.
    // It dominates the error in a lattice coordinate and a rounded period.
    if (offset > 0.0 && abs(d) <= 0.000004 * max(1.0, abs(v.x))) {
        int index = 3 * (stride * int(k + offset) + slot);
        side = jumpSide(edges, index, pos, angular, direction);
        if (side == 0.0) d = 0.0;
    }
    return vec3(k - (side < 0.0 ? 1.0 : 0.0), side, d);
}

float periodicLevel(int id, vec2 pos, bool angular, vec2 coordinate, vec4 params,
                    vec4 hints, vec2 reduction, highp sampler2D edges) {
    if (hints.w < 0.0) return -params.x; // Bias places the entire square wave on one side.
    float direction = sign(params.z);
    vec2 v = coordinate * direction;
    vec2 period = vec2(abs(params.z), hints.x);
    float offset = hints.w;
    if (offset == 0.0) {
        // With more repetitions than the table can hold, remove whole
        // periods first. Subtract each product separately. Combining
        // them before the subtraction loses the side of a near-zero jump.
        vec2 k = vec2(round(v.x / period.x), 0.0);
        v = phaseAdd(v, -phaseProduct(k, vec2(period.x, 0.0)));
        v = phaseAdd(v, -phaseProduct(k, vec2(period.y, reduction.x)));
        // One block for radius, one per 45° rotation for angle. The
        // final words of the short table give the cycle at each center.
        int blocks = angular ? 9 : 1;
        int block = angular ? clamp(int(round((coordinate.x-reduction.y)/45.0))+4, 0, 8) : 0;
        int words = textureSize(edges, 0).x - blocks;
        int count = words / (blocks * (id == 15 ? 3 : 6));
        float relative = k.x - edgeWord(edges, words + block);
        // The initial quotient can be off by several turns. Leave
        // enough room for periodicCut to remove the remaining turns.
        if (abs(relative) + abs(v.x / period.x) <= float(count/2 - 2)) {
            offset = relative + float(block*count + count/2);
        }
    }
    vec3 first = periodicCut(v, vec2(params.y, hints.y), period, pos, angular, direction,
                             edges, offset, id == 15 ? 1 : 2, 0);
    if (id == 15) {
        // The exact reset itself is the negative endpoint of the ramp.
        float ramp = 2.0 * (first.z / period.x) + (first.y < 0.0 ? 1.0 : -1.0);
        return params.x * clamp(ramp, -1.0, 1.0);
    }
    vec3 last = periodicCut(v, vec2(params.w, hints.z), period, pos, angular, direction,
                            edges, offset, 2, 1);
    if (first.y == 0.0 || last.y == 0.0) return 0.0;
    return first.x > last.x ? params.x : -params.x;
}
${RADIAN_PHASOR_GLSL}
${NORMALIZED_SINC_GLSL}
// Exact binary32 product in two 24-bit pieces, scaled to the width's binade.
// Only used close to an envelope zero or carrier axis.
vec2 sincProductParts(float x, float y, int widthExponent) {
    uvec2 bits = floatBitsToUint(abs(vec2(x, y)));
    ivec2 exponents = ivec2(bits >> 23u);
    uvec2 m = (bits & 0x7fffffu) | (uvec2(notEqual(exponents, ivec2(0))) << 23u);
    uvec2 lo = m & 4095u, hi = m >> 12u;
    uint low = lo.x * lo.y;
    uint middle = hi.x * lo.y + lo.x * hi.y + (low >> 12u);
    uint high = hi.x * hi.y + (middle >> 12u);
    int e = max(exponents.x, 1) + max(exponents.y, 1) - 300 - widthExponent;
    return vec2(float(high) * exp2(float(e + 24)),
                float(((middle & 4095u) << 12u) | (low & 4095u)) * exp2(float(e)));
}

// A shader can use a rounded reciprocal for division, so 21/7 need not
// produce 3. Near an integer, compare the products before dividing. The
// bound selects the more accurate calculation; it never snaps a value.
bool nearAxisV1(float arg, float node) {
    return node != 0.0 && abs(node) <= 8388608.0 && abs(arg - node) <= 9.5367431640625e-7 * abs(node);
}

float axisOffsetV1(float x, float center, float width, float scale, float arg, float node) {
    float delta = x - center;

    // Recover the low part of x-center. The distance from its dominant operand
    // is exact; taking its absolute value prevents shader reassociation.
    float dominant = abs(x) >= abs(center) ? x : -center;
    float other = abs(x) >= abs(center) ? -center : x;
    float distance = abs(delta - dominant);
    float tail = delta < dominant ? other + distance : other - distance;

    if (tail == 0.0 && arg == node) return 0.0;
    float offset = scale * (tail / width);
    if (abs(width) != 1.0 || abs(scale) != 1.0) {
        int widthExponent = max(int(floatBitsToUint(abs(width)) >> 23u), 1) - 127;
        vec2 p = sincProductParts(delta, scale, widthExponent);
        vec2 q = sincProductParts(node, width, widthExponent);
        float divisor = abs(width) / exp2(float(widthExponent));
        float highDistance = abs(p.x - q.x);
        float lowDifference = p.y - q.y;
        float difference = p.x < q.x ? lowDifference - highDistance : lowDifference + highDistance;
        offset += sign(node) * difference / divisor;
    } else offset += arg - node;
    return offset;
}

float centeredNormalizedSinc(float x, float center, float width, float bandwidth) {
    float arg = bandwidth * ((x - center) / width);
    float node = round(arg);
    if (!nearAxisV1(arg, node)) return normalizedSinc(arg);
    float offset = axisOffsetV1(x, center, width, bandwidth, arg, node);
    // sin(π(n+d))/(π(n+d)) = (−1)^n sinc(d) d/(n+d).
    float parity = (int(abs(node)) & 1) == 0 ? 1.0 : -1.0;
    return parity * normalizedSinc(offset) * (offset / (node + offset));
}

vec2 polarPhasor(float angle) {
    if (abs(angle) <= 4096.0) return boundedRadianPhasor(angle);
    return vec2(cos(angle), sin(angle));
}

${BESSEL_J0_GLSL}
${BESSEL_J1_GLSL}
// For large Float32 arguments, subtracting π/4 or 3π/4 can leave the
// argument unchanged. Reduce the argument first, then rotate by −π/4.
vec2 besselWave(float x) {
    if (abs(x) < 8.0) return vec2(0.0);
    vec2 root = radianPhasor(abs(x));
    return 0.7071067811865475 * vec2(root.x + root.y, root.y - root.x);
}
float besselJ0(float x) {
    return besselJ0(x, besselWave(x));
}
float besselJ1(float x) {
    vec2 root = besselWave(x);
    return besselJ1(x, vec2(root.y, -root.x));
}
${BESSEL_JN_GLSL}

vec2 shannonCarrierV1(float x, float center, float width, float frequency) {
    float scale = 4.0 * frequency;
    float quarters = scale * ((x - center) / width);
    if (!polarIsFinite(quarters) || abs(quarters) > 8388608.0) {
        return polarPhasor(2.0 * PI * frequency * ((x - center) / width));
    }
    float node = round(quarters);
    float offset = quarters - node;
    if (nearAxisV1(quarters, node)) {
        offset = axisOffsetV1(x, center, width, scale, quarters, node);
        float step = round(offset);
        node += step;
        offset -= step;
    }
    return applyPhasorQuadrant(reducedPhasor((0.5 * PI) * offset), int(node));
}

// cos²(πu/2) on 0 ≤ u ≤ 1. Keep the half-height exact in the inner
// half and use the distance from the boundary to retain small edge values.
float raisedCosineV1(float u) {
    if (u <= 0.25) return 0.5 * (1.0 + reducedPhasor(PI * u).x);
    if (u <= 0.5) return 0.5 * (1.0 + reducedPhasor(PI * (0.5 - u)).y);
    float c = reducedPhasor((PI * 0.5) * (1.0 - u)).y;
    return c * c;
}

${POLAR_PHASOR_GLSL}
vec2 sinusoidV1(vec2 coordinate, vec4 params, vec2 phaseOffset) {
    vec2 quarterWidth = params.zw * 0.25;
    float quarters = coordinate.x / quarterWidth.x;
    // Only an interactive preview can exceed the committed float phase budget.
    if (!polarIsFinite(quarters) || abs(quarters) > 8388608.0) {
        float angle = 2.0 * PI * ((coordinate.x + params.y + phaseOffset.y) / params.z);
        return params.x * applyPhasorQuadrant(polarPhasor(angle), int(phaseOffset.x));
    }
    // Preserve both the coordinate and the period through cancellation
    // at a zero. Apply the shifted origin after the first reduction so a
    // small center displacement survives even at a very large radius.
    float nearest = round(quarters);
    vec2 relative = phaseAdd(coordinate, -phaseProduct(vec2(nearest, 0.0), quarterWidth));
    vec2 shifted = phaseAdd(relative, vec2(params.y, phaseOffset.y));
    float advance = round(shifted.x / quarterWidth.x);
    vec2 offset = phaseAdd(shifted, -phaseProduct(vec2(advance, 0.0), quarterWidth));
    float fraction = offset.x / params.z;
    float residual = offset.y - phaseProductTail(fraction, params.z, offset.x) - fraction * params.w;
    // Split 2π into its nearest Float32 and the remaining difference.
    vec2 radians = phaseProduct(vec2(fraction, residual / params.z), vec2(6.2831854820251465, -1.748455600074497e-7));
    float angle = phaseSum(radians.x, radians.y).x;
    return params.x * applyPhasorQuadrant(polarSinCos(angle), int(nearest) + int(advance) + int(phaseOffset.x));
}

// The spatial term and authored offset are each within π/4 of their
// nearest axis. Rotate exact axes with signs and component swaps.
vec2 chirpWaveV1(float spatial, float phase, int quadrant) {
    float angle = spatial + phase;
    if (abs(angle) > 0.25 * PI) {
        float step = sign(angle);
        angle = (spatial - step * (0.5 * PI)) + phase;
        quadrant += int(step);
    }
    return applyPhasorQuadrant(reducedPhasor(angle), quadrant);
}

// A positive integer exponent preserves parity on integer arguments.
vec2 polynomialChirpV1(float distance, float width, float exponent, float phase, int quadrant) {
    float z = distance / width;
    // Classify a linear sweep in the original units. A reciprocal
    // approximation can otherwise move 90° / 60° off the negative y axis.
    if (exponent == 1.0 && abs(z) <= 8388608.0) {
        float nearest = round(2.0 * z);
        float offset = distance - (nearest * 0.5) * width;
        return chirpWaveV1(PI * (offset / width), phase, quadrant + int(nearest));
    }
    if (polarIsFinite(z) && z == trunc(z)) {
        float paritySign = mod(abs(z), 2.0) == 0.0 ? 1.0 : -1.0;
        return paritySign * applyPhasorQuadrant(reducedPhasor(phase), quadrant);
    }
    // Near one, GPU pow can lose the small displacement before multiplying
    // the logarithm by a large exponent. log(1+d) = 2*(u + u³/3 + u⁵/5 + …).
    // |u| ≤ 1/63 here; the omitted logarithm terms sum to less than 8e-14.
    // n*d ≤ 7 bounds the positive carrier phase by π*exp(7) < 4096.
    float delta = abs(z) - 1.0;
    float power;
    if (exponent == 1.0) power = abs(z);
    else if (exponent == 2.0) power = z * z;
    else if (abs(delta) <= 1.0 / 32.0 && exponent * delta <= 7.0) {
        float u = delta / (2.0 + delta);
        float u2 = u * u;
        power = exp(exponent * (2.0 * u * (1.0 + u2 * (1.0/3.0 + u2/5.0))));
    } else {
        // Beyond this neighborhood retain the existing large-phase path.
        power = pow(abs(z), exponent);
    }
    if (z < 0.0 && mod(exponent, 2.0) != 0.0) power = -power;
    if (abs(power) > 8388608.0) {
        // Preview only. Settled high phases use the prepared table.
        return applyPhasorQuadrant(polarPhasor(PI * power + phase), quadrant);
    }
    float nearest = round(2.0 * power);
    return chirpWaveV1(PI * (power - nearest * 0.5), phase, quadrant + int(nearest));
}

// a and b are reduced modulo period (at most 2^31-1), so an addition or
// doubling fits in uint. The native product is safe for two 16-bit residues.
uint multiplyChirpMod(uint a, uint b, uint period) {
    if (a <= 1u || b <= 1u) return a * b;
    if ((a | b) <= 65535u) return (a * b) % period;
    uint result = 0u;
    while (b != 0u) {
        if ((b & 1u) != 0u) {
            result += a;
            if (result >= period) result -= period;
        }
        b >>= 1;
        a += a;
        if (a >= period) a -= period;
    }
    return result;
}

vec2 placeChirpWave(int functionId, int forceImag, vec2 wave) {
    if (functionId == 29 && forceImag == 0) return wave;
    float scalar = functionId == 20 ? wave.y : wave.x;
    return forceImag == 1 ? vec2(0.0, scalar) : vec2(scalar, 0.0);
}

vec2 preparedChirpV1(vec2 base, vec4 params) {
    // packChirpOctants marks the diagonal basis with length two.
    bool diagonal = max(abs(base.x), abs(base.y)) > 1.0;
    vec2 gain = diagonal ? params.zw : params.xy;
    if (diagonal) base *= 0.5;
    return complexProduct(base, gain);
}

vec2 radialChirpV1(vec2 position) {
    if (u_radialChirpPeriod == -1) {
        vec2 base = texelFetch(u_waveletA, abs(ivec2(position)), 0).rg;
        return placeChirpWave(u_funcIdA, u_forceImagA, preparedChirpV1(base, u_paramsA));
    }
    uvec2 index = uvec2(abs(position));
    uint radiusSquared = index.x * index.x + index.y * index.y;
    if (u_radialChirpPeriod == -2) {
        // The center and width slots hold two 16-bit halves of the phase
        // increment. Reduce in integer ticks before adding the residual.
        uint increment = (uint(u_paramsA.y) << 16u) | uint(u_paramsA.z);
        uint product = increment * radiusSquared;
        uint nearest = (product + 0x20000000u) >> 30u;
        float ticks = float(int(product - (nearest << 30u))) + u_auxA.y * float(radiusSquared);
        vec2 wave = chirpWaveV1((2.0 * PI / 4294967296.0) * ticks, u_paramsA.w,
            int(nearest) + int(u_chirpQuadrants.x));
        return placeChirpWave(u_funcIdA, u_forceImagA, u_paramsA.x * wave);
    }
    uint period = uint(u_radialChirpPeriod);
    uint base = radiusSquared % period;
    // For a fractional width, reduce r² before multiplying by the denominator squared.
    if (u_auxA.y > 1.0) base = (base * uint(u_auxA.y)) % period;
    uint power = uint(u_auxA.x) >> 1;
    uint residue = 1u;
    while (power > 1u && base > 1u) {
        if ((power & 1u) != 0u) residue = multiplyChirpMod(residue, base, period);
        base = multiplyChirpMod(base, base, period);
        power >>= 1;
    }
    residue = multiplyChirpMod(residue, base, period);
    // Remove a half turn before doubling so even the largest allowed
    // period fits. Only the signed distance to the nearest axis is rounded.
    uint halfPeriod = period >> 1;
    uint twice = 2u * (residue % halfPeriod);
    uint nearest = (twice + (halfPeriod >> 1)) / halfPeriod;
    int delta = int(twice) - int(nearest * halfPeriod);
    int quadrant = int(2u * (residue / halfPeriod) + nearest) + int(u_chirpQuadrants.x);
    // Combine the spatial and offset ticks before floating-point rounding.
    // Each is at most half a quadrant. Recenter their sum so a weak
    // component survives on either side of the next axis.
    delta += int(u_paramsA.y) * 65536 + int(u_paramsA.z);
    if (2 * abs(delta) > int(halfPeriod)) {
        int direction = sign(delta);
        delta -= direction * int(halfPeriod);
        quadrant += direction;
    }
    vec2 wave = chirpWaveV1(PI * (float(delta) / float(period)), u_paramsA.w, quadrant);
    return placeChirpWave(u_funcIdA, u_forceImagA, u_paramsA.x * wave);
}

float evalFunctionV1(int functionId, float x, vec4 params, vec2 aux) {
    float amplitude = params.x;
    float center = params.y;
    float width = params.z;
    float extra = params.w;

    if (functionId == 3) {
        // Shared host validation supplies nonzero width and exponent 1..1000.
        // Retain the authored scale, including resolvable sub-1e-8 widths.
        float normalized = abs((x - center) / width);
        return scaledExponentialV1(amplitude, -PI * pow(normalized, extra), 1.0);
    }
    if (functionId == 4 || functionId == 21) {
        float arg = (x - center) / width;
        float sinc;
        if (extra > 0.5) {
            if (abs(arg) < 1e-8) return amplitude;
            float sine = polarPhasor(arg).y;
            if (functionId == 4) return amplitude * sine / arg;
            sinc = sine / arg;
        } else {
            sinc = centeredNormalizedSinc(x, center, width, 1.0);
        }
        return functionId == 4 ? amplitude * sinc : amplitude * sinc * sinc;
    }
    if (functionId == 5) {
        // Compare |x - center| to the positive half-width. Near an edge,
        // subtract the two largest magnitudes so a tiny center, coordinate
        // or half-width cannot disappear in a rounded sum or difference.
        float larger = max(abs(x), abs(center));
        float smaller = min(abs(x), abs(center));
        bool opposite = (x < 0.0) != (center < 0.0);
        float lhs = opposite ? smaller : larger - max(smaller, width);
        float rhs = opposite ? width - larger : min(smaller, width);
        if (lhs < rhs) return amplitude;
        if (lhs == rhs) return amplitude * 0.5;
        return 0.0;
    }
    if (functionId == 6) {
        float absWidth = abs(width);
        float absDist = abs(x - center);
        if (absDist < absWidth) return amplitude * (1.0 - absDist / absWidth);
        return 0.0;
    }
    if (functionId == 8) {
        return amplitude;
    }
    if (functionId == 11) {
        int n = int(extra); // Host validated integer exponent 0..20.
        float normalized = (x - center) / width;
        return scaledPowerV1(amplitude, normalized, n);
    }
    if (functionId == 12) {
        int n = int(extra); // Host validated integer exponent 0..20.
        float normalized = (x - center) / width;
        return scaledPowerV1(amplitude, abs(normalized), n);
    }
    if (functionId == 13) {
        float dx = x - center;
        if (dx < 0.0) return 0.0;
        if (dx == 0.0) return amplitude * 0.5;
        // Validated positive decay length; do not broaden narrow exponentials.
        return scaledExponentialV1(amplitude, -dx / width, 1.0);
    }
    if (functionId == 14) {
        return 0.0;
    }

    if (functionId == 16) {
        float position = centeredPeriodicPositionV1(x, center, width, extra + 0.5);
        return amplitude * (4.0 * (abs(position) / abs(width)) - 1.0);
    }
    if (functionId == 17) {
        if (amplitude == 0.0) return 0.0;
        float stepIndex = floor(((x - center) / width) * 0.5 + 0.5);
        return amplitude * stepIndex;
    }

    if (functionId == 22) {
        // Use the validated authored width and rescale the same rational
        // expression in the tails to avoid overflowing its squared denominator.
        float normalized = (x - center) / width;
        if (abs(normalized) > 1.0) {
            float inverse = (1.0 / normalized) / (2.0 * PI);
            // Keep the amplitude inside the square. GPU arithmetic may flush
            // inverse² to zero even when amplitude * inverse² is representable.
            float scaled = sqrt(abs(amplitude)) * inverse;
            return sign(amplitude) * (scaled * scaled) / (1.0 + inverse * inverse);
        }
        float quantity = 2.0 * PI * normalized;
        return amplitude / (1.0 + quantity * quantity);
    }
    if (functionId == 23) {
        float slitWidth = aux.x; // Positive finite full width validated before packing.
        float halfSlitWidth = slitWidth * 0.5;
        float leftDist = abs(x - (center - width));
        float rightDist = abs(x - (center + width));
        bool inLeft = leftDist <= halfSlitWidth;
        bool inRight = rightDist <= halfSlitWidth;
        return (inLeft || inRight) ? amplitude : 0.0;
    }
    // DANGEROUS ALTERNATIVE CODEPATH: diagnostic continuous-coordinate impulse
    // evaluation only. The app uses discrete samples + polar texture mapping;
    // do not substitute these infinitesimal supports for its sampled grid.
    // Impulse parameters have already been rounded by the uniform builder.
    if (functionId == 24) {
        return (abs(x - center) <= 1e-6) ? amplitude : 0.0;
    }
    if (functionId == 25 || functionId == 26) {
        float rightPos = center + width;
        float leftPos = center - width;
        float left = abs(x - leftPos) <= 1e-6 ? 1.0 : 0.0;
        float right = abs(x - rightPos) <= 1e-6 ? 1.0 : 0.0;
        return amplitude * (left + (functionId == 26 ? -right : right));
    }
    if (functionId == 27) {
        if (width == 0.0) return 0.0;
        float nearest = round(x);
        if (abs(x - nearest) > 1e-7) return 0.0;
        // Integer divisibility avoids reciprocal-rounding errors in n/spacing.
        return ((int(nearest) - int(center)) % int(width) == 0) ? amplitude : 0.0;
    }
    if (functionId == 30) {
        return amplitude;
    }
    if (functionId == 31) {
        int order = int(extra);
        float u = (aux.x > 0.5 ? abs(x - center) : x - center) / width;
        if (extra == 0.5) {
            if (u < 0.0) return uintBitsToFloat(0x7fc00000u);
            // J½(πu) = √(2u) sinc(u). Sinc is even, so use the original
            // coordinate to retain center shifts smaller than a sample ULP.
            float sinc = centeredNormalizedSinc(x, center, width, 1.0);
            return amplitude * (1.41421356237 * sqrt(u) * sinc);
        }
        float arg = PI * u;
        if (extra > float(order)) return amplitude * besselHalf(order, arg);
        return amplitude * besselJn(order, arg);
    }
    if (functionId == 32) {
        float arg = (extra > 0.5 ? 1.0 : PI) * (abs(x - center) / width);
        if (abs(arg) < 1e-10) return amplitude;
        return amplitude * 2.0 * besselJ1(arg) / arg;
    }
    if (functionId >= 33 && functionId <= 35) {
        float u;
        // At the origin, tiny centers and widths can both flush to zero.
        // Scale both by 2^64, reading subnormals as counts of 2^-149.
        if (x == 0.0 && abs(width) < 1.0 && abs(center) < exp2(-126.0)) {
            uvec2 bits = floatBitsToUint(vec2(center, width)) & 0x7fffffffu;
            float scaledWidth = bits.y < 0x00800000u ? float(bits.y) * exp2(-85.0) : abs(width) * exp2(64.0);
            u = float(bits.x) * exp2(-85.0) / scaledWidth;
        } else {
            u = x == center ? 0.0 : abs((x - center) / width);
        }
        if (u > 1.0) return 0.0;
        float c2 = raisedCosineV1(u);
        // Hamming, generalized Hann and Blackman written in terms of cos².
        if (functionId == 33) return amplitude * (0.08 + 0.92 * c2);
        if (c2 == 0.0) return 0.0;
        if (functionId == 34) return amplitude * (extra == 2.0 ? c2 : pow(c2, 0.5 * extra));
        return amplitude * c2 * (0.36 + 0.64 * c2);
    }
    if (functionId == 36) {
        float absWidth = abs(width);
        float u = abs((x - center) / absWidth);
        if (u > 1.0) {
            return 0.0;
        }
        if (u <= 0.5) {
            return amplitude * (1.0 - 6.0 * u * u + 6.0 * u * u * u);
        }
        float oneMinusU = 1.0 - u;
        return amplitude * 2.0 * oneMinusU * oneMinusU * oneMinusU;
    }
    if (functionId == 37) {
        float absWidth = abs(width);
        float u = (x - center) / absWidth;
        if (abs(u) <= 1.0) {
            return amplitude * (1.0 - u * u);
        }
        return 0.0;
    }
    if (functionId == 38) {
        float sigma = abs(width);
        float t = x - center;
        float gaussian = scaledExponentialV1(amplitude, -0.5 * (t / sigma) * (t / sigma), 1.0);
        if (gaussian == 0.0) return 0.0;
        return gaussian * polarPhasor(extra * t).x;
    }
    if (functionId == 39) {
        float sigma = abs(width);
        float t = x - center;
        float gaussian = scaledExponentialV1(amplitude, -0.5 * (t / sigma) * (t / sigma), 1.0);
        if (gaussian == 0.0) return 0.0;
        float phase = aux.x;
        return gaussian * polarPhasor(extra * t + phase).x;
    }
    if (functionId == 40) {
        float sigma = abs(width);
        float t = (x - center) / width;
        if (abs(t) > 32.0) return 0.0;
        float t2 = t * t;
        float norm = 2.0 / (sqrt(3.0) * pow(PI, 0.25));
        return scaledExponentialV1(amplitude, -t2 * 0.5, norm * (1.0 - t2));
    }
    if (functionId == 41) {
        if (amplitude == 0.0) return 0.0;
        float bandwidth = aux.x;
        float envelope = sqrt(bandwidth) * centeredNormalizedSinc(x, center, width, bandwidth);
        return amplitude * envelope * shannonCarrierV1(x, center, width, extra).x;
    }
    if (functionId == 42) {
        float t = (x - center) / width;
        if (abs(t) > 16.0) return 0.0;
        int order = int(extra); // Validated integer 1–8 before uniform upload.
        float signTerm = (mod(float(order), 2.0) < 1e-8) ? 1.0 : -1.0;
        float norm = gaussianDerivativeNormV1(order);
        float hermite = hermitePhysV1(order, t);
        return scaledExponentialV1(amplitude, -(t * t), norm * signTerm * hermite);
    }
    if (functionId == 43) {
        // The host rounds the three authored edges upward to coordinate precision.
        if (x < center) return 0.0;
        if (x < extra) return amplitude;
        if (x < aux.x) return -amplitude;
        return 0.0;
    }

    return 0.0;
}

vec2 evalComplexValueV1(int functionId, float x, vec4 params, vec2 aux, int forceImag) {
    float amplitude = params.x;
    float center = params.y;
    float width = params.z;
    float extra = params.w;

    // Scalar-only terms use their authored placement. The uniform owner leaves
    // complex terms unforced so both components survive stale scalar flags.
    if (forceImag != 0) {
        float scalar = evalFunctionV1(functionId, x, params, aux);
        return forceImag == 1 ? vec2(0.0, scalar) : vec2(scalar, 0.0);
    }

    // Native complex families

    if (functionId == 30) {
        // Packed as params=(amplitudeReal, amplitudeImag, widthUnused, extraUnused)
        return vec2(amplitude, center);
    }

    if (functionId == 38) {
        float sigma = abs(width);
        float t = x - center;
        float gaussian = scaledExponentialV1(amplitude, -0.5 * (t / sigma) * (t / sigma), 1.0);
        if (gaussian == 0.0) return vec2(0.0);
        float phi = extra * t;
        return gaussian * polarPhasor(phi);
    }

    if (functionId == 41) {
        if (amplitude == 0.0) return vec2(0.0);
        float bandwidth = aux.x;
        float envelope = amplitude * sqrt(bandwidth) * centeredNormalizedSinc(x, center, width, bandwidth);
        return envelope * shannonCarrierV1(x, center, width, extra);
    }

    // Pure real families: imag = 0
    float scalar = evalFunctionV1(functionId, x, params, aux);
    return vec2(scalar, 0.0);
}

float angularSide(vec2 pos, float degrees) {
    // Compare angles directly across the ±180° seam and at the origin.
    // Close to a boundary avoid atan altogether. The integer cross
    // product orders the pixel and the neighboring ray exactly. The host
    // computed the ray's own side using the unrounded center.
    if (pos == vec2(0.0)) return u_angularStepsLow.w;
    float delta = degrees - u_paramsB.y;
    if (abs(delta) >= 1.0) return sign(delta);
    ivec2 ray = ivec2(u_angularStepsLow.xy);
    int crossProduct = ray.x * int(pos.y) - ray.y * int(pos.x);
    return crossProduct == 0 ? u_angularStepsLow.z : float(sign(crossProduct));
}

vec2 edgeValue(int id, float side, vec4 params, vec2 aux, int channel) {
    side *= params.z; // The host packs the direction as ±1.
    float level = id == 7 ? 0.5 * (side + 1.0) : side;
    if (u_phaseFactors) return level * vec2(params.x, aux.x);
    return channel == 1 ? vec2(0.0, level * params.x) : vec2(level * params.x, 0.0);
}

vec2 evalPolarComponent(int id, vec2 coordinate, vec4 params, vec2 aux, int channel, highp sampler2D wavelet, int chirpQuadrant, vec2 pos, bool angular) {
    if (id == 15 || id == 18) {
        float value = periodicLevel(id, pos, angular, coordinate, params, angular ? u_jumpB : u_jumpA, aux, wavelet);
        return channel == 1 ? vec2(0.0, value) : vec2(value, 0.0);
    }
    float x = coordinate.x;
    if (u_phaseFactors && (id == 8 || id == 30)) return vec2(params.x, aux.x);
    if (id == 9) {
        vec2 delta = phaseAdd(coordinate, -params.yw);
        // Line. Keep the error in the slope through the multiplication.
        vec2 line = aux.x == 0.0 ? vec2(params.x * ((x - params.y) / params.z), 0.0)
                                 : phaseProduct(delta, aux);
        if (u_phaseFactors) return line;
        float scalar = line.x + line.y;
        return channel == 1 ? vec2(0.0, scalar) : vec2(scalar, 0.0);
    }
    if (id == 19 || id == 20 || id == 29) {
        vec2 wave = polynomialChirpV1(x - params.y, params.z, aux.x, params.w, chirpQuadrant);
        return placeChirpWave(id, channel, params.x * wave);
    }
    if (id == 1 || id == 2 || id == 28) {
        vec2 wave = sinusoidV1(coordinate, params, aux);
        if (id == 28 && channel == 0) return wave;
        float scalar = id == 1 ? wave.y : wave.x;
        return channel == 1 ? vec2(0.0, scalar) : vec2(scalar, 0.0);
    }
    if (id != 44 && id != 45) return evalComplexValueV1(id, x, params, aux, channel);
    if (id == 44 && params.w == 1.0) {
        float t = (x - params.y) / params.z;
        float value = t >= -0.5 && t < 0.0 ? params.x : t >= 0.0 && t < 0.5 ? -params.x : 0.0;
        return channel == 1 ? vec2(0.0, value) : vec2(value, 0.0);
    }
    float support = 2.0 * params.w - 1.0; // Validated integer order.
    float position = (x - params.y) / params.z + support * 0.5;
    if (position < 0.0 || position > support) return vec2(0.0);
    // Explicit interpolation retains full Float32 weights instead of the
    // implementation-dependent fractional precision of hardware LINEAR filtering.
    float samplePosition = position * 256.0;
    int rowWidth = textureSize(wavelet, 0).x;
    int last = int(support * 256.0);
    int lo = min(int(floor(samplePosition)), last), hi = min(lo + 1, last);
    float value = params.x * mix(texelFetch(wavelet, ivec2(lo % rowWidth, lo / rowWidth), 0).r,
        texelFetch(wavelet, ivec2(hi % rowWidth, hi / rowWidth), 0).r, fract(samplePosition));
    return channel == 1 ? vec2(0.0, value) : vec2(value, 0.0);
}

${RADIAL_STAIRSTEP_GLSL}

void main() {
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    float offsetX = (u_zeroCentered == 1) ? floor((u_storageSize.x - u_dimX) * 0.5) : 0.0;
    float offsetY = (u_zeroCentered == 1) ? u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5) : u_storageSize.y - u_dimY;

    float dataX = px - offsetX;
    float dataY = py - offsetY;

    if (dataX < 0.0 || dataY < 0.0 || dataX > u_dimX || dataY > u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    dataX = clamp(dataX, 0.0, u_dimX - 1e-6);
    dataY = clamp(dataY, 0.0, u_dimY - 1e-6);

    int col = int(floor(dataX));
    int row = int(floor(dataY));

    vec2 pos;
    if (u_zeroCentered == 1) {
        int centerX = int(u_dimX) / 2;
        int centerY = int(u_dimY) / 2;
        float signalY = (u_yAxisImageMode == 1)
            ? float(row - centerY)
            : float(centerY - row);
        pos = vec2(float(col - centerX), signalY);
    } else {
        float signalY = (u_yAxisImageMode == 1)
            ? float(row)
            : float(int(u_dimY) - 1 - row);
        pos = vec2(float(col), signalY);
    }

    vec2 radius = polarRadius(pos);
    // A Line may cross zero arbitrarily close to the sampled direction.
    bool fineOffset = u_funcIdB == 9 || u_funcIdB == 1 || u_funcIdB == 2 || u_funcIdB == 28 ||
        ((u_funcIdB == 15 || u_funcIdB == 18) && abs(u_paramsB.z) < 0.1);
    vec3 direction = polarDirection(pos, fineOffset);
    vec2 thetaDeg = fineOffset
        ? phaseAdd(vec2(direction.x * 0.125, 0.0), phaseProduct(direction.yz, vec2(360.0, 0.0)))
        : phaseSum(direction.x * 0.125, direction.y * 360.0);

    vec2 valA;
    if (u_funcIdA == 7 || u_funcIdA == 10) {
        uint boundary = (uint(u_paramsA.y) << 16u) | uint(u_paramsA.w);
        uint n = squaredRadius(pos);
        float side = n == boundary ? u_auxA.y : (n < boundary ? -1.0 : 1.0);
        valA = edgeValue(u_funcIdA, side, u_paramsA, u_auxA, u_forceImagA);
    } else if (u_funcIdA == 17 && u_auxA.y != RADIAL_STEP_DIRECT) {
        float value = u_paramsA.x * radialStairstepLevel(pos, radius.x, dot(pos, pos));
        valA = u_forceImagA == 1 ? vec2(0.0, value) : vec2(value, 0.0);
    } else valA = u_radialChirpPeriod != 0 ? radialChirpV1(pos)
        : evalPolarComponent(u_funcIdA, radius, u_paramsA, u_auxA, u_forceImagA, u_waveletA, int(u_chirpQuadrants.x), pos, false);
    ivec2 angleIndex = ivec2(pos);
    if (u_zeroCentered == 1) angleIndex += ivec2(int(u_dimX) / 2, int(u_dimY) / 2);
    vec2 valB;
    if (u_funcIdB == 7 || u_funcIdB == 10) {
        valB = edgeValue(u_funcIdB, angularSide(pos, thetaDeg.x), u_paramsB, u_auxB, u_forceImagB);
    } else if (u_funcIdB == 17 && (pos.x == 0.0 || pos.y == 0.0 || abs(pos.x) == abs(pos.y))) {
        int ray = int(thetaDeg.x) / 45 + 3; // -135, -90, -45, 0, 45, 90, 135, 180
        float value = ray < 4 ? u_angularStepsLow[ray] : u_angularStepsHigh[ray - 4];
        valB = u_forceImagB == 1 ? vec2(0.0, value) : vec2(value, 0.0);
    } else valB = u_angularChirpTable == 1
        ? placeChirpWave(u_funcIdB, u_forceImagB, preparedChirpV1(texelFetch(u_waveletB, angleIndex, 0).rg, u_paramsB))
        : evalPolarComponent(u_funcIdB, thetaDeg, u_paramsB, u_auxB, u_forceImagB, u_waveletB, int(u_chirpQuadrants.y), pos, true);
    if (u_phaseFactors) {
        outColor = vec4(phaseProduct(valA, valB), 0.0, 1.0);
        return;
    }
    outColor = vec4(complexProduct(valA, valB), 0.0, 1.0);
}`;

// ============================================================================
// SINGLE-DIMENSION SHADERS (for preview panel showing X/Y or R/θ only)
// These are copies of the full 2D shaders with the multiplication removed.
// They show what one dimension looks like without being multiplied by the other.
// ============================================================================

/**
 * Cartesian Dim A: Shows only the X component (horizontal variation)
 * Output = valA (varies with X), no multiplication by Y
 */
export const FS_CARTESIAN_DIM_A = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA; // X component
uniform float u_dimX;     // Actual data width
uniform float u_dimY;     // Actual data height
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
in vec2 v_uv;
out vec4 outColor;

${CARTESIAN_FACTOR_GLSL}

void main() {
    // Convert storage fragments to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    float valA = cartesianFactor(u_texA, dataX, u_dimX, 0);

    // No multiplication by Y - just output the X component value
    outColor = vec4(valA, valA, valA, 1.0);
}`;

/**
 * Cartesian Dim B: Shows only the Y component (vertical variation)
 * Output = valB (varies with Y), no multiplication by X
 */
export const FS_CARTESIAN_DIM_B = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_texA; // Y component (passed as texA for single-dim rendering)
uniform float u_dimX;     // Actual data width
uniform float u_dimY;     // Actual data height
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
in vec2 v_uv;
out vec4 outColor;

${CARTESIAN_FACTOR_GLSL}

void main() {
    // Convert storage fragments to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    float valB = cartesianFactor(u_texA, dataY, u_dimY, 0);

    // No multiplication by X - just output the Y component value
    outColor = vec4(valB, valB, valB, 1.0);
}`;

/**
 * Polar Dim A: Shows only the R component (radial rings)
 * Output = valR (varies with radius), no multiplication by θ
 */
export const FS_POLAR_DIM_A = `#version 300 es
precision highp float;
uniform sampler2D u_texA; // R component
uniform float u_dimX;     // Actual data width (image width)
uniform float u_dimY;     // Actual data height (image height)
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
uniform int u_yAxisImageMode; // 0 = math Y up, 1 = image Y down
in vec2 v_uv;
out vec4 outColor;

${POLAR_LATTICE_GLSL}
${POLAR_SAMPLE_GLSL}

void main() {
    // Convert storage fragments to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Use INTEGER pixel coordinates to match CPU calculation
    int col = int(floor(dataX));
    int row = int(floor(dataY));

    // Calculate polar r coordinate
    vec2 pos;

    if (u_zeroCentered == 1) {
        int centerX = int(u_dimX) / 2;
        int centerY = int(u_dimY) / 2;
        float signalY = (u_yAxisImageMode == 1)
            ? float(row - centerY)
            : float(centerY - row);
        pos = vec2(float(col - centerX), signalY);
    } else {
        float signalY = (u_yAxisImageMode == 1)
            ? float(row)
            : float(int(u_dimY) - 1 - row);
        pos = vec2(float(col), signalY);
    }

    float valR = samplePolarFactor(u_texA, polarRadiusIndex(polarRadius(pos)));

    // No multiplication by θ - just output the R component value
    outColor = vec4(valR, valR, valR, 1.0);
}`;

/**
 * Polar Dim B: Shows only the θ component (angular sectors)
 * Output = valTh (varies with angle), no multiplication by R
 */
export const FS_POLAR_DIM_B = `#version 300 es
precision highp float;
uniform sampler2D u_texA; // Theta component (passed as texA for single-dim rendering)
uniform float u_dimX;     // Actual data width (image width)
uniform float u_dimY;     // Actual data height (image height)
uniform vec2 u_storageSize;
uniform float u_maxDim;   // Canvas size = max(dimX, dimY)
uniform int u_zeroCentered; // 1 = centered, 0 = corner-indexed
uniform int u_yAxisImageMode; // 0 = math Y up, 1 = image Y down
in vec2 v_uv;
out vec4 outColor;

#define PI 3.14159265359

${POLAR_THETA_INDEX_GLSL}
${POLAR_SAMPLE_GLSL}

void main() {
    // Convert storage fragments to logical screen-row coordinates.
    float px = gl_FragCoord.x;
    float py = u_storageSize.y - gl_FragCoord.y;

    // Calculate offsets based on indexing mode
    float offsetX, offsetY;
    if (u_zeroCentered == 1) {
        offsetX = floor((u_storageSize.x - u_dimX) * 0.5);
        offsetY = u_storageSize.y - u_dimY - floor((u_storageSize.y - u_dimY) * 0.5);
    } else {
        offsetX = 0.0;
        offsetY = u_storageSize.y - u_dimY;
    }

    // Adjust pixel coordinates to account for positioning
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if this pixel is outside the data range
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Use INTEGER pixel coordinates to match CPU calculation
    int col = int(floor(dataX));
    int row = int(floor(dataY));

    // Calculate polar coordinates
    vec2 pos;

    if (u_zeroCentered == 1) {
        int centerX = int(u_dimX) / 2;
        int centerY = int(u_dimY) / 2;
        float signalY = (u_yAxisImageMode == 1)
            ? float(row - centerY)
            : float(centerY - row);
        pos = vec2(float(col - centerX), signalY);
    } else {
        float signalY = (u_yAxisImageMode == 1)
            ? float(row)
            : float(int(u_dimY) - 1 - row);
        pos = vec2(float(col), signalY);
    }

    vec3 theta = polarThetaIndex(pos, textureSize(u_texA, 0).x);
    float valTh = samplePolarFactor(u_texA, theta);

    // No multiplication by R - just output the θ component value
    outColor = vec4(valTh, valTh, valTh, 1.0);
}`;
