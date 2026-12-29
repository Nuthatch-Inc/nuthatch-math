
/**
 * WebGLSignalAccumulator
 *
 * Implements "Implicit 2D" generation.
 * - Accumulates 1D signal components into a Floating Point FBO
 * - Combines X/Y or R/Theta terms using additive blending (for pure addition)
 * - Supports full expression evaluation (multiply, divide, etc.) via multi-texture GPU pipeline
 */

import * as lifecycleMethods from './webglSignalAccumulator/lifecycle.js';
import * as textureMethods from './webglSignalAccumulator/textures.js';
import * as termRenderingMethods from './webglSignalAccumulator/termRendering.js';
import * as expressionEvaluationMethods from './webglSignalAccumulator/expressionEvaluation.js';

let accumulatorIdCounter = 0;

export class WebGLSignalAccumulator {
  // The extra radians occupy G in a scalar phase plane, B when magnitude
  // and phase share a texture. Any later write invalidates this layout.
  get hasPhaseTail() { return this.phaseTailVersion === this.dataVersion; }
  get hasPackedPhaseTail() { return this.packedPhaseTailVersion === this.dataVersion; }

  constructor(options = {}) {
    this.id = ++accumulatorIdCounter;
    this.gl = null;
    this.fbo = null;
    this.accumTexture = null;
    this.width = 0;
    this.height = 0;
    this.isSupported = false;

    // Context loss state
    this.contextLost = false;
    this._contextGeneration = 0;
    this._onContextLost = options.onContextLost || null;
    this._onContextRestored = options.onContextRestored || null;
    this._contextLostHandler = null;
    this._contextRestoredHandler = null;

    // Data dimensions (may differ from canvas dimensions)
    // By default, canvas is square: max(dimX, dimY) × max(dimX, dimY)
    // When allowNonSquare=true, canvas uses actual dimX × dimY
    // Pixels outside data range get alpha=0
    this.dimX = 0;
    this.dimY = 0;

    // When true, resize() uses actual (w, h) instead of maxDim × maxDim.
    // Used for operation outputs with non-square dimensions (e.g., Radon sinogram).
    this.allowNonSquare = false;

    // Indexing mode: true = centered, false = corner-indexed
    this.zeroCentered = true;
    this.yAxisMode = 'math';

    // Data version: increments each time data is written (addTerm, evaluateExpression, clear)
    // Used by ribbon to detect when accumulator data is ready to copy
    this.dataVersion = 0;
    this.phaseTailVersion = this.packedPhaseTailVersion = -1;

    // Shader Programs (may be shared with sibling accumulators)
    this.progCartesian = null;
    this.progCartesianComplex = null; // For complex separable multiplication
    this.progPolar = null;
    this.progPolarComplex = null; // For complex separable multiplication in polar
    this.progPolarDirectEvalV1 = null; // Accurate polar direct-eval spike path
    this.progPresent = null;
    this.progCombine = null;  // For multiply/divide/subtract operations (VS_QUAD, CPU→GPU upload)
    this.progCombineComplex = null;  // For complex arithmetic, CPU→GPU upload (VS_QUAD)
    this.progCombineGpu = null;  // For multiply/divide/subtract, GPU→GPU (VS_QUAD_PASSTHROUGH)
    this.progCombineComplexGpu = null;  // For complex arithmetic, GPU→GPU (VS_QUAD_PASSTHROUGH)
    this.progCopyChannel = null;  // Scalar upload in framebuffer order
    this.progUploadChannel = null; // For uploading CPU data to a specific channel (VS_QUAD Y-flip + broadcast R)
    this.progMagPhase = null;  // For computing magnitude/phase from real+imag
    this.progRealImag = null;  // For computing real/imag from magnitude+phase

    // Analytic 2D function shaders (non-separable)
    this.progCylinder = null;    // Filled circular aperture
    this.progCassegrain = null;  // Annular aperture (ring with central obscuration)
    this.progRectangle = null;   // Filled rectangular aperture
    this.progGaussian2D = null;  // 2D Gaussian function
    this.progConstant2D = null;  // Uniform constant value
    this.progComplexConstant2D = null;  // Uniform complex constant
    this.progDelta2D = null;     // 2D impulse function
    this.progMultiArm = null;    // Multi-arm aperture array
    this.progCassegrainMultiArm = null;  // Cassegrain multi-arm aperture array
    // Sampling function shaders
    this.progStaircase = null;   // 2D floor/round quantization
    this.progHexComb = null;     // Hexagonal COMB lattice
    // Test pattern shaders
    this.progBarChart = null;    // Resolution bar chart
    this.progStepWedge = null;   // Grayscale step wedge

    // Pre-computed 2D index textures for analytic functions
    // These are dimX × dimY textures containing the X and Y coordinate values
    // at each pixel, computed respecting yAxisMode and zeroCentered settings.
    this.texXIndices = null;     // 2D texture: xIndices[row][col] = X coord at (col, row)
    this.texYIndices = null;     // 2D texture: yIndices[row][col] = Y coord at (col, row)
    this._indexTextureVersion = 0;  // Version counter for cache validation

    // Texture pool for expression evaluation
    // These are RGBA32F textures at the same size as accumTexture
    this.texturePool = [];
    this.fboPool = [];  // Each texture needs its own FBO for rendering

    // Buffers / Quads
    this.quadBuffer = null;

    // Track whether we own the shared resources (for disposal)
    this._ownsSharedResources = true;
    this._sharedWith = null;  // Reference to parent accumulator (if we're a sibling)

    if (options.sharedContext && (!options.sharedContext.gl || !options.sharedContext.isSupported || options.sharedContext.contextLost)) {
      throw new Error('Cannot create an accumulator from an unavailable shared context.');
    }
    // Check if we're sharing context with another accumulator
    if (options.sharedContext && options.sharedContext.gl && options.sharedContext.isSupported) {
      // SHARED MODE: Use the other accumulator's WebGL context and resources
      this._ownsSharedResources = false;
      // A sibling may outlive the temporary sibling used to create it.
      // Context lifetime belongs to the root, not that intermediate buffer.
      let contextRoot = options.sharedContext;
      while (contextRoot._sharedWith) contextRoot = contextRoot._sharedWith;
      this._sharedWith = contextRoot;
      this.retainSharedContext = options.sharedContext.retainSharedContext;
      // A context's own scratch cache cannot hold a lease on its owner.
      // Published frames and ordinary siblings still retain independent leases.
      if (options.contextCache) {
        (contextRoot._scratchCaches ??= new Set()).add(options.contextCache);
      } else {
        this._sharedContextLease = this.retainSharedContext?.();
      }
      this._contextGeneration = options.sharedContext._contextGeneration;
      Object.defineProperty(this, 'contextLost', {
        get: () => {
          const root = this._sharedContextLease?.root ?? this._sharedWith;
          return !root?.gl || !root.isSupported || root.contextLost ||
            this._contextGeneration !== root._contextGeneration;
        },
      });
      this.gl = options.sharedContext.gl;
      // renderTo draws this sibling's texture into the shared WebGL canvas,
      // then copies the pixels to the caller's canvas before returning.
      this._externalContext = options.sharedContext._externalContext;
      this.canvas = options.sharedContext.canvas;
      this.progCartesian = options.sharedContext.progCartesian;
      this.progCartesianComplex = options.sharedContext.progCartesianComplex;
      this.progPolar = options.sharedContext.progPolar;
      this.progPolarComplex = options.sharedContext.progPolarComplex;
      this.progPolarDirectEvalV1 = options.sharedContext.progPolarDirectEvalV1;
      this.progPresent = options.sharedContext.progPresent;
      this.progCombine = options.sharedContext.progCombine;
      this.progCombineComplex = options.sharedContext.progCombineComplex;
      this.progCombineGpu = options.sharedContext.progCombineGpu;
      this.progCombineComplexGpu = options.sharedContext.progCombineComplexGpu;
      this.progCopyChannel = options.sharedContext.progCopyChannel;
      this.progUploadChannel = options.sharedContext.progUploadChannel;
      this.progMagPhase = options.sharedContext.progMagPhase;
      this.progRealImag = options.sharedContext.progRealImag;
      // Single-dimension shaders for preview panel (Phase 6)
      this.progCartesianDimA = options.sharedContext.progCartesianDimA;
      this.progCartesianDimB = options.sharedContext.progCartesianDimB;
      this.progPolarDimA = options.sharedContext.progPolarDimA;
      this.progPolarDimB = options.sharedContext.progPolarDimB;
      // Analytic 2D function shaders (non-separable)
      this.progCylinder = options.sharedContext.progCylinder;
      this.progCassegrain = options.sharedContext.progCassegrain;
      this.progRectangle = options.sharedContext.progRectangle;
      this.progGaussian2D = options.sharedContext.progGaussian2D;
      this.progConstant2D = options.sharedContext.progConstant2D;
      this.progComplexConstant2D = options.sharedContext.progComplexConstant2D;
      this.progDelta2D = options.sharedContext.progDelta2D;
      this.progMultiArm = options.sharedContext.progMultiArm;
      this.progCassegrainMultiArm = options.sharedContext.progCassegrainMultiArm;
      this.progEAperture = options.sharedContext.progEAperture;
      this.progGradient2D = options.sharedContext.progGradient2D;
      this.progFourierBasis2D = options.sharedContext.progFourierBasis2D;
      this.progImage = options.sharedContext.progImage;
      // Polar/Bessel function shaders
      this.progSomb = options.sharedContext.progSomb;
      this.progJ0Bessel = options.sharedContext.progJ0Bessel;
      this.progCtri = options.sharedContext.progCtri;
      this.progRingDelta = options.sharedContext.progRingDelta;
      this.progSector = options.sharedContext.progSector;
      this.progRadialTarget = options.sharedContext.progRadialTarget;
      this.progRadialDelta = options.sharedContext.progRadialDelta;
      this.progSpiral = options.sharedContext.progSpiral;
      this.progAngularFunction = options.sharedContext.progAngularFunction;
      this.progExponentialDecay = options.sharedContext.progExponentialDecay;
      this.progZernike = options.sharedContext.progZernike;
      // Complex function shaders (Gabor, Chirp)
      this.progGabor2D = options.sharedContext.progGabor2D;
      this.progChirp2D = options.sharedContext.progChirp2D;
      this.progChirpSine = options.sharedContext.progChirpSine;
      this.progChirpCosine = options.sharedContext.progChirpCosine;
      // Noise function shaders
      this.progGaussianNoise2D = options.sharedContext.progGaussianNoise2D;
      // Delta function shaders (thin-line impulse functions)
      this.progLineDelta = options.sharedContext.progLineDelta;
      this.progCross = options.sharedContext.progCross;
      this.progCorral = options.sharedContext.progCorral;
      // Sampling function shaders
      this.progStaircase = options.sharedContext.progStaircase;
      this.progHexComb = options.sharedContext.progHexComb;
      // Test pattern shaders
      this.progBarChart = options.sharedContext.progBarChart;
      this.progTwoBeam = options.sharedContext.progTwoBeam;
      this.progNewtonRings = options.sharedContext.progNewtonRings;
      this.progFabryPerot = options.sharedContext.progFabryPerot;
      this.progUsafTarget = options.sharedContext.progUsafTarget;
      this.progSlantedEdge = options.sharedContext.progSlantedEdge;
      this.progStepWedge = options.sharedContext.progStepWedge;
      this.quadBuffer = options.sharedContext.quadBuffer;
      this.isSupported = options.sharedContext.isSupported;
      // Note: We still create our own FBO and accumTexture in init()/resize()
      return;
    }

    // STANDALONE MODE: Create our own WebGL context
    this._externalContext = Boolean(options.gl);
    this.canvas = options.gl?.canvas ?? options.canvas ?? globalThis.document?.createElement('canvas');
    if (!this.canvas) throw new Error('Supply a WebGL 2 context or a canvas to calculate a 2D signal.');
    // CRITICAL: preserveDrawingBuffer MUST be true for drawImage to work correctly!
    // Without it, the browser may clear the canvas before we can copy from it.
    this.gl = options.gl ?? this.canvas.getContext('webgl2', { antialias: false, depth: false, preserveDrawingBuffer: true });

    if (this.gl) {
      this.isSupported = !!this.gl.getExtension('EXT_color_buffer_float');
      // Optional: OES_texture_float_linear for smoother interpolation
      this.gl.getExtension('OES_texture_float_linear');

      // Set up context loss handling
      this._setupContextLossHandlers();
    }
  }


  createSibling() {
    if (!this.isSupported || this.contextLost) {
      console.warn('WebGLSignalAccumulator.createSibling: Parent accumulator not supported or context lost');
      return null;
    }

    const sibling = new this.constructor({ sharedContext: this });
    try {
      if (!sibling.init()) throw new Error('Failed to initialize sibling accumulator.');
    } catch (error) {
      sibling.dispose();
      throw error;
    }
    return sibling;
  }


}

Object.assign(
  WebGLSignalAccumulator.prototype,
  lifecycleMethods,
  textureMethods,
  termRenderingMethods,
  expressionEvaluationMethods,
);
