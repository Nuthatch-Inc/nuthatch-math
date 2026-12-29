import { DISK_RELATION_GLSL } from '../signals/generators2d/circularApertureProfile.js';
import { CIRCULAR_TRIANGLE_GLSL } from '../signals/generators2d/circularTriangleProfile.js';
import { SPIRAL_GLSL } from '../signals/generators2d/spiral.js';
import { RADIAL_DELTA_GLSL } from '../signals/generators2d/radialDelta.js';
import { ANGULAR_FUNCTION_GLSL } from '../signals/generators2d/angularFunction.js';
import { RADIAL_EXPONENTIAL_GLSL } from '../signals/generators2d/radialExponential.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';

import { SOMB_GLSL, J0_BESSEL_GLSL } from '../signals/generators2d/radialBesselGLSL.js';
/**
 * Polar Function Shaders (Circularly Symmetric)
 *
 * GLSL fragment shaders for polar/Bessel/angular 2D functions.
 * These sample from pre-computed coordinate index textures.
 */

// ─── Standard shader boilerplate macro ─────────────────────────────────────────
// All shaders below share the same coordinate-extraction preamble.
// We write it inline (GLSL doesn't support #include) but keep consistent.

/**
 * SOMB(r/d) = 2 J₁(πr/d) / (πr/d) and J₀(2πρ₀r).
 * The two fields differ in their radial kernels only.
 */
function radialBesselShader(field) {
    return `#version 300 es
precision highp float;
uniform float u_amplitude;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${field}

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value = u_amplitude * radialBesselValue(vec2(signalX, signalY));
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
}

export const FS_SOMB = radialBesselShader(SOMB_GLSL);
export const FS_J0_BESSEL = radialBesselShader(J0_BESSEL_GLSL);

/**
 * CTRI - Circular Triangle Function
 * CTRI(r/d) = (2/π)[arccos(r/d) - (r/d)√(1-(r/d)²)] for r/d < 1, 0 otherwise
 */
export const FS_CTRI = `#version 300 es
precision highp float;
${CIRCULAR_TRIANGLE_GLSL}

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_scale;        // diameter scale d
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float value = u_amplitude * circularTriangleProfile(vec2(dx, dy), u_scale);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Ring Delta - Impulse on a circle
 * Rendered as a thin ring with configurable thickness.
 * Supports smooth (anti-aliased) edges via smoothstep.
 */
export const FS_RING_DELTA = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_radius;      // Ring radius r₀
uniform float u_thickness;   // Ring thickness in pixels
uniform bool u_smoothEdge;   // Anti-aliased edges via smoothstep
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float value;
    if (u_smoothEdge) {
        float m = max(abs(dx), abs(dy));
        float ratio = m > 0.0 ? min(abs(dx), abs(dy)) / m : 0.0;
        float dist = abs(m * sqrt(1.0 + ratio * ratio) - u_radius);
        float halfThick = u_thickness * 0.5;
        // The transition width is exactly one. Avoid smoothstep with equal
        // rounded endpoints when halfThick is large (undefined in GLSL).
        float t = clamp(dist - (halfThick - 0.5), 0.0, 1.0);
        value = u_amplitude * (1.0 - t * t * (3.0 - 2.0 * t));
    } else {
        // Scale by a power of two before squaring. Compare with the centerline
        // directly so a narrow band cannot round outward onto the next sample.
        float bound = max(u_radius, u_thickness);
        float scale = bound > exp2(60.0) ? exp2(-96.0) : bound < exp2(-60.0) ? exp2(96.0) : 1.0;
        vec2 point = scale < 1.0
            ? vec2(signalX, signalY) * scale - vec2(u_centerX, u_centerY) * scale
            : vec2(dx, dy) * scale;
        float radius = u_radius * scale;
        float halfWidth = (u_thickness * scale) * 0.5;
        // For h = halfWidth, compare d² - r² to (r ± h)² - r².
        float difference = dot(point, point) - radius * radius;
        bool covered = difference <= halfWidth * (2.0 * radius + halfWidth) &&
            (halfWidth >= radius || difference >= halfWidth * (halfWidth - 2.0 * radius));
        value = covered ? u_amplitude : 0.0;
    }
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Sector - Pie-slice aperture
 * CYL(r/d) · RECT[θ/Δθ]
 */
export const FS_SECTOR = `#version 300 es
precision highp float;
${DISK_RELATION_GLSL}

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_radius;          // Half of diameter d
uniform vec2 u_centerDirection;  // (cos θ₀, sin θ₀), exact at cardinal angles
uniform float u_halfAngularWidth; // Δθ/2
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float m = max(abs(dx), abs(dy));
    if (compareDiskRadius(vec2(dx, dy), u_radius) > 0.0) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0); return;
    }
    // The wedge's vertex belongs to every orientation. Its angle is undefined.
    if (m == 0.0 || u_halfAngularWidth >= PI) {
        outColor = vec4(u_amplitude, u_amplitude, 0.0, 1.0); return;
    }
    // Rotate first instead of subtracting/wrapping angles near ±π. In
    // particular, 3π/2 - 2π can round past an inclusive half-disk edge.
    vec2 direction = vec2(dx, dy) / m;
    float localX = dot(direction, u_centerDirection);
    float localY = direction.y * u_centerDirection.x - direction.x * u_centerDirection.y;
    // Avoid transcendental ulps at exact axis/diagonal angular boundaries.
    float theta;
    if (localY == 0.0) theta = localX < 0.0 ? PI : 0.0;
    else if (localX == 0.0) theta = sign(localY) * (PI * 0.5);
    else if (abs(localX) == abs(localY)) theta = sign(localY) * (localX > 0.0 ? PI * 0.25 : PI * 0.75);
    else theta = atan(localY, localX);
    float value = abs(theta) <= u_halfAngularWidth ? u_amplitude : 0.0;
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Radial Delta - N-spoke pattern
 * Multiple thin radial lines from center.
 * Supports smooth (anti-aliased) edges via smoothstep.
 */
export const FS_RADIAL_DELTA = `#version 300 es
precision highp float;

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform int u_numSpokes;
uniform float u_rotation;
uniform float u_radius;
uniform float u_thickness;   // Angular thickness in radians
uniform bool u_smoothEdge;   // Anti-aliased edges via smoothstep
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${RADIAL_DELTA_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=radialDelta(vec2(signalX,signalY),vec2(u_centerX,u_centerY),u_radius,
        float(u_numSpokes),u_rotation,u_thickness,u_smoothEdge,u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Spiral - Logarithmic spiral pattern
 * N arms of: r = r₀ · exp((θ - θ₀) / α)
 * Supports smooth (anti-aliased) edges via smoothstep.
 */
export const FS_SPIRAL = `#version 300 es
precision highp float;

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform int u_numArms;
uniform float u_windingRate;      // α
uniform float u_rotation;
uniform float u_referenceRadius;  // r₀
uniform float u_thickness;       // in pixels
uniform bool u_smoothEdge;       // Anti-aliased edges via smoothstep
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${SPIRAL_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=spiral(vec2(signalX,signalY),vec2(u_centerX,u_centerY),float(u_numArms),
      u_windingRate,u_rotation,u_referenceRadius,u_thickness,u_smoothEdge,u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Angular Function - cos(nθ + φ) bounded by circle
 */
export const FS_ANGULAR_FUNCTION = `#version 300 es
precision highp float;

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_radius;
uniform int u_angularMode;    // n
uniform float u_phase;        // φ
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${ANGULAR_FUNCTION_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value = angularFunction(vec2(signalX, signalY), vec2(u_centerX, u_centerY),
        u_radius, float(u_angularMode), u_phase, u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Exponential Decay - exp(-r/τ)
 */
export const FS_EXPONENTIAL_DECAY = `#version 300 es
precision highp float;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_decayLength;  // τ
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

${RADIAL_EXPONENTIAL_GLSL}
void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value = radialExponential(vec2(signalX, signalY), vec2(u_centerX, u_centerY), u_decayLength, u_amplitude);
    outColor = vec4(value, value, 0.0, 1.0);
}
`;


/**
 * Zernike Polynomial - Z_n^m(r, θ)
 *
 * Supports n=0..8, |m|<=n, n-|m| even.
 * Uses explicit polynomial computation up to order 8.
 */
export const FS_ZERNIKE = `#version 300 es
precision highp float;

const float PI = 3.14159265358979323846;

uniform float u_amplitude;
uniform float u_centerX;
uniform float u_centerY;
uniform float u_radius;
uniform int u_radialOrder;     // n
uniform int u_azimuthalOrder;  // m (can be negative)
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;
uniform sampler2D u_texXIndices;
uniform sampler2D u_texYIndices;

in vec2 v_uv;
out vec4 outColor;

// Compute radial polynomial R_n^|m|(rho) for low orders
// Uses explicit polynomial forms for n=0..8
float radialPolynomial(int n, int absM, float rho) {
    // The two order controls are independent. Invalid combinations represent
    // zero, matching Zernike2D.generate; n=0/1 must not bypass this contract.
    if (absM > n || (n - absM) % 2 != 0) return 0.0;
    float r2 = rho * rho;
    float r3 = r2 * rho;
    float r4 = r2 * r2;
    float r5 = r4 * rho;
    float r6 = r4 * r2;
    float r7 = r6 * rho;
    float r8 = r4 * r4;

    // n=0, m=0: R=1
    if (n == 0) return 1.0;
    // n=1, |m|=1: R=r
    if (n == 1) return rho;
    // n=2
    if (n == 2 && absM == 0) return 2.0 * r2 - 1.0;
    if (n == 2 && absM == 2) return r2;
    // n=3
    if (n == 3 && absM == 1) return 3.0 * r3 - 2.0 * rho;
    if (n == 3 && absM == 3) return r3;
    // n=4
    if (n == 4 && absM == 0) return 6.0 * r4 - 6.0 * r2 + 1.0;
    if (n == 4 && absM == 2) return 4.0 * r4 - 3.0 * r2;
    if (n == 4 && absM == 4) return r4;
    // n=5
    if (n == 5 && absM == 1) return 10.0 * r5 - 12.0 * r3 + 3.0 * rho;
    if (n == 5 && absM == 3) return 5.0 * r5 - 4.0 * r3;
    if (n == 5 && absM == 5) return r5;
    // n=6
    if (n == 6 && absM == 0) return 20.0 * r6 - 30.0 * r4 + 12.0 * r2 - 1.0;
    if (n == 6 && absM == 2) return 15.0 * r6 - 20.0 * r4 + 6.0 * r2;
    if (n == 6 && absM == 4) return 6.0 * r6 - 5.0 * r4;
    if (n == 6 && absM == 6) return r6;
    // n=7
    if (n == 7 && absM == 1) return 35.0 * r7 - 60.0 * r5 + 30.0 * r3 - 4.0 * rho;
    if (n == 7 && absM == 3) return 21.0 * r7 - 30.0 * r5 + 10.0 * r3;
    if (n == 7 && absM == 5) return 7.0 * r7 - 6.0 * r5;
    if (n == 7 && absM == 7) return r7;
    // n=8
    if (n == 8 && absM == 0) return 70.0 * r8 - 140.0 * r6 + 90.0 * r4 - 20.0 * r2 + 1.0;
    if (n == 8 && absM == 2) return 56.0 * r8 - 105.0 * r6 + 60.0 * r4 - 10.0 * r2;
    if (n == 8 && absM == 4) return 28.0 * r8 - 42.0 * r6 + 15.0 * r4;
    if (n == 8 && absM == 6) return 8.0 * r8 - 7.0 * r6;
    if (n == 8 && absM == 8) return r8;
    return 0.0;
}

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0); return;
    }
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float radiusSquared = dx * dx + dy * dy;
    float rNorm = sqrt(radiusSquared) / u_radius;

    if (radiusSquared > u_radius * u_radius) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0); return;
    }

    int absM = abs(u_azimuthalOrder);
    float radial = radialPolynomial(u_radialOrder, absM, rNorm);

    float angular;
    if (absM == 0) {
        angular = 1.0;
    } else {
        float theta = ((dx == 0.0 && dy == 0.0) ? 0.0 : atan(dy, dx));
        if (u_azimuthalOrder >= 0) {
            angular = cos(float(absM) * theta);
        } else {
            angular = sin(float(absM) * theta);
        }
    }

    float value = u_amplitude * radial * angular;
    outColor = vec4(value, value, 0.0, 1.0);
}
`;
