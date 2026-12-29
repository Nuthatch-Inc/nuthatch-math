/**
 * Shader Index
 *
 * Re-exports all WebGL shaders from categorized modules.
 * Import from this file for a single point of access to all shaders.
 *
 * Categories:
 * - common: Vertex shaders (VS_QUAD, VS_QUAD_PASSTHROUGH)
 * - separable: Cartesian/Polar 2D from 1D components
 * - apertures: Non-separable analytic 2D functions (Cylinder, Cassegrain, etc.)
 * - combination: Binary ops, complex arithmetic, representation conversion
 */

// Vertex shaders
export { VS_QUAD, VS_QUAD_PASSTHROUGH } from './common.js';

// Separable 2D shaders (from 1D X/Y or R/θ components)
export {
  FS_CARTESIAN,
  FS_CARTESIAN_COMPLEX,
  FS_POLAR,
  FS_POLAR_COMPLEX,
  FS_POLAR_DIRECT_EVAL_V1,
  // Single-dimension preview shaders
  FS_CARTESIAN_DIM_A,
  FS_CARTESIAN_DIM_B,
  FS_POLAR_DIM_A,
  FS_POLAR_DIM_B,
} from './separable.js';

// Analytic 2D aperture functions (non-separable)
export {
  FS_CYLINDER,
  FS_CASSEGRAIN,
  FS_RECTANGLE,
  FS_GAUSSIAN_2D,
  FS_CONSTANT_2D,
  FS_COMPLEX_CONSTANT_2D,
  FS_DELTA_2D,
  FS_MULTI_ARM,
  FS_CASSEGRAIN_MULTI_ARM,
  FS_E_APERTURE,
  FS_GRADIENT_2D,
  FS_FOURIER_BASIS_2D,
} from './apertures.js';

// Polar/Bessel function shaders (circularly symmetric)
export {
  FS_SOMB,
  FS_J0_BESSEL,
  FS_CTRI,
  FS_RING_DELTA,
  FS_SECTOR,
  FS_RADIAL_DELTA,
  FS_SPIRAL,
  FS_ANGULAR_FUNCTION,
  FS_EXPONENTIAL_DECAY,
  FS_ZERNIKE,
} from './polar.js';

// Complex 2D function shaders (Gabor, Chirp)
export {
  FS_GABOR_2D,
  FS_CHIRP_2D,
  FS_CHIRP_SINE,
  FS_CHIRP_COSINE,
} from './complex.js';

// Image function (data-driven, texture sampling)
export { FS_IMAGE } from './images.js';

// Delta function shaders (thin-line impulse functions)
export {
  FS_LINE_DELTA,
  FS_CROSS,
  FS_CORRAL,
} from './delta.js';

// Sampling function shaders (staircase, hex comb)
export {
  FS_STAIRCASE,
  FS_HEXCOMB,
} from './sampling.js';

// Noise function shaders (CPU-generated samples, GPU transform)
export { FS_GAUSSIAN_NOISE_2D } from './noise.js';

// Test pattern shaders
export { FS_BAR_CHART, FS_STEP_WEDGE } from './test-patterns.js';

// Combination/conversion shaders
export {
  FS_COMBINE,
  FS_COPY_CHANNEL,
  FS_COMBINE_COMPLEX,
  FS_MAG_PHASE,
  FS_REAL_IMAG,
} from './combination.js';


export { FS_RADIAL_TARGET } from './radialTargets.js';

export { FS_SLANTED_EDGE } from './slantedEdge.js';

export { FS_USAF_TARGET } from './usafTarget.js';

export { FS_TWO_BEAM } from './twoBeam.js';
export { FS_NEWTON_RINGS } from './newtonRings.js';
export { FS_FABRY_PEROT } from './fabryPerot.js';
