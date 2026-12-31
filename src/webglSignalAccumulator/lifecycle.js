import { WEBGL_DRAW_CALLS, DebugCounter } from '../debug.js';
import { createLazyProgram } from './lazyProgram.js';
import { releaseRenderTarget } from './textures.js';
import {
  VS_QUAD,
  VS_QUAD_PASSTHROUGH,
  FS_CARTESIAN,
  FS_CARTESIAN_COMPLEX,
  FS_POLAR,
  FS_POLAR_COMPLEX,
  FS_POLAR_DIRECT_EVAL_V1,
  FS_CARTESIAN_DIM_A,
  FS_CARTESIAN_DIM_B,
  FS_POLAR_DIM_A,
  FS_POLAR_DIM_B,
  FS_COMBINE,
  FS_COPY_CHANNEL,
  FS_COMBINE_COMPLEX,
  FS_MAG_PHASE,
  FS_REAL_IMAG,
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
  FS_IMAGE,
  FS_SOMB,
  FS_J0_BESSEL,
  FS_CTRI,
  FS_RING_DELTA,
  FS_SECTOR,
  FS_RADIAL_TARGET,
  FS_SLANTED_EDGE,
  FS_USAF_TARGET,
  FS_TWO_BEAM,
  FS_NEWTON_RINGS,
  FS_FABRY_PEROT,
  FS_RADIAL_DELTA,
  FS_SPIRAL,
  FS_ANGULAR_FUNCTION,
  FS_EXPONENTIAL_DECAY,
  FS_ZERNIKE,
  FS_GABOR_2D,
  FS_CHIRP_2D,
  FS_CHIRP_SINE,
  FS_CHIRP_COSINE,
  FS_GAUSSIAN_NOISE_2D,
  FS_BAR_CHART,
  FS_STEP_WEDGE,
  FS_LINE_DELTA,
  FS_CROSS,
  FS_CORRAL,
  FS_STAIRCASE,
  FS_HEXCOMB,
} from '../shaders/index.js';

export function _setupContextLossHandlers() {
    if (!this.canvas || !this._ownsSharedResources) return;

    // Context lost handler
    this._contextLostHandler = (event) => {
      // Prevent default to allow context restoration
      event.preventDefault();

      console.warn(`WebGLSignalAccumulator[${this.id}]: WebGL context lost`);
      this.contextLost = true;
      this._contextGeneration++;
      this._readbackRgba = null;
      for (const program of this._programs || []) program.dispose(true);
      this._programs?.clear();

      // Notify parent
      if (this._onContextLost) {
        try {
          this._onContextLost();
        } catch (e) {
          console.error('Error in onContextLost callback:', e);
        }
      }
    };

    // Context restored handler
    this._contextRestoredHandler = () => {
      console.log(`WebGLSignalAccumulator[${this.id}]: WebGL context restored, reinitializing...`);

      // Re-check extension support (should still be there)
      this.isSupported = !!this.gl.getExtension('EXT_color_buffer_float');
      this.gl.getExtension('OES_texture_float_linear');

      if (!this.isSupported) {
        console.error(`WebGLSignalAccumulator[${this.id}]: EXT_color_buffer_float no longer available after context restore`);
        return;
      }

      // Clear old resource references (they're invalid now)
      this._releasePresentationColors?.(this.gl, this, false);
      this.fbo = null;
      this.accumTexture = null;
      this.texXIndices = null;
      this.texYIndices = null;
      this._indexTextureAxes = null;
      this._scalarUploadTexture = null;
      this._lineUploadTextures = null;
      this._polarChirpTexture = null;
      this._polarChirpKey = null;
      this._noiseTexture = null;
      this._imageTexture = null;
      this._imageRevision = null;
      this._noiseTextureW = this._noiseTextureH = 0;
      this._imageTextureW = this._imageTextureH = 0;
      this.texturePool = [];
      this.fboPool = [];
      this.quadBuffer = null;
      this.progCartesian = null;
      this.progCartesianComplex = null;
      this.progPolar = null;
      this.progPolarDirectEvalV1 = null;
      this.progPresent = null;
      this.progCombine = null;
      this.progCombineComplex = null;
      this.progCombineGpu = null;
      this.progCombineComplexGpu = null;
      this.progCopyChannel = null;
      this.progUploadChannel = null;
      this.progMagPhase = null;
      this.progCartesianDimA = null;
      this.progCartesianDimB = null;
      this.progPolarDimA = null;
      this.progPolarDimB = null;

      // Store dimensions before reinit
      const savedDimX = this.dimX;
      const savedDimY = this.dimY;

      // Reset dimensions to force recreation
      this.width = 0;
      this.height = 0;

      // Clear context lost flag BEFORE reinit (so init/resize guards pass)
      this.contextLost = false;

      // Reinitialize shaders and buffers
      this.init();

      // Recreate FBO and texture at previous size
      if (savedDimX > 0 && savedDimY > 0) {
        this.resize(savedDimX, savedDimY);
      }

      // Notify parent - they need to re-upload all term data
      if (this._onContextRestored) {
        try {
          this._onContextRestored();
        } catch (e) {
          console.error('Error in onContextRestored callback:', e);
        }
      }
    };

    this.canvas.addEventListener('webglcontextlost', this._contextLostHandler);
    this.canvas.addEventListener('webglcontextrestored', this._contextRestoredHandler);
  }

export function init() {
    if (!this.isSupported || this.contextLost) {
      console.warn("WebGLSignalAccumulator: Not supported or context lost.");
      return false;
    }

    // If we're sharing context with another accumulator, shaders/quad are already set up
    if (!this._ownsSharedResources) {
      // Just need our own FBO and texture - those are created in resize()
      return true;
    }

    const gl = this.gl;

    // 1. Register shared programs; compile only when a renderer first uses one.
    this.progCartesian = this.createProgram(VS_QUAD, FS_CARTESIAN);
    this.progCartesianComplex = this.createProgram(VS_QUAD, FS_CARTESIAN_COMPLEX);
    this.progPolar = this.createProgram(VS_QUAD, FS_POLAR);
    this.progPolarComplex = this.createProgram(VS_QUAD, FS_POLAR_COMPLEX);
    this.progPolarDirectEvalV1 = this.createProgram(VS_QUAD, FS_POLAR_DIRECT_EVAL_V1);
    // Accepted textures already have framebuffer orientation. Presentation must
    // preserve it, just like GPU-to-GPU copies; another flip inverts the image.
    if (this._presentationShader) this.progPresent = this.createProgram(VS_QUAD_PASSTHROUGH, this._presentationShader);
    this.progCombine = this.createProgram(VS_QUAD, FS_COMBINE);
    this.progCombineComplex = this.createProgram(VS_QUAD, FS_COMBINE_COMPLEX);
    // Passthrough versions for GPU→GPU combine (no Y-flip — data already in GPU orientation)
    this.progCombineGpu = this.createProgram(VS_QUAD_PASSTHROUGH, FS_COMBINE);
    this.progCombineComplexGpu = this.createProgram(VS_QUAD_PASSTHROUGH, FS_COMBINE_COMPLEX);
    // Scalar uploads either have framebuffer order or need one vertical
    // flip. Both broadcast R32F to the selected component.
    this.progCopyChannel = this.createProgram(VS_QUAD_PASSTHROUGH, FS_COPY_CHANNEL);
    this.progUploadChannel = this.createProgram(VS_QUAD, FS_COPY_CHANNEL);
    // Magnitude/phase computation from real+imag
    // Use passthrough - source texture is already Y-flipped, don't flip again
    this.progMagPhase = this.createProgram(VS_QUAD_PASSTHROUGH, FS_MAG_PHASE);
    // Real/imag computation from magnitude+phase (inverse)
    // Use passthrough - source texture is already Y-flipped, don't flip again
    this.progRealImag = this.createProgram(VS_QUAD_PASSTHROUGH, FS_REAL_IMAG);

    // Single-dimension shaders for preview panel (X/Y or R/θ only)
    this.progCartesianDimA = this.createProgram(VS_QUAD, FS_CARTESIAN_DIM_A);
    this.progCartesianDimB = this.createProgram(VS_QUAD, FS_CARTESIAN_DIM_B);
    this.progPolarDimA = this.createProgram(VS_QUAD, FS_POLAR_DIM_A);
    this.progPolarDimB = this.createProgram(VS_QUAD, FS_POLAR_DIM_B);

    // Analytic 2D function shaders (non-separable)
    this.progCylinder = this.createProgram(VS_QUAD, FS_CYLINDER);
    this.progCassegrain = this.createProgram(VS_QUAD, FS_CASSEGRAIN);
    this.progRectangle = this.createProgram(VS_QUAD, FS_RECTANGLE);
    this.progGaussian2D = this.createProgram(VS_QUAD, FS_GAUSSIAN_2D);
    this.progConstant2D = this.createProgram(VS_QUAD, FS_CONSTANT_2D);
    this.progComplexConstant2D = this.createProgram(VS_QUAD, FS_COMPLEX_CONSTANT_2D);
    this.progDelta2D = this.createProgram(VS_QUAD, FS_DELTA_2D);
    this.progMultiArm = this.createProgram(VS_QUAD, FS_MULTI_ARM);
    this.progCassegrainMultiArm = this.createProgram(VS_QUAD, FS_CASSEGRAIN_MULTI_ARM);
    this.progEAperture = this.createProgram(VS_QUAD, FS_E_APERTURE);
    this.progGradient2D = this.createProgram(VS_QUAD, FS_GRADIENT_2D);
    this.progFourierBasis2D = this.createProgram(VS_QUAD, FS_FOURIER_BASIS_2D);
    this.progImage = this.createProgram(VS_QUAD, FS_IMAGE);
    // Polar/Bessel function shaders
    this.progSomb = this.createProgram(VS_QUAD, FS_SOMB);
    this.progJ0Bessel = this.createProgram(VS_QUAD, FS_J0_BESSEL);
    this.progCtri = this.createProgram(VS_QUAD, FS_CTRI);
    this.progRingDelta = this.createProgram(VS_QUAD, FS_RING_DELTA);
    this.progRadialTarget = this.createProgram(VS_QUAD, FS_RADIAL_TARGET);
    this.progSector = this.createProgram(VS_QUAD, FS_SECTOR);
    this.progRadialDelta = this.createProgram(VS_QUAD, FS_RADIAL_DELTA);
    this.progSpiral = this.createProgram(VS_QUAD, FS_SPIRAL);
    this.progAngularFunction = this.createProgram(VS_QUAD, FS_ANGULAR_FUNCTION);
    this.progExponentialDecay = this.createProgram(VS_QUAD, FS_EXPONENTIAL_DECAY);
    this.progZernike = this.createProgram(VS_QUAD, FS_ZERNIKE);
    // Complex function shaders (Gabor, Chirp)
    this.progGabor2D = this.createProgram(VS_QUAD, FS_GABOR_2D);
    this.progChirp2D = this.createProgram(VS_QUAD, FS_CHIRP_2D);
    this.progChirpSine = this.createProgram(VS_QUAD, FS_CHIRP_SINE);
    this.progChirpCosine = this.createProgram(VS_QUAD, FS_CHIRP_COSINE);
    // Noise function shaders (CPU-generated samples, GPU transform)
    this.progGaussianNoise2D = this.createProgram(VS_QUAD, FS_GAUSSIAN_NOISE_2D);
    // Delta function shaders (thin-line impulse functions)
    this.progLineDelta = this.createProgram(VS_QUAD, FS_LINE_DELTA);
    this.progCross = this.createProgram(VS_QUAD, FS_CROSS);
    this.progCorral = this.createProgram(VS_QUAD, FS_CORRAL);
    // Sampling function shaders
    this.progStaircase = this.createProgram(VS_QUAD, FS_STAIRCASE);
    this.progHexComb = this.createProgram(VS_QUAD, FS_HEXCOMB);
    // Test pattern shaders
    this.progBarChart = this.createProgram(VS_QUAD, FS_BAR_CHART);
    this.progTwoBeam = this.createProgram(VS_QUAD, FS_TWO_BEAM);
    this.progNewtonRings = this.createProgram(VS_QUAD, FS_NEWTON_RINGS);
    this.progFabryPerot = this.createProgram(VS_QUAD, FS_FABRY_PEROT);
    this.progUsafTarget = this.createProgram(VS_QUAD, FS_USAF_TARGET);
    this.progSlantedEdge = this.createProgram(VS_QUAD, FS_SLANTED_EDGE);
    this.progStepWedge = this.createProgram(VS_QUAD, FS_STEP_WEDGE);

    // 2. Create Fullscreen Quad
    const positions = new Float32Array([
      -1, -1,
       1, -1,
      -1,  1,
       1,  1,
    ]);
    this.quadBuffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.bufferData(gl.ARRAY_BUFFER, positions, gl.STATIC_DRAW);

    return true;
  }

export function createProgram(vsSource, fsSource) {
    const gl = this.gl;
    const program = createLazyProgram(gl, () => compileProgram.call({ gl }, vsSource, fsSource));
    // Utility caches share programs across temporary accumulators in this context.
    let owner = this._sharedContextLease?.root ?? this;
    while (owner._sharedWith) owner = owner._sharedWith;
    (owner._programs ??= new Set()).add(program);
    return program;
}

function compileProgram(vsSource, fsSource) {
    const gl = this.gl;
    let vs = null, fs = null, prog = null, ready = false;
    try {
      vs = gl.createShader(gl.VERTEX_SHADER);
      fs = gl.createShader(gl.FRAGMENT_SHADER);
      if (!vs || !fs) throw new Error('GPU shader allocation failed.');
      // Submit both shaders before waiting for a result. Asking about
      // each compile here can block the browser twice per program.
      gl.shaderSource(vs, vsSource);
      gl.shaderSource(fs, fsSource);
      gl.compileShader(vs);
      gl.compileShader(fs);

      prog = gl.createProgram();
      if (!prog) throw new Error('GPU program allocation failed.');
      gl.attachShader(prog, vs);
      gl.attachShader(prog, fs);
      gl.linkProgram(prog);
      if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
        for (const [shader, label] of [[vs, 'Vertex'], [fs, 'Fragment']]) {
          if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
            throw new Error(`${label} shader compilation failed: ${gl.getShaderInfoLog(shader) || 'No compiler log.'}`);
          }
        }
        throw new Error(`GPU program linking failed: ${gl.getProgramInfoLog(prog) || 'No linker log.'}`);
      }

      const locs = {};
      const numUniforms = gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS);
      for (let i = 0; i < numUniforms; i++) {
        const info = gl.getActiveUniform(prog, i);
        locs[info.name] = gl.getUniformLocation(prog, info.name);
      }
      locs.a_position = gl.getAttribLocation(prog, 'a_position');
      ready = true;
      return { handle: prog, locs };
    } finally {
      // Linked programs retain their shaders; failed programs retain nothing.
      if (vs) gl.deleteShader(vs);
      if (fs) gl.deleteShader(fs);
      if (prog && !ready) gl.deleteProgram(prog);
    }
  }

export function drawQuad(prog) {
    const gl = this.gl;
    const posLoc = prog.locs.a_position;

    if (WEBGL_DRAW_CALLS) {
      DebugCounter.increment('WebGL.drawQuad');
    }
    gl.bindBuffer(gl.ARRAY_BUFFER, this.quadBuffer);
    gl.enableVertexAttribArray(posLoc);
    gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.disableVertexAttribArray(posLoc);
  }

export function dispose() {
    this._uploadScalar = null;
    this._radialJumps = null;
    this._angularJumps = null;
    this._radialStairstep = null;
    this._phaseAxis = null;
    this._uploadRg = null;
    this._uploadZeros = null;
    this._readbackRgba = null;
    this._indexTextureAxes = null;
    const lineUploads = this._lineUploadTextures;
    this._lineUploadTextures = null;
    const sampleTextures = [this._noiseTexture, this._imageTexture, this._polarChirpTexture];
    this._polarChirpTexture = null;
    this._polarChirpKey = null;
    this._noiseTexture = this._imageTexture = null;
    this._imageRevision = null;
    this._noiseTextureW = this._noiseTextureH = 0;
    this._imageTextureW = this._imageTextureH = 0;
    if (!this.gl) return;
    const gl = this.gl;
    const canDelete = !this.contextLost && !gl.isContextLost();

    for (const texture of sampleTextures) {
      if (texture && canDelete) gl.deleteTexture(texture);
    }
    for (const slot of lineUploads ?? []) {
      if (slot && canDelete) gl.deleteTexture(slot.texture);
    }

    // Remove context loss event listeners
    if (this._scalarUploadTexture) {
      if (canDelete) gl.deleteTexture(this._scalarUploadTexture.texture);
      this._scalarUploadTexture = null;
    }
    if (this._ownsSharedResources && this.canvas) {
      if (this._contextLostHandler) {
        this.canvas.removeEventListener('webglcontextlost', this._contextLostHandler);
        this._contextLostHandler = null;
      }
      if (this._contextRestoredHandler) {
        this.canvas.removeEventListener('webglcontextrestored', this._contextRestoredHandler);
        this._contextRestoredHandler = null;
      }
    }

    releaseRenderTarget.call(this);

    // Delete index textures (each accumulator has its own)
    if (this.texXIndices) {
      if (canDelete) gl.deleteTexture(this.texXIndices);
      this.texXIndices = null;
    }
    if (this.texYIndices) {
      if (canDelete) gl.deleteTexture(this.texYIndices);
      this.texYIndices = null;
    }

    // Only delete shared resources if we own them (not a sibling)
    if (this._ownsSharedResources) {
      // A normal close need not fire webglcontextlost. Drop each cache's
      // entries while this root can still delete their GL resources.
      for (const cache of this._scratchCaches ?? []) cache.delete(gl);
      this._scratchCaches?.clear();
      this._releasePresentationColors?.(gl, this, canDelete);
      // Delete Buffer
      if (this.quadBuffer) {
        if (canDelete) gl.deleteBuffer(this.quadBuffer);
        this.quadBuffer = null;
      }

      for (const program of this._programs || []) program.dispose(this.contextLost);
      this._programs?.clear();
      // Lose context if possible (helper for memory management)
      // Only do this if we own the context
      const ext = !this._externalContext && gl.getExtension('WEBGL_lose_context');
      if (ext) ext.loseContext();

      this.gl = null;
    } else {
      // We're a sibling - just clear references, don't delete shared resources
      this.quadBuffer = null;
      this.progCartesian = null;
      this.progCartesianComplex = null;
      this.progPolar = null;
      this.progPolarDirectEvalV1 = null;
      this.progPresent = null;
      this.progCombine = null;
      this.progCombineComplex = null;
      this.progCombineGpu = null;
      this.progCombineComplexGpu = null;
      this.progCopyChannel = null;
      this.progUploadChannel = null;
      this.progMagPhase = null;
      this.progRealImag = null;
      this.gl = null;
      this._sharedWith = null;
    }

    this.isSupported = false;
    this._sharedContextLease?.release();
    this._sharedContextLease = null;
  }
