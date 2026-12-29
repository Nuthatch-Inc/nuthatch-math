import { createChirpCarrier } from '../signals/generators/chirpCarrier.js';
import { sinusoidPhaseOffset } from '../signals/generators/sinusoidParameters.js';
import { stairstepValue } from '../signals/generators/stairstepParameters.js';
import { fabryPerotUniforms } from '../signals/generators2d/optics/fabryPerot.js';
import { newtonRingsUniforms } from '../signals/generators2d/optics/newtonRings.js';
import { twoBeamUniforms } from '../signals/generators2d/optics/twoBeam.js';
import { usafTargetParameters } from '../signals/generators2d/optics/usafTarget.js';
import { spiralParameters } from '../signals/generators2d/spiral.js';
import { slantedEdgeParameters, slantedEdgeDirection } from '../signals/generators2d/optics/slantedEdge.js';
import { multiArmParameters, multiArmScale, setMultiArmDirections } from '../signals/generators2d/multiArm.js';
import { eApertureParameters } from '../signals/generators2d/eAperture.js';
import { staircaseParameters } from '../signals/generators2d/staircase.js';
import { barChartParameters, barChartWidth } from '../signals/generators2d/barChart.js';
import { radialDeltaParameters } from '../signals/generators2d/radialDelta.js';
import { angularFunctionParameters } from '../signals/generators2d/angularFunction.js';
import { radialBesselUniforms } from '../signals/generators2d/radialBesselParameters.js';
import { radialExponentialParameters } from '../signals/generators2d/radialExponential.js';
import { cassegrainShaderParameters } from '../signals/generators2d/cassegrainParameters.js';
import { radialTargetShaderParameters } from '../signals/generators2d/optics/radialTargetParameters.js';
import { hexCombParameters } from '../signals/generators2d/hexCombParameters.js';
import { sectorShaderParameters } from '../signals/generators2d/sectorParameters.js';
import { ringDeltaParameters } from '../signals/generators2d/ringDeltaParameters.js';
import { stepWedgeParameters } from '../signals/generators2d/stepWedgeParameters.js';
import { rotationDirection } from '../grid.js';
import { thinGeometryShaderParameters } from '../signals/generators2d/thinGeometryParameters.js';
import { setProjectedEdgeUniforms } from '../signals/generators2d/projectedEdges.js';
import { gabor2DParameters } from '../signals/generators2d/gabor2DParameters.js';
import { gradient2DParameters } from '../signals/generators2d/gradient2DParameters.js';
import { fourierBasisParameters, fourierBasisCycles } from '../signals/generators2d/fourierBasisParameters.js';
import { setChirp2DPhaseUniforms, setCycleUniforms } from '../signals/generators2d/chirp2DPhase.js';
import { delta2DParameters } from '../signals/generators2d/delta2DParameters.js';
import { bindPolarChirpTexture } from './textures.js';
import { applyRadialStairstepUniforms } from '../radialStairstep.js';
import { angularBoundaryRay, polarGeneratorUniforms } from './polarGeneratorUniforms.js';
import { preparePeriodicEdges } from './periodicEdges.js';
import { packRadialChirpUniforms } from '../radialChirpPeriod.js';
import { drawChannels } from './drawChannels.js';
import { getSignalTextureRegion } from '../gpuRuntime/readSignalRegion.js';
import { setPointwiseRegions2D } from '../gpuRuntime/pointwiseRegion2D.js';

// The table already accounts for center and width. Prepare the complex
// gain for the two octants in one quadrant. All other rotations are exact
// sign changes and swaps, even when the phase is close to a diagonal.
function packChirpOffset(spec, prepared, period = 0) {
  if (spec.functionId !== 19 && spec.functionId !== 20 && spec.functionId !== 29) return 0;
  if (prepared) {
    const carrier = createChirpCarrier(spec.extra, spec.amplitude);
    const { real, imag } = carrier(0);
    spec.amplitude = real;
    spec.center = imag;
    const diagonal = carrier(0.25);
    spec.width = diagonal.real;
    spec.extra = diagonal.imag;
    return 0;
  }
  const { quadrant, residual } = sinusoidPhaseOffset(spec.extra);
  spec.extra = residual;
  if (period > 0) {
    // The modular shader uses neither the radial center nor the width.
    // Pack an integral offset in the same π/period ticks as the spatial
    // residue. Only the sub-tick part needs rounding to a float.
    const ticks = Math.round((residual / Math.PI) * period);
    spec.center = ticks >> 16;
    spec.width = ticks & 65535;
    spec.extra = residual - Math.PI * (ticks / period);
  }
  return quadrant;
}

export function copyChannelFrom(source, sourceChannel, targetChannel, placement) {
  if (!this.isSupported || !source?.isSupported || this.contextLost || source.contextLost) return;
  if (this.gl !== source.gl) {
    console.error('WebGLSignalAccumulator.copyChannelFrom: Accumulators do not share the same WebGL context');
    return;
  }
  if (!placement && (this.dimX !== source.dimX || this.dimY !== source.dimY)) {
    this.resize(source.dimX, source.dimY);
  }
  // Keep the destination grid and its other component. The shader writes
  // zero outside the intersection, including any old storage padding.
  drawChannels(this, source, { placement, sourceChannel, targetChannel });
  this.dataVersion++;
}

export function computeMagPhaseFrom(sourceAccumulator) {
    if (!this.isSupported || !sourceAccumulator || !sourceAccumulator.isSupported) {
      return;
    }

    // Check for context loss on either accumulator
    if (this.contextLost || sourceAccumulator.contextLost) {
      return;
    }

    // Verify same WebGL context
    if (this.gl !== sourceAccumulator.gl) {
      console.error('WebGLSignalAccumulator.computeMagPhaseFrom: Accumulators do not share the same WebGL context');
      return;
    }

    // Ensure dimensions match
    if (this.width !== sourceAccumulator.width || this.height !== sourceAccumulator.height) {
      this.resize(sourceAccumulator.dimX, sourceAccumulator.dimY);
    }

    // Copy dimension info
    this.dimX = sourceAccumulator.dimX;
    this.dimY = sourceAccumulator.dimY;
    this.zeroCentered = sourceAccumulator.zeroCentered;

    const gl = this.gl;

    // Render to our FBO
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);

    // Write to both R (magnitude) and G (phase) channels
    gl.colorMask(true, true, false, false);

    // NO BLENDING - overwrite
    gl.disable(gl.BLEND);

    gl.useProgram(this.progMagPhase.handle);

    // Bind source texture
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, sourceAccumulator.accumTexture);
    gl.uniform1i(this.progMagPhase.locs.u_source, 0);

    // Set dimension uniforms
    setPointwiseRegions2D(gl, this.progMagPhase, sourceAccumulator, this);

    this.drawQuad(this.progMagPhase);

    gl.colorMask(true, true, true, true);

    this.dataVersion++;
  }

// With no options the source is an uploaded, packed magnitude/phase pair.
// Resident signals usually have two independent textures. Read both in the
// same draw, even when the destination crops or pads the logical sample grid.
export function computeRealImagFrom(source, {
  second = null, polar = true, realOnly = false, placement = null,
  zeroCentered = source.zeroCentered,
} = {}) {
  const gl = this.gl;
  if (!this.isSupported || this.contextLost || !source?.isSupported || source.contextLost ||
      gl !== source.gl || (second && (!second.isSupported || second.contextLost || gl !== second.gl))) {
    throw new Error('The channel textures need one active WebGL context.');
  }
  if (source === this || second === this) throw new Error('Cannot overwrite an input texture.');
  if (!placement && (this.dimX !== source.dimX || this.dimY !== source.dimY)) {
    this.resize(source.dimX, source.dimY);
  }
  this.setZeroCentered(zeroCentered);
  drawChannels(this, source, { second, polar, realOnly, placement });
  this.dataVersion++;
  if (!polar && !realOnly && (second ? second.hasPhaseTail : source.hasPackedPhaseTail)) {
    this.packedPhaseTailVersion = this.dataVersion;
  }
}

export function clear() {
    if (!this.isSupported || this.contextLost) return;
    const gl = this.gl;
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.clearColor(0.0, 0.0, 0.0, 0.0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    this.dataVersion++;
  }

function setTermBlending(gl, additive) {
  if (additive) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  } else {
    gl.disable(gl.BLEND);
  }
}

export function addTerm(dataA, dataB, mode, targetChannel) {
  drawScalarTerm.call(this, dataA, dataB, mode, targetChannel, this.fbo, true);
}

export function writeTerm(dataA, dataB, mode, targetChannel, framebuffer = this.fbo) {
  drawScalarTerm.call(this, dataA, dataB, mode, targetChannel, framebuffer, false);
}

// Two rows per axis. WebGL consumes the client buffer synchronously, so X
// and Y can use the same scratch without retaining a copy of either profile.
function uploadPhaseFactor(acc, values, unit) {
  const n = values.length;
  if (!acc._phaseAxis || acc._phaseAxis.length < 2 * n) acc._phaseAxis = new Float32Array(2 * n);
  const packed = acc._phaseAxis.subarray(0, 2 * n);
  packed.set(values);
  for (let i = 0; i < n; i++) packed[n + i] = values[i] - packed[i];
  acc.get1DUploadTexture(packed, unit, n);
}

function drawScalarTerm(dataA, dataB, mode, targetChannel, framebuffer, additive) {
    if (!this.isSupported || this.contextLost) return;
    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, framebuffer);
    gl.viewport(0, 0, this.width, this.height);

    setTermBlending(gl, additive);

    const phase = targetChannel === 'phase';
    gl.colorMask(targetChannel !== 'imag', targetChannel === 'imag' || phase, false, false);

    // Select Program and Bind 1D Textures
    const prog = (mode === 'polar') ? this.progPolar : this.progCartesian;
    if (!prog) {
        console.warn('WebGLSignalAccumulator: Shader program missing for mode', mode);
        return;
    }
    gl.useProgram(prog.handle);

    // Upload 1D Textures (Texture Unit 0 and 1)
    gl.uniform1i(prog.locs.u_phaseFactors, phase ? 1 : 0);
    if (phase) {
      uploadPhaseFactor(this, dataA, 0);
      uploadPhaseFactor(this, dataB, 1);
    } else {
      this.get1DUploadTexture(dataA, 0);
      this.get1DUploadTexture(dataB, 1);
    }

    // Uniforms
    gl.uniform1i(prog.locs.u_texA, 0);
    gl.uniform1i(prog.locs.u_texB, 1);

    // Pass dimension info for non-square handling
    // The shader needs to know where data ends vs where padding begins
    gl.uniform1f(prog.locs.u_dimX, this.dimX);
    gl.uniform1f(prog.locs.u_dimY, this.dimY);
    gl.uniform1f(prog.locs.u_maxDim, this.width); // = max(dimX, dimY)
    gl.uniform2f(prog.locs.u_storageSize, this.width, this.height);
    gl.uniform1i(prog.locs.u_zeroCentered, this.zeroCentered ? 1 : 0);
    if (prog.locs.u_yAxisImageMode) {
      gl.uniform1i(prog.locs.u_yAxisImageMode, this.yAxisMode === 'image' ? 1 : 0);
    }

    // Draw
    this.drawQuad(prog);

    // Cleanup
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    if (framebuffer === this.fbo) {
      this.dataVersion++;
      if (phase) this.phaseTailVersion = this.dataVersion;
    }
  }

export function addTermComplex(realA, imagA, realB, imagB, mode) {
  drawComplexTerm.call(this, realA, imagA, realB, imagB, mode, true);
}

export function writeTermComplex(realA, imagA, realB, imagB, mode) {
  drawComplexTerm.call(this, realA, imagA, realB, imagB, mode, false);
}

function drawComplexTerm(realA, imagA, realB, imagB, mode, additive) {
    if (!this.isSupported || this.contextLost) return;

    const gl = this.gl;
    const prog = (mode === 'polar') ? this.progPolarComplex : this.progCartesianComplex;

    if (!prog) {
      console.warn('WebGLSignalAccumulator.addTermComplex: shader program not available');
      return;
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);

    setTermBlending(gl, additive);

    // Write to both R (real) and G (imag) channels
    gl.colorMask(true, true, false, false);

    gl.useProgram(prog.handle);

    // Create 1D textures for all 4 components
    // Use zeros array for null imaginary parts (pure real inputs)
    const zeroLength = Math.max(realA.length, realB.length);
    if ((imagA === null || imagB === null) && this._uploadZeros?.length !== zeroLength) {
      this._uploadZeros = new Float32Array(zeroLength);
    }
    const zeros = this._uploadZeros;

    this.get1DUploadTexture(realA, 0);
    this.get1DUploadTexture(imagA || zeros, 1);
    this.get1DUploadTexture(realB, 2);
    this.get1DUploadTexture(imagB || zeros, 3);

    // Bind uniforms
    gl.uniform1i(prog.locs.u_texRealA, 0);
    gl.uniform1i(prog.locs.u_texImagA, 1);
    gl.uniform1i(prog.locs.u_texRealB, 2);
    gl.uniform1i(prog.locs.u_texImagB, 3);
    gl.uniform2f(prog.locs.u_storageSize, this.width, this.height);

    // Pass dimension info for non-square handling
    gl.uniform1f(prog.locs.u_dimX, this.dimX);
    gl.uniform1f(prog.locs.u_dimY, this.dimY);
    gl.uniform1f(prog.locs.u_maxDim, this.width);
    gl.uniform1i(prog.locs.u_zeroCentered, this.zeroCentered ? 1 : 0);
    if (prog.locs.u_yAxisImageMode) {
      gl.uniform1i(prog.locs.u_yAxisImageMode, this.yAxisMode === 'image' ? 1 : 0);
    }

    // Draw
    this.drawQuad(prog);

    // Cleanup
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }


export function addAccuratePolarDirectEvalV1(term, targetChannel = 'real', phaseTable = null, complexFactors = true) {
    // DANGEROUS ALTERNATIVE CODEPATH: Float32 preview counterpart of the
    // explicit double-precision exceptions in polarEvaluation.js. For all other
    // continuous polar terms this is the sole live/committed/file computation.
    if (!this.isSupported || this.contextLost || !term || term.coordinateSystem !== 'polar') return false;
    const gl = this.gl;
    const prog = this.progPolarDirectEvalV1;
    if (!prog) return false;

    const phase = targetChannel === 'phase';
    // In a phase term G is reserved for the error in the real factor.
    const specA = polarGeneratorUniforms(term.dimA, complexFactors && !phase);
    const specB = polarGeneratorUniforms(term.dimB, complexFactors && !phase);
    if (!specA || !specB) return false;
    if (term.dimA.type === 'stairstep') applyRadialStairstepUniforms(this, specA);
    if (term.dimA.type === 'step' || term.dimA.type === 'signum') {
      // Compare squared integer radii. Only the nearest integer to c²
      // needs the original center c to distinguish a tie. Keep that
      // decision consistent with the CPU grid even for c = sqrt(50).
      const c = specA.center;
      const limit = this.dimX ** 2 + this.dimY ** 2;
      const n = c <= 0 ? 0 : Math.min(limit, Math.round(c * c));
      specA.center = n >>> 16;
      specA.extra = n & 0xffff;
      specA.aux1 = Math.sign(Math.sqrt(n) - c);
    }

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
    setTermBlending(gl, !phase);

    if (targetChannel === 'both' || phase) {
      gl.colorMask(true, true, false, false);
    } else if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else {
      gl.colorMask(true, false, false, false);
    }

    gl.useProgram(prog.handle);
    gl.uniform1i(prog.locs.u_phaseFactors, phase ? 1 : 0);
    gl.uniform1f(prog.locs.u_dimX, this.dimX);
    gl.uniform1f(prog.locs.u_dimY, this.dimY);
    gl.uniform1f(prog.locs.u_maxDim, this.width);
    gl.uniform1i(prog.locs.u_zeroCentered, this.zeroCentered ? 1 : 0);
    if (prog.locs.u_yAxisImageMode) {
      gl.uniform1i(prog.locs.u_yAxisImageMode, this.yAxisMode === 'image' ? 1 : 0);
    }
    preparePeriodicEdges(this, specA, false, prog.locs.u_jumpA);
    preparePeriodicEdges(this, specB, true, prog.locs.u_jumpB);
    const angularTable = phaseTable?.component === 'dimB';
    const chirpPeriod = phaseTable ? (angularTable ? 0 : -1)
      : packRadialChirpUniforms(specA, term, this.dimX, this.dimY);
    gl.uniform2f(prog.locs.u_chirpQuadrants,
      packChirpOffset(specA, chirpPeriod === -1, chirpPeriod), packChirpOffset(specB, angularTable));
    if (phaseTable && !angularTable) bindPolarChirpTexture(this, phaseTable, 0);
    else this.get1DUploadTexture(specA.table.data, 0, specA.table.width);
    if (angularTable) bindPolarChirpTexture(this, phaseTable, 1);
    else this.get1DUploadTexture(specB.table.data, 1, specB.table.width);
    gl.uniform1i(prog.locs.u_waveletA, 0);
    gl.uniform1i(prog.locs.u_waveletB, 1);
    gl.uniform1i(prog.locs.u_radialChirpPeriod, chirpPeriod);
    gl.uniform1i(prog.locs.u_angularChirpTable, angularTable ? 1 : 0);
    gl.uniform1i(prog.locs.u_funcIdA, specA.functionId);
    gl.uniform2f(prog.locs.u_storageSize, this.width, this.height);
    gl.uniform1i(prog.locs.u_funcIdB, specB.functionId);
    if (term.dimB.type === 'step' || term.dimB.type === 'signum') {
      const [x, y, side] = angularBoundaryRay(specB.center, Math.max(this.dimX, this.dimY));
      gl.uniform4f(prog.locs.u_angularStepsLow, x, y, side, Math.sign(-specB.center));
    } else if (term.dimB.type === 'stairstep') {
      // The eight lattice rays have exact degree coordinates. Classify them
      // with the authored doubles before the shader rounds center and width.
      const value = degrees => stairstepValue(degrees, specB.center, specB.width, specB.amplitude);
      gl.uniform4f(prog.locs.u_angularStepsLow, value(-135), value(-90), value(-45), value(0));
      gl.uniform4f(prog.locs.u_angularStepsHigh, value(45), value(90), value(135), value(180));
    }
    gl.uniform1i(prog.locs.u_forceImagA, specA.forceImag);
    gl.uniform1i(prog.locs.u_forceImagB, specB.forceImag);
    gl.uniform4f(prog.locs.u_paramsA, specA.amplitude, specA.center, specA.width, specA.extra);
    gl.uniform4f(prog.locs.u_paramsB, specB.amplitude, specB.center, specB.width, specB.extra);
    gl.uniform2f(prog.locs.u_auxA, specA.aux0, specA.aux1);
    gl.uniform2f(prog.locs.u_auxB, specB.aux0, specB.aux1);

    this.drawQuad(prog);

    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
    if (phase) this.phaseTailVersion = this.dataVersion;
    return true;
  }

// DANGEROUS ALTERNATIVE CODEPATH: factor thumbnails intentionally display one
// already-generated axis without multiplying by the other. Separate sampling
// kernels avoid generating/uploading a second identity array. They must match
// the full Cartesian/sampled-polar kernel with its other factor set to one.
// Remove these kernels if the main renderer can select one factor at equal cost.
// Continuous polar thumbnails instead call renderContinuousPolar directly.
export function addTermSingleDim(data, mode, targetChannel, dimension) {
    if (!this.isSupported || this.contextLost) return;
    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);

    // Enable Additive Blending
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);

    // Set Color Mask based on target channel
    if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else {
      gl.colorMask(true, false, false, false);
    }

    // Select the appropriate single-dimension shader program
    let prog;
    if (mode === 'polar') {
      prog = (dimension === 'A') ? this.progPolarDimA : this.progPolarDimB;
    } else {
      prog = (dimension === 'A') ? this.progCartesianDimA : this.progCartesianDimB;
    }

    if (!prog) {
      console.warn('WebGLSignalAccumulator: Single-dim shader program missing for mode', mode, 'dimension', dimension);
      return;
    }
    gl.useProgram(prog.handle);

    // Upload single 1D texture (only need one for single-dim rendering)
    this.get1DUploadTexture(data, 0);

    // Uniforms - use u_texA for the single dimension data
    gl.uniform1i(prog.locs.u_texA, 0);
    gl.uniform2f(prog.locs.u_storageSize, this.width, this.height);

    // Pass dimension info for non-square handling
    gl.uniform1f(prog.locs.u_dimX, this.dimX);
    gl.uniform1f(prog.locs.u_dimY, this.dimY);
    gl.uniform1f(prog.locs.u_maxDim, this.width);
    gl.uniform1i(prog.locs.u_zeroCentered, this.zeroCentered ? 1 : 0);
    if (prog.locs.u_yAxisImageMode) {
      gl.uniform1i(prog.locs.u_yAxisImageMode, this.yAxisMode === 'image' ? 1 : 0);
    }

    // Draw
    this.drawQuad(prog);

    // Cleanup
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }

export function addAnalyticTerm(functionType, params, targetChannel) {
  drawAnalyticTerm.call(this, functionType, params, targetChannel, true);
}

export function writeAnalyticTerm(functionType, params, targetChannel) {
  drawAnalyticTerm.call(this, functionType, params, targetChannel, false);
}

function drawAnalyticTerm(functionType, params, targetChannel, additive) {
    if (!this.isSupported || this.contextLost) return;
    // Validate before changing GL state, including callers that already have
    // shader-ready parameters and do not construct a model instance.
    if (functionType === 'linedelta2d' || functionType === 'cross2d' || functionType === 'corral2d') {
      params = thinGeometryShaderParameters(functionType === 'linedelta2d' ? 'line-delta' : functionType === 'cross2d' ? 'cross' : 'corral', params);
    }
    if (functionType === 'multiarm' || functionType === 'cassegrainmultiarm') params = multiArmParameters(params, functionType === 'cassegrainmultiarm', true);
    if (functionType === 'slantedEdge2d') params = slantedEdgeParameters(params, true);
    if (functionType === 'hexcomb2d') params = hexCombParameters(params, true);
    if (functionType === 'siemensStar2d' || functionType === 'spokeTarget2d') {
      params = radialTargetShaderParameters(functionType === 'siemensStar2d' ? 'siemens-star' : 'spoke-target', params, this);
    }
    if (functionType === 'exponentialdecay2d') params = radialExponentialParameters(params, true);
    if (functionType === 'cassegrain') params = cassegrainShaderParameters(params, true);
    if (functionType === 'sector2d') params = sectorShaderParameters(params, true);
    if (functionType === 'ringdelta2d') params = ringDeltaParameters(params, true);
    if (functionType === 'delta2d') params = delta2DParameters(params);
    if (functionType === 'fourierbasis2d') params = fourierBasisParameters(params);
    if (functionType === 'gabor2d') params = gabor2DParameters(params);
    const basisCycles = functionType === 'fourierbasis2d' ? fourierBasisCycles(params)
      : functionType === 'gabor2d' ? fourierBasisCycles({...params, width:params.wavelength}) : null;

    // Check that index textures are available
    if (!this.texXIndices || !this.texYIndices) {
      console.warn('WebGLSignalAccumulator.addAnalyticTerm: Index textures not set. Call setIndexTextures() first.');
      return;
    }

    const gl = this.gl;

    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    // Analytic shaders use a virtual square coordinate domain. Translate its
    // logical region into actual storage, without stretching native rectangles.
    const analyticSize = Math.max(this.width, this.height);
    const region = getSignalTextureRegion(this);
    const offsetX = Math.floor((analyticSize - this.dimX) / 2) - region.x;
    const offsetY = Math.floor((analyticSize - this.dimY) / 2) - region.y;
    gl.viewport(-offsetX, -offsetY, analyticSize, analyticSize);

    // Expression inputs own their channels. Adding even a cleared +0 would
    // change a generated -0. Raw accumulator callers can still sum terms.
    setTermBlending(gl, additive);

    // Set Color Mask based on target channel
    if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else if (targetChannel === 'both') {
      // Complex functions (like Fourier Basis) output to both R and G channels
      gl.colorMask(true, true, false, false);
    } else {
      gl.colorMask(true, false, false, false);
    }

    // Select shader program and set uniforms based on function type
    let prog;
    switch (functionType) {
      case 'cylinder': {
        prog = this.progCylinder;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Cylinder shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_radius, params.radius ?? Math.min(this.dimX, this.dimY) / 4);
        break;
      }
      case 'cassegrain': {
        prog = this.progCassegrain;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Cassegrain shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_outerRadius, params.outerRadius);
        gl.uniform1f(prog.locs.u_innerRadius, params.innerRadius);
        break;
      }
      case 'rectangle': {
        prog = this.progRectangle;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Rectangle shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        setProjectedEdgeUniforms(gl, prog.locs, {
          centerX: params.centerX ?? 0, centerY: params.centerY ?? 0, rotation: params.rotation ?? 0,
          width: params.width ?? this.dimX / 2, height: params.height ?? this.dimY / 2,
        });
        break;
      }
      case 'eaperture': {
        prog = this.progEAperture;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: EAperture shader not available');
          return;
        }
        const p = eApertureParameters(params, true);
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_width, p.width);
        gl.uniform1f(prog.locs.u_height, p.height);
        const direction = rotationDirection(p.rotation);
        gl.uniform1f(prog.locs.u_rotationCos, direction[0]);
        gl.uniform1f(prog.locs.u_rotationSin, direction[1]);
        break;
      }
      case 'gaussian2d': {
        prog = this.progGaussian2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Gaussian2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_sigmaX, params.sigmaX ?? 16);
        gl.uniform1f(prog.locs.u_sigmaY, params.sigmaY ?? 16);
        const direction = rotationDirection(params.rotation ?? 0);
        gl.uniform2f(prog.locs.u_rotationDirection, direction[0], direction[1]);
        break;
      }
      case 'constant2d': {
        prog = this.progConstant2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Constant2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        break;
      }
      case 'complexConstant2d': {
        prog = this.progComplexConstant2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: ComplexConstant2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitudeReal, params.amplitudeReal ?? 1.0);
        gl.uniform1f(prog.locs.u_amplitudeImag, params.amplitudeImag ?? 0.0);
        break;
      }
      case 'delta2d': {
        prog = this.progDelta2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Delta2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        break;
      }
      case 'multiarm': {
        prog = this.progMultiArm;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: MultiArm shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_radius, params.radius ?? 6.0);
        gl.uniform1f(prog.locs.u_spacing, params.spacing ?? 16.0);
        gl.uniform1i(prog.locs.u_numArms, params.numArms ?? 3);
        gl.uniform1i(prog.locs.u_numApertures, params.numApertures ?? 3);
        gl.uniform1f(prog.locs.u_geometryScale, multiArmScale(params));
        setMultiArmDirections(gl, prog, params);
        break;
      }
      case 'cassegrainmultiarm': {
        prog = this.progCassegrainMultiArm;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: CassegrainMultiArm shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_outerRadius, params.outerRadius ?? 6.0);
        gl.uniform1f(prog.locs.u_innerRadius, params.innerRadius ?? 3.0);
        gl.uniform1f(prog.locs.u_spacing, params.spacing ?? 16.0);
        gl.uniform1i(prog.locs.u_numArms, params.numArms ?? 3);
        gl.uniform1i(prog.locs.u_numApertures, params.numApertures ?? 3);
        gl.uniform1f(prog.locs.u_geometryScale, multiArmScale(params));
        setMultiArmDirections(gl, prog, params);
        break;
      }
      case 'fabryPerot2d':
      case 'newtonRings2d':
      case 'twoBeam2d': {
        const [prepare,program]=functionType==='newtonRings2d'?[newtonRingsUniforms,this.progNewtonRings]
          :functionType==='fabryPerot2d'?[fabryPerotUniforms,this.progFabryPerot]:[twoBeamUniforms,this.progTwoBeam];
        const uniforms=prepare(params);
        prog=program;
        if(!prog)throw new Error('Interference shader unavailable');
        gl.useProgram(prog.handle);
        for(const [name,value] of Object.entries(uniforms)) {
          if(name.startsWith('u_cycles_'))gl.uniform2ui(prog.locs[name],...value);
          else gl.uniform1f(prog.locs[name],value);
        }
        break;
      }
      case 'usafTarget2d': {
        const p=usafTargetParameters(params,this.dimX,this.dimY,true);
        prog=this.progUsafTarget;
        if(!prog)throw new Error('USAF-style target shader unavailable');
        gl.useProgram(prog.handle);
        gl.uniform1i(prog.locs.u_groups,p.groups);
        gl.uniform1f(prog.locs.u_startWidth,p.startBarWidth);
        gl.uniform1f(prog.locs.u_contrast,p.contrast);
        break;
      }
      case 'slantedEdge2d': {
        prog = this.progSlantedEdge;
        if (!prog) throw new Error('Slanted Edge shader unavailable.');
        const [c,s] = slantedEdgeDirection(params);
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_centerX, params.centerX);
        gl.uniform1f(prog.locs.u_centerY, params.centerY);
        gl.uniform1f(prog.locs.u_cos, c);
        gl.uniform1f(prog.locs.u_sin, s);
        gl.uniform1f(prog.locs.u_contrast, params.contrast);
        gl.uniform1f(prog.locs.u_edge, params.edgePosition);
        gl.uniform1f(prog.locs.u_sigma, params.sigma);
        break;
      }
      case 'gradient2d': {
        const p = gradient2DParameters(params);
        prog = this.progGradient2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: Gradient2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_minAmplitude, p.minAmplitude);
        gl.uniform1f(prog.locs.u_maxAmplitude, p.maxAmplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_width, p.width);
        const direction = rotationDirection(p.rotation);
        gl.uniform2f(prog.locs.u_rotationDirection, direction[0], direction[1]);
        break;
      }
      case 'fourierbasis2d': {
        // Complex 2D sinusoid - outputs to BOTH real (R) and imaginary (G) channels
        // Caller should use targetChannel='both' for proper colorMask
        prog = this.progFourierBasis2D;
        if (!prog) {
          console.warn('WebGLSignalAccumulator: FourierBasis2D shader not available');
          return;
        }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        setCycleUniforms(gl, prog.locs, basisCycles);
        break;
      }
      case 'somb2d':
      case 'j0bessel2d': {
        const somb = functionType === 'somb2d';
        prog = somb ? this.progSomb : this.progJ0Bessel;
        if (!prog) { console.warn('WebGLSignalAccumulator: radial Bessel shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        const uniforms = radialBesselUniforms(params, somb);
        for (const name in uniforms) gl.uniform1f(prog.locs[name], uniforms[name]);
        break;
      }
      case 'ctri2d': {
        prog = this.progCtri;
        if (!prog) { console.warn('WebGLSignalAccumulator: CTRI shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_scale, params.scale ?? Math.min(this.dimX, this.dimY) / 2);
        break;
      }
      case 'ringdelta2d': {
        prog = this.progRingDelta;
        if (!prog) { console.warn('WebGLSignalAccumulator: RingDelta shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_radius, params.radius);
        gl.uniform1f(prog.locs.u_thickness, params.thickness ?? 1.0);
        gl.uniform1i(prog.locs.u_smoothEdge, (params.smoothEdge ?? true) ? 1 : 0);
        break;
      }
      case 'siemensStar2d':
      case 'spokeTarget2d': {
        prog = this.progRadialTarget;
        gl.useProgram(prog.handle);
        for (const name of ['centerX', 'centerY', 'diameter', 'spokeCount', 'contrast']) gl.uniform1f(prog.locs[`u_${name}`], params[name]);
        gl.uniform1i(prog.locs.u_hard, functionType === 'siemensStar2d' ? 1 : 0);
        break;
      }
      case 'sector2d': {
        prog = this.progSector;
        if (!prog) { console.warn('WebGLSignalAccumulator: Sector shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_radius, params.radius ?? Math.min(this.dimX, this.dimY) / 4);
        const direction = rotationDirection(params.centerAngle);
        gl.uniform2f(prog.locs.u_centerDirection, direction[0], direction[1]);
        gl.uniform1f(prog.locs.u_halfAngularWidth, params.halfAngularWidth ?? Math.PI / 4);
        break;
      }
      case 'radialdelta2d': {
        const p=radialDeltaParameters(params,true);
        prog = this.progRadialDelta;
        if (!prog) { console.warn('WebGLSignalAccumulator: RadialDelta shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1i(prog.locs.u_numSpokes, p.numSpokes);
        gl.uniform1f(prog.locs.u_rotation, p.rotation % (2*Math.PI));
        gl.uniform1f(prog.locs.u_radius, p.radius);
        gl.uniform1f(prog.locs.u_thickness, p.thickness);
        gl.uniform1i(prog.locs.u_smoothEdge, p.smoothEdge ? 1 : 0);
        break;
      }
      case 'spiral2d': {
        const p = spiralParameters(params, true);
        prog = this.progSpiral;
        if (!prog) throw new Error('WebGLSignalAccumulator: Spiral shader not available');
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1i(prog.locs.u_numArms, p.numArms);
        gl.uniform1f(prog.locs.u_windingRate, p.windingRate);
        gl.uniform1f(prog.locs.u_rotation, p.rotation % (2*Math.PI));
        gl.uniform1f(prog.locs.u_referenceRadius, p.referenceRadius);
        gl.uniform1f(prog.locs.u_thickness, p.thickness);
        gl.uniform1i(prog.locs.u_smoothEdge, (p.smoothEdge) ? 1 : 0);
        break;
      }
      // ──── Delta function shaders (thin-line impulse functions) ────────────
      case 'linedelta2d':
      case 'cross2d':
      case 'corral2d': {
        const type = functionType === 'linedelta2d' ? 'line-delta' : functionType === 'cross2d' ? 'cross' : 'corral';
        const p = params;
        prog = type === 'line-delta' ? this.progLineDelta : type === 'cross' ? this.progCross : this.progCorral;
        if (!prog) throw new Error(`WebGLSignalAccumulator: ${type} shader unavailable`);
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1i(prog.locs.u_smoothEdge, p.smoothEdge ? 1 : 0);
        setProjectedEdgeUniforms(gl, prog.locs, p);
        break;
      }
      case 'angularfunction2d': {
        const p = angularFunctionParameters(params, true);
        prog = this.progAngularFunction;
        if (!prog) { console.warn('WebGLSignalAccumulator: AngularFunction shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_radius, p.radius);
        gl.uniform1i(prog.locs.u_angularMode, p.angularMode);
        gl.uniform1f(prog.locs.u_phase, p.phase % (2 * Math.PI));
        break;
      }
      case 'exponentialdecay2d': {
        prog = this.progExponentialDecay;
        if (!prog) { console.warn('WebGLSignalAccumulator: ExponentialDecay shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_decayLength, params.decayLength);
        break;
      }
      case 'zernike2d': {
        prog = this.progZernike;
        if (!prog) { console.warn('WebGLSignalAccumulator: Zernike shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_radius, params.radius ?? Math.min(this.dimX, this.dimY) / 2);
        gl.uniform1i(prog.locs.u_radialOrder, params.radialOrder ?? 2);
        gl.uniform1i(prog.locs.u_azimuthalOrder, params.azimuthalOrder ?? 0);
        break;
      }
      case 'gabor2d': {
        prog = this.progGabor2D;
        if (!prog) { console.warn('WebGLSignalAccumulator: Gabor2D shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_sigmaX, params.sigmaX);
        gl.uniform1f(prog.locs.u_sigmaY, params.sigmaY);
        setCycleUniforms(gl, prog.locs, basisCycles);
        const direction = rotationDirection(params.rotation);
        gl.uniform2f(prog.locs.u_rotationDirection, direction[0], direction[1]);
        break;
      }
      case 'chirp2d':
      case 'chirpsine2d':
      case 'chirpcosine2d': {
        prog = functionType === 'chirp2d' ? this.progChirp2D
          : functionType === 'chirpsine2d' ? this.progChirpSine : this.progChirpCosine;
        if (!prog) { console.warn('WebGLSignalAccumulator: native chirp shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1);
        setChirp2DPhaseUniforms(gl,prog.locs,params);
        break;
      }
      case 'staircase2d': {
        const p=staircaseParameters(params,true),direction=rotationDirection(p.rotation);
        prog = this.progStaircase;
        if (!prog) { console.warn('WebGLSignalAccumulator: Staircase shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_width, p.width);
        gl.uniform1f(prog.locs.u_height, p.height);
        gl.uniform1f(prog.locs.u_rotationCos, direction[0]);
        gl.uniform1f(prog.locs.u_rotationSin, direction[1]);
        gl.uniform1i(prog.locs.u_mode, p.mode);
        break;
      }
      case 'hexcomb2d': {
        prog = this.progHexComb;
        if (!prog) { console.warn('WebGLSignalAccumulator: HexComb shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
        gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
        gl.uniform1f(prog.locs.u_centerY, params.centerY ?? 0);
        gl.uniform1f(prog.locs.u_spacing, params.spacing ?? 16.0);
        const direction = rotationDirection(params.rotation);
        gl.uniform2f(prog.locs.u_rotationDirection, direction[0], direction[1]);
        gl.uniform1f(prog.locs.u_thickness, params.thickness ?? 1.0);
        gl.uniform1i(prog.locs.u_smoothEdge, (params.smoothEdge ?? true) ? 1 : 0);
        break;
      }
      case 'barChart2d': {
        prog = this.progBarChart;
        if (!prog) { console.warn('WebGLSignalAccumulator: BarChart shader not available'); return; }
        const p=barChartParameters(params,true),totalWidth=barChartWidth(p);
        const direction=rotationDirection(p.rotation);
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_barWidth, p.barWidth);
        gl.uniform1f(prog.locs.u_numGroups, p.numGroups);
        gl.uniform1f(prog.locs.u_totalWidth, totalWidth);
        gl.uniform1f(prog.locs.u_height, p.height);
        gl.uniform1f(prog.locs.u_numBars, p.numBars);
        gl.uniform1f(prog.locs.u_rotationCos, direction[0]);
        gl.uniform1f(prog.locs.u_rotationSin, direction[1]);
        break;
      }
      case 'stepWedge2d': {
        const p = stepWedgeParameters(params);
        const direction = rotationDirection(p.rotation);
        prog = this.progStepWedge;
        if (!prog) { console.warn('WebGLSignalAccumulator: StepWedge shader not available'); return; }
        gl.useProgram(prog.handle);
        gl.uniform1f(prog.locs.u_amplitude, p.amplitude);
        gl.uniform1f(prog.locs.u_centerX, p.centerX);
        gl.uniform1f(prog.locs.u_centerY, p.centerY);
        gl.uniform1f(prog.locs.u_width, p.width);
        gl.uniform1f(prog.locs.u_height, p.height);
        gl.uniform1f(prog.locs.u_numSteps, p.numSteps);
        gl.uniform2f(prog.locs.u_rotationDirection, direction[0], direction[1]);
        break;
      }
      default:
        // Check if it's an image type that needs texture-based rendering
        if (functionType === 'image') {
          prog = this.progImage;
          if (!prog) {
            console.warn('WebGLSignalAccumulator: Image shader not available');
            return;
          }
          if (!this._imageTexture) {
            console.warn('WebGLSignalAccumulator: No image texture uploaded. Call uploadImageTexture() first.');
            gl.disable(gl.BLEND);
            gl.colorMask(true, true, true, true);
            return;
          }
          gl.useProgram(prog.handle);
          gl.uniform1f(prog.locs.u_amplitude, params.amplitude ?? 1.0);
          gl.uniform1f(prog.locs.u_centerX, params.centerX ?? 0);
          // The image stays upright in either coordinate convention. Only the
          // translation direction changes: mathematical positive Y moves up.
          const imageOffsetY = (params.centerY ?? 0) * (this.yAxisMode === 'image' ? 1 : -1);
          gl.uniform1f(prog.locs.u_centerY, imageOffsetY);
          gl.uniform1f(prog.locs.u_imgW, this._imageTextureW ?? this.dimX);
          gl.uniform1f(prog.locs.u_imgH, this._imageTextureH ?? this.dimY);

          // Bind image texture to texture unit 2 (units 0,1 used by index textures)
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, this._imageTexture);
          gl.uniform1i(prog.locs.u_imageTex, 2);
          break;
        }
        // Check if it's a noise type that needs CPU-generated texture
        // All noise types use the same shader (linear transform of base samples)
        if (functionType === 'gaussiannoise2d' ||
            functionType === 'uniformnoise2d' ||
            functionType === 'poissonnoise2d' ||
            functionType === 'rayleighnoise2d' ||
            functionType === 'lorentznoise2d' ||
            functionType === 'exponentialnoise2d' ||
            functionType === 'saltpeppernoise2d' ||
            functionType === 'binomialnoise2d' ||
            functionType === 'randomphasenoise2d' ||
            functionType === 'poissonprocess2d') {
          prog = this.progGaussianNoise2D;
          if (!prog) {
            console.warn(`WebGLSignalAccumulator: Noise2D shader not available for ${functionType}`);
            return;
          }
          if (!this._noiseTexture) {
            console.warn('WebGLSignalAccumulator: No noise texture uploaded. Call uploadNoiseTexture() first.');
            gl.disable(gl.BLEND);
            gl.colorMask(true, true, true, true);
            return;
          }
          gl.useProgram(prog.handle);
          gl.uniform1f(prog.locs.u_stdDev, params.stdDev ?? 1.0);
          gl.uniform1f(prog.locs.u_mean, params.mean ?? 0.0);

          // Bind noise texture to texture unit 2 (units 0,1 used by index textures)
          gl.activeTexture(gl.TEXTURE2);
          gl.bindTexture(gl.TEXTURE_2D, this._noiseTexture);
          gl.uniform1i(prog.locs.u_baseSamples, 2);
          break;
        }
        console.warn(`WebGLSignalAccumulator: Unknown analytic function type: ${functionType}`);
        gl.disable(gl.BLEND);
        gl.colorMask(true, true, true, true);
        return;
    }

    // Pass dimension info (common to all analytic functions)
    gl.uniform1f(prog.locs.u_dimX, this.dimX);
    gl.uniform1f(prog.locs.u_dimY, this.dimY);
    gl.uniform1f(prog.locs.u_maxDim, analyticSize);

    // Bind pre-computed index textures
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, this.texXIndices);
    gl.uniform1i(prog.locs.u_texXIndices, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, this.texYIndices);
    gl.uniform1i(prog.locs.u_texYIndices, 1);

    // Draw
    this.drawQuad(prog);

    // Cleanup
    gl.disable(gl.BLEND);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }

// The upload consumes the scratch before the next factor can reuse it.
function phaseRemainder(acc, data) {
  if (acc._uploadScalar?.length !== data.length) acc._uploadScalar = new Float32Array(data.length);
  for (let i = 0; i < data.length; i++) acc._uploadScalar[i] = data[i] - Math.fround(data[i]);
  return acc._uploadScalar;
}

export function addAccurate2D(dataA, dataB, targetChannel = 'real') {
    if (!this.isSupported || this.contextLost) return;
    if (!dataA || !dataB) return;
    if (dataA.length !== dataB.length) {
      console.warn('addAccurate2D: dataA and dataB must have same length');
      return;
    }

    const gl = this.gl;
    const region = getSignalTextureRegion(this);
    const expectedSize = region.width * region.height;

    if (dataA.length !== expectedSize) {
      console.warn(`addAccurate2D: data size ${dataA.length} doesn't match accumulator ${expectedSize}`);
      return;
    }

    // The existing high-precision polar evaluator supplies two screen-order
    // arrays. Keep the low radians in G through the GPU multiplication.
    const phase = targetChannel === 'phase';
    const upload = (values, unit) => phase
      ? this.create2DTextureComplex(values, phaseRemainder(this, values), region.width, region.height, unit)
      : this.create2DTexture(values, region.width, region.height, unit);
    const texA = upload(dataA, 0);
    const texB = upload(dataB, 1);

    // Set up color mask for target channel
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(region.x, region.y, region.width, region.height);
    gl.disable(gl.BLEND); // We're replacing, not accumulating

    if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else {
      gl.colorMask(true, true, true, true);
    }

    // Use combine shader with MULTIPLY operation
    const MULTIPLY = 4;
    gl.useProgram(this.progCombine.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.uniform1i(this.progCombine.locs.u_texA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(this.progCombine.locs.u_texB, 1);

    gl.uniform1i(this.progCombine.locs.u_operation, MULTIPLY);
    gl.uniform1i(this.progCombine.locs.u_phaseOperands, phase ? 1 | 2 | 4 : 0);
    // Scalar textures store values in R; broadcast before routing to G via colorMask.
    gl.uniform1i(this.progCombine.locs.u_scalarOutput, 1);
    setPointwiseRegions2D(gl, this.progCombine, this, this);

    this.drawQuad(this.progCombine);

    // Cleanup
    gl.deleteTexture(texA);
    gl.deleteTexture(texB);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
    if (phase) this.phaseTailVersion = this.dataVersion;
  }

export function addFull2D(data, targetChannel = 'real', region = null) {
    if (!this.isSupported || this.contextLost) return;
    if (!data) return;

    const gl = this.gl;
    const { x = 0, y = 0, width = this.width, height = this.height } = region ?? {};
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 ||
        width < 1 || height < 1 || x + width > this.width || y + height > this.height) {
      throw new RangeError('Upload region must fit within the accumulator texture.');
    }
    const expectedSize = width * height;

    if (data.length !== expectedSize) {
      console.warn(`addFull2D: data size ${data.length} doesn't match accumulator ${expectedSize}`);
      return;
    }

    // Upload the array as a 2D texture (R32F - single channel, data in R)
    if (targetChannel === 'phase') {
      this.addFull2D(data, 'real', region);
      this.addFull2D(phaseRemainder(this, data), 'imag', region);
      this.phaseTailVersion = this.dataVersion;
      return;
    }
    const tex = this.getScalarUploadTexture(data, width, height);

    // Set up color mask for target channel
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(x, y, width, height);
    gl.disable(gl.BLEND); // We're replacing, not accumulating

    if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else {
      gl.colorMask(true, true, true, true);
    }

    // Screen row zero belongs at the top. VS_QUAD flips the texture
    // once, and FS_COPY_CHANNEL broadcasts R for the selected write mask.
    gl.useProgram(this.progUploadChannel.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.progUploadChannel.locs.u_source, 0);

    this.drawQuad(this.progUploadChannel);

    // Private upload storage is reused; orientation belongs to the draw shader.
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }

export function addFull2DGpuOrder(data, targetChannel = 'real', region = null) {
    if (!this.isSupported || this.contextLost) return;
    if (!data) return;

    const gl = this.gl;
    const { x = 0, y = 0, width = this.width, height = this.height } = region ?? {};
    if (![x, y, width, height].every(Number.isInteger) || x < 0 || y < 0 ||
        width < 1 || height < 1 || x + width > this.width || y + height > this.height) {
      throw new RangeError('Upload region must fit within the accumulator texture.');
    }
    const expectedSize = width * height;

    if (data.length !== expectedSize) {
      console.warn(`addFull2DGpuOrder: data size ${data.length} doesn't match accumulator ${expectedSize}`);
      return;
    }

    // A saved phase can have more precision than one R32F upload. Reuse
    // the high-part staging buffer after WebGL has consumed it.
    if (targetChannel === 'phaseTail') {
      data = phaseRemainder(this, data);
    }
    // Upload the array as a 2D texture (R32F - single channel, data in R)
    const tex = this.getScalarUploadTexture(data, width, height);

    // Set up color mask for target channel
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(x, y, width, height);
    gl.disable(gl.BLEND); // We're replacing, not accumulating

    if (targetChannel === 'real') {
      gl.colorMask(true, false, false, false);
    } else if (targetChannel === 'imag') {
      gl.colorMask(false, true, false, false);
    } else if (targetChannel === 'phaseTail') {
      gl.colorMask(false, false, true, false);
    } else {
      gl.colorMask(true, true, true, true);
    }

    // Use progCopyChannel (VS_QUAD_PASSTHROUGH + FS_COPY_CHANNEL) for GPU-order data.
    // VS_QUAD_PASSTHROUGH does NOT flip Y, since the data is already in GPU native order.
    gl.useProgram(this.progCopyChannel.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.progCopyChannel.locs.u_source, 0);

    this.drawQuad(this.progCopyChannel);

    // Reuse until the upload shape changes or the accumulator is disposed.
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
    if (targetChannel === 'phaseTail') this.packedPhaseTailVersion = this.dataVersion;
  }

export function addFull2DComplex(realData, imagData) {
    if (!this.isSupported || this.contextLost) return;
    if (!realData || !imagData) return;

    const gl = this.gl;
    const expectedSize = this.width * this.height;

    if (realData.length !== expectedSize || imagData.length !== expectedSize) {
      console.warn(`addFull2DComplex: data size doesn't match accumulator ${expectedSize}`);
      return;
    }

    // Upload both channels as a single RG texture
    const tex = this.create2DTextureComplex(realData, imagData, this.width, this.height, 0);

    // Set up framebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(0, 0, this.width, this.height);
    gl.disable(gl.BLEND); // We're replacing, not accumulating

    // Write to both R (real) and G (imag) channels
    gl.colorMask(true, true, false, false);

    // Use complex combine shader with COPY operation (operation 0)
    const COPY = 0;
    gl.useProgram(this.progCombineComplex.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.progCombineComplex.locs.u_texA, 0);

    // texB is required by shader but not used for COPY - bind same texture
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.uniform1i(this.progCombineComplex.locs.u_texB, 1);

    gl.uniform1i(this.progCombineComplex.locs.u_operation, COPY);
    setPointwiseRegions2D(gl, this.progCombineComplex, this, this);

    this.drawQuad(this.progCombineComplex);

    // Cleanup
    gl.deleteTexture(tex);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }

export function addAccurate2DComplex(Ar, Ai, Br, Bi) {
    if (!this.isSupported || this.contextLost) return;
    if (!Ar || !Ai || !Br || !Bi) return;
    if (Ar.length !== Ai.length || Ar.length !== Br.length || Ar.length !== Bi.length) {
      console.warn('addAccurate2DComplex: all arrays must have same length');
      return;
    }

    const gl = this.gl;
    const region = getSignalTextureRegion(this);
    const expectedSize = region.width * region.height;

    if (Ar.length !== expectedSize) {
      console.warn(`addAccurate2DComplex: data size ${Ar.length} doesn't match accumulator ${expectedSize}`);
      return;
    }

    // Upload as 2-channel (RG) textures: R=real, G=imag
    const texA = this.create2DTextureComplex(Ar, Ai, region.width, region.height, 0);
    const texB = this.create2DTextureComplex(Br, Bi, region.width, region.height, 1);

    // Set up framebuffer
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo);
    gl.viewport(region.x, region.y, region.width, region.height);
    gl.disable(gl.BLEND); // We're replacing, not accumulating

    // Write to both R (real) and G (imag) channels
    gl.colorMask(true, true, false, false);

    // Use complex combine shader with MULTIPLY operation
    const MULTIPLY = 4;
    gl.useProgram(this.progCombineComplex.handle);

    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, texA);
    gl.uniform1i(this.progCombineComplex.locs.u_texA, 0);

    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, texB);
    gl.uniform1i(this.progCombineComplex.locs.u_texB, 1);

    gl.uniform1i(this.progCombineComplex.locs.u_operation, MULTIPLY);
    setPointwiseRegions2D(gl, this.progCombineComplex, this, this);

    this.drawQuad(this.progCombineComplex);

    // Cleanup
    gl.deleteTexture(texA);
    gl.deleteTexture(texB);
    gl.colorMask(true, true, true, true);
    this.dataVersion++;
  }
