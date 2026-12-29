import { MULTI_ARM_GLSL } from '../signals/generators2d/multiArm.js';
import { E_APERTURE_GLSL } from '../signals/generators2d/eAperture.js';
import { CIRCULAR_APERTURE_PROFILE_GLSL } from '../signals/generators2d/circularApertureProfile.js';
import { INTEGER_PHASE_GLSL } from '../gpuRuntime/integerPhaseGLSL.js';
import { ANALYTIC_DATA_OFFSETS_GLSL } from './analyticCoordinates.js';
import { PROJECTED_EDGES_GLSL } from './projectedEdges.js';

/**
 * Aperture Function Shaders (Non-Separable 2D)
 *
 * These shaders compute analytic 2D aperture functions directly on the GPU.
 * They sample from pre-computed index textures that contain X,Y coordinates
 * respecting yAxisMode, zeroCentered, and dimension settings.
 *
 * Supported functions:
 * - Cylinder (CYL): Filled circular aperture
 * - Cassegrain (CASS): Annular aperture with central obscuration
 * - Rectangle (RECT): Filled rectangular aperture
 * - Gaussian2D: 2D Gaussian function
 */

/**
 * Cylinder (filled circular aperture)
 * CYL(r/d₀) = 1 inside, 1/2 on the boundary, 0 outside
 *
 * Uniforms:
 * - u_amplitude: Output amplitude when inside cylinder
 * - u_centerX, u_centerY: Center position in signal space
 * - u_radius: Radius in signal space units (not diameter!)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_CYLINDER = `#version 300 es
precision highp float;

uniform float u_amplitude;    // Output amplitude when inside cylinder
uniform float u_centerX;      // Center X in signal space
uniform float u_centerY;      // Center Y in signal space
uniform float u_radius;       // Radius in signal space units
uniform float u_dimX;         // Actual data width
uniform float u_dimY;         // Actual data height
uniform float u_maxDim;       // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

${CIRCULAR_APERTURE_PROFILE_GLSL}
void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    // dataX/dataY are already at pixel centers from fragment interpolation
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    // These values respect yAxisMode and zeroCentered settings
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Compute distance from center in signal space
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float coverage = circularApertureProfile(vec2(dx, dy), u_radius);
    float value = coverage == 0.0 ? 0.0 : u_amplitude * coverage;

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Cassegrain (annular aperture with central obscuration)
 * CASS(r; d_o, d_i) = CYL(r/d_o) - CYL(r/d_i)
 *
 * Difference of half-boundary disks; a zero inner radius means no obstruction.
 * Models telescope pupils with central obscuration (Cassegrain, Schmidt-Cassegrain, etc.)
 *
 * Uniforms:
 * - u_amplitude: Output amplitude when inside ring
 * - u_centerX, u_centerY: Center position in signal space
 * - u_outerRadius: Outer radius in signal space units
 * - u_innerRadius: Inner radius (central obscuration)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_CASSEGRAIN = `#version 300 es
precision highp float;

uniform float u_amplitude;      // Output amplitude when inside ring
uniform float u_centerX;        // Center X in signal space
uniform float u_centerY;        // Center Y in signal space
uniform float u_outerRadius;    // Outer radius in signal space units
uniform float u_innerRadius;    // Inner radius (central obscuration)
uniform float u_dimX;           // Actual data width
uniform float u_dimY;           // Actual data height
uniform float u_maxDim;         // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

${CIRCULAR_APERTURE_PROFILE_GLSL}
void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    // dataX/dataY are already at pixel centers from fragment interpolation
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    // These values respect yAxisMode and zeroCentered settings
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Compute distance from center in signal space
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;
    float coverage = annularApertureProfile(vec2(dx, dy), u_outerRadius, u_innerRadius);
    float value = coverage == 0.0 ? 0.0 : u_amplitude * coverage;

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Filled rectangle with a product of midpoint weights. Equalities
 * contribute 1/2 per axis, including 1/4 at a corner.
 */
export const FS_RECTANGLE = PROJECTED_EDGES_GLSL + `
float midpoint(Position p, ivec4 lo, ivec4 hi, vec2 residual) {
    float margin = min(signedDistance(p.whole - lo, p.tail - residual.x),
                       signedDistance(hi - p.whole, residual.y - p.tail));
    return margin > 0.0 ? 1.0 : (margin == 0.0 ? 0.5 : 0.0);
}

float fieldValue(Position u, Position v) {
    float fx = midpoint(u, u_left, u_right, u_edgeTail.xy);
    float fy = midpoint(v, u_bottom, u_top, u_edgeTail.zw);
    return fx == 0.0 || fy == 0.0 ? 0.0 : u_amplitude * fx * fy;
}
`;

/**
 * 2D Gaussian with optional rotation
 * g(x,y) = A * exp(-0.5 * (x'²/σx² + y'²/σy²))
 * where x', y' are rotated coordinates
 *
 * Sigma is statistical standard deviation; x', y' already include centering.
 *
 * The rotation parameter rotates the Gaussian about its center.
 * Rotation is in radians, counterclockwise positive.
 *
 * Uniforms:
 * - u_amplitude: Peak amplitude
 * - u_centerX, u_centerY: Center position in signal space
 * - u_sigmaX, u_sigmaY: Standard deviations (width) in signal space units
 * - u_rotationDirection: Cosine and sine of the counterclockwise rotation
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_GAUSSIAN_2D = `#version 300 es
precision highp float;

uniform float u_amplitude;    // Peak amplitude
uniform float u_centerX;      // Center X in signal space
uniform float u_centerY;      // Center Y in signal space
uniform float u_sigmaX;       // Sigma (width) in signal space units
uniform float u_sigmaY;       // Sigma (width) in signal space units
uniform vec2 u_rotationDirection;
uniform float u_dimX;         // Actual data width
uniform float u_dimY;         // Actual data height
uniform float u_maxDim;       // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    // dataX/dataY are already at pixel centers from fragment interpolation
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Translate to center
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;

    // Rotate by -rotation (to undo the rotation and compute in axis-aligned frame)
    float rx = dx * u_rotationDirection.x + dy * u_rotationDirection.y;
    float ry = -dx * u_rotationDirection.y + dy * u_rotationDirection.x;

    // Compute normalized distances in local coordinate system
    float ndx = rx / u_sigmaX;
    float ndy = ry / u_sigmaY;

    // Sigma denotes standard deviation, matching Gaussian2D and its controls.
    // The separate 1D Gaussian/Gabor kernels use the pi-normalized convention.
    float value = u_amplitude * exp(-0.5 * (ndx * ndx + ndy * ndy));

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Constant2D - Uniform constant value
 *
 * Outputs u_amplitude everywhere within data bounds.
 *
 * Uniforms:
 * - u_amplitude: Output value
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 */
export const FS_CONSTANT_2D = `#version 300 es
precision highp float;

uniform float u_amplitude;    // Output value everywhere
uniform float u_dimX;         // Actual data width
uniform float u_dimY;         // Actual data height
uniform float u_maxDim;       // Canvas size = max(dimX, dimY)

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Output constant value everywhere within bounds
    outColor = vec4(u_amplitude, u_amplitude, 0.0, 1.0);
}
`;

/**
 * ComplexConstant2D - Uniform complex constant value
 *
 * Outputs (amplitudeReal, amplitudeImag) everywhere within data bounds.
 * Real part in R channel, imaginary part in G channel.
 *
 * Uniforms:
 * - u_amplitudeReal: Real component
 * - u_amplitudeImag: Imaginary component
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 */
export const FS_COMPLEX_CONSTANT_2D = `#version 300 es
precision highp float;

uniform float u_amplitudeReal;
uniform float u_amplitudeImag;
uniform float u_dimX;
uniform float u_dimY;
uniform float u_maxDim;

in vec2 v_uv;
out vec4 outColor;

void main() {
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    outColor = vec4(u_amplitudeReal, u_amplitudeImag, 0.0, 1.0);
}
`;

/**
 * Delta2D - 2D impulse (delta function)
 *
 * Outputs u_amplitude at the integer sample (centerX, centerY), zero elsewhere.
 * Positions are validated before upload; sample-grid coordinates are integral.
 *
 * Uniforms:
 * - u_amplitude: Output amplitude at delta position
 * - u_centerX, u_centerY: Center position in signal space (integers)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_DELTA_2D = `#version 300 es
precision highp float;

uniform float u_amplitude;    // Output amplitude at delta position
uniform float u_centerX;      // Target X in signal space (integer)
uniform float u_centerY;      // Target Y in signal space (integer)
uniform float u_dimX;         // Actual data width
uniform float u_dimY;         // Actual data height
uniform float u_maxDim;       // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Compare integral floats directly: converting distant off-grid positions
    // to signed 32-bit integers would overflow. Grid integers are exact in f32.
    float value = (signalX == u_centerX && signalY == u_centerY) ? u_amplitude : 0.0;

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Multi-Arm Aperture - Arrays of filled circles arranged radially
 *
 * Creates numArms arms, each with numApertures filled circles spaced by 'spacing'
 * along the arm direction. Arms are evenly distributed around the center.
 *
 * Based on Java SignalShow MultiArmFunctionTerm2D:
 * - For each arm at angle θ = 2πk/numArms (k = 0..numArms-1)
 * - Place apertures at positions: center - spacing*n*(sin θ, cos θ) for n = 1..numApertures
 *
 * Uniforms:
 * - u_amplitude: Output amplitude when inside any aperture
 * - u_centerX, u_centerY: Center position in signal space
 * - u_radius: Radius of each filled circle
 * - u_spacing: Distance between aperture centers along each arm
 * - u_numArms: Number of arms (integer)
 * - u_numApertures: Number of apertures per arm (integer)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_MULTI_ARM = `#version 300 es
precision highp float;

${MULTI_ARM_GLSL}

uniform float u_amplitude;      // Output amplitude when inside any aperture
uniform float u_centerX;        // Center X in signal space
uniform float u_centerY;        // Center Y in signal space
uniform float u_radius;         // Radius of each filled circle
uniform float u_spacing;        // Distance between aperture centers along arm
uniform int u_numArms;          // Number of arms
uniform int u_numApertures;     // Number of apertures per arm
uniform float u_geometryScale;
uniform float u_dimX;           // Actual data width
uniform float u_dimY;           // Actual data height
uniform float u_maxDim;         // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=multiArm(vec2(signalX,signalY),vec2(u_centerX,u_centerY),
      u_radius,0.0,u_spacing,u_numArms,u_numApertures,u_geometryScale,u_amplitude);

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Cassegrain Multi-Arm Aperture - Arrays of annuli (ring apertures) arranged radially
 *
 * Like Multi-Arm, but each aperture is a Cassegrain (annulus) instead of a filled circle.
 * Creates numArms arms, each with numApertures ring apertures.
 *
 * Based on Java SignalShow CassegrainMultiArmFunctionTerm2D:
 * - For each arm at angle θ = 2πk/numArms (k = 0..numArms-1)
 * - Place annular apertures at positions: center - spacing*n*(sin θ, cos θ)
 *
 * Uniforms:
 * - u_amplitude: Output amplitude when inside any aperture ring
 * - u_centerX, u_centerY: Center position in signal space
 * - u_outerRadius: Outer radius of each annulus
 * - u_innerRadius: Inner radius (central obscuration)
 * - u_spacing: Distance between aperture centers along each arm
 * - u_numArms: Number of arms (integer)
 * - u_numApertures: Number of apertures per arm (integer)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_CASSEGRAIN_MULTI_ARM = `#version 300 es
precision highp float;

${MULTI_ARM_GLSL}

uniform float u_amplitude;        // Output amplitude when inside ring region
uniform float u_centerX;          // Center X in signal space
uniform float u_centerY;          // Center Y in signal space
uniform float u_outerRadius;      // Outer radius of each annulus
uniform float u_innerRadius;      // Inner radius (central obscuration)
uniform float u_spacing;          // Distance between aperture centers along arm
uniform int u_numArms;            // Number of arms
uniform int u_numApertures;       // Number of apertures per arm
uniform float u_geometryScale;
uniform float u_dimX;             // Actual data width
uniform float u_dimY;             // Actual data height
uniform float u_maxDim;           // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value=multiArm(vec2(signalX,signalY),vec2(u_centerX,u_centerY),
      u_outerRadius,u_innerRadius,u_spacing,u_numArms,u_numApertures,u_geometryScale,u_amplitude);

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * E-Aperture - Letter "E" shape aperture
 *
 * Composed of three rectangles:
 * 1. Main rectangle (outer bounding box)
 * 2. Cutout rectangle on the right side (removed)
 * 3. Crossbar rectangle in the middle (added back)
 *
 * Follows the Java SignalShow convention for proportions.
 *
 * Uniforms:
 * - u_amplitude: Output amplitude when inside E shape
 * - u_centerX, u_centerY: Center position in signal space
 * - u_width, u_height: Size of the E bounding box
 * - u_rotation: Rotation angle in radians (counter-clockwise)
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_E_APERTURE = `#version 300 es
precision highp float;

uniform float u_amplitude;    // Output amplitude when inside E shape
uniform float u_centerX;      // Center X in signal space
uniform float u_centerY;      // Center Y in signal space
uniform float u_width;        // Full width of E bounding box
uniform float u_height;       // Full height of E bounding box
uniform float u_rotationCos;
uniform float u_rotationSin;
uniform float u_dimX;         // Actual data width
uniform float u_dimY;         // Actual data height
uniform float u_maxDim;       // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

${E_APERTURE_GLSL}

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    float value = eAperture(vec2(signalX, signalY), vec2(u_centerX, u_centerY),
      vec2(u_rotationCos, u_rotationSin), vec2(u_width, u_height), u_amplitude);
    // Channel selection uses the accumulator color mask.
    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Gradient 2D - Linear gradient aperture
 * DANGEROUS ALTERNATIVE CODEPATH: live/saved GPU implementation paired with
 * Gradient2D.generate's retained Float64 model API. Keep the two ramp formulas
 * audited together; the model is not a runtime CPU fallback.
 *
 * Creates a linear gradient that transitions from minAmplitude to maxAmplitude
 * across the signal space. The rotation parameter controls the gradient direction.
 *
 * Uniforms:
 * - u_minAmplitude: Amplitude at start of gradient
 * - u_maxAmplitude: Amplitude at end of gradient
 * - u_centerX, u_centerY: Center of the gradient (where value is midpoint)
 * - u_width: Width of the gradient (distance from min to max)
 * - u_rotationDirection: Unit vector along increasing projected distance
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_GRADIENT_2D = `#version 300 es
precision highp float;

uniform float u_minAmplitude;  // Amplitude at start of gradient
uniform float u_maxAmplitude;  // Amplitude at end of gradient
uniform float u_centerX;       // Center X in signal space
uniform float u_centerY;       // Center Y in signal space
uniform float u_width;         // Width of gradient (distance from min to max)
uniform vec2 u_rotationDirection;
uniform float u_dimX;          // Actual data width
uniform float u_dimY;          // Actual data height
uniform float u_maxDim;        // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    // Translate to center
    float dx = signalX - u_centerX;
    float dy = signalY - u_centerY;

    // Project onto gradient direction (determined by rotation)
    // rotation=0 means gradient goes left-to-right (positive x direction)
    float projectedDist = dot(vec2(dx, dy), u_rotationDirection);

    // Normalize to [-0.5, 0.5] based on gradient width and map to [0, 1]
    // t=0 at -width/2, t=1 at +width/2
    float t = projectedDist / u_width + 0.5;
    t = clamp(t, 0.0, 1.0);

    // Interpolate between min and max amplitude
    float value = mix(u_minAmplitude, u_maxAmplitude, t);

    outColor = vec4(value, value, 0.0, 1.0);
}
`;

/**
 * Fourier Basis 2D - Complex 2D Sinusoid
 *
 * Computes f[x,y] = A₀ exp[+2πiρu + iφ₀]
 * where u = (x-x₀)cosθ + (y-y₀)sinθ
 *
 * This is a single tilted complex sinusoid - the basis function for 2D Fourier analysis.
 * Outputs BOTH real and imaginary parts:
 * - outColor.r = A₀ cos(2πρu + φ₀) (real part)
 * - outColor.g = A₀ sin(2πρu + φ₀) (imaginary part)
 *
 * Uniforms:
 * - u_amplitude: Peak amplitude (A₀)
 * - u_cycles_x/y/constant: translated linear phase, modulo one cycle
 * - u_dimX, u_dimY, u_maxDim: Dimension info
 * - u_texXIndices, u_texYIndices: Pre-computed coordinate textures
 */
export const FS_FOURIER_BASIS_2D = `#version 300 es
precision highp float;

uniform float u_amplitude;        // Peak amplitude (A₀)
uniform float u_dimX;             // Actual data width
uniform float u_dimY;             // Actual data height
uniform float u_maxDim;           // Canvas size = max(dimX, dimY)
uniform sampler2D u_texXIndices;  // Pre-computed X coordinates
uniform sampler2D u_texYIndices;  // Pre-computed Y coordinates

in vec2 v_uv;
out vec4 outColor;

${INTEGER_PHASE_GLSL}

void main() {
    // Convert UV to pixel coordinates within canvas
    float px = v_uv.x * u_maxDim;
    float py = v_uv.y * u_maxDim;

    // Compute centering offset (data is centered in canvas)
${ANALYTIC_DATA_OFFSETS_GLSL}
    float dataX = px - offsetX;
    float dataY = py - offsetY;

    // Check if outside data bounds
    if (dataX < 0.0 || dataX >= u_dimX || dataY < 0.0 || dataY >= u_dimY) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    // Compute texture UV for sampling index textures
    vec2 indexUV = vec2(dataX / u_dimX, dataY / u_dimY);

    // Sample pre-computed coordinates from index textures
    float signalX = texture(u_texXIndices, indexUV).r;
    float signalY = texture(u_texYIndices, indexUV).r;

    outColor = vec4(u_amplitude * linearPhasor(ivec2(signalX, signalY)), 0.0, 1.0);
}
`;
