/**
 * 2D Operations Index - Entry point for all 2D signal operations
 *
 * These operations work on 2D signals using GPU shaders and/or OpenCV WASM.
 * Unlike 1D operations which work on Float64Array CPU data,
 * 2D operations work with WebGLSignalAccumulator for GPU-based processing
 * and can optionally execute on the CPU via OpenCV for domain batching.
 *
 * Operation Interface:
 * - Each operation is a class with static metadata
 * - Operations have an execute() method that takes WebGLSignalAccumulators
 * - Operations may have an executeOpenCV() method for CPU-based execution
 * - Operations have a static getDomain() returning their execution domain
 */

/**
 * Execution domain constants for domain-aware batching.
 * Operations declare which domain they can execute in.
 */
export const DOMAIN = {
  GPU: 'gpu',         // GPU shader only (e.g., if no OpenCV fallback exists)
  OPENCV: 'opencv',   // OpenCV/WASM only (FFT-based ops)
  WASM: 'wasm',       // Specialized WASM only (e.g., SNAPHU)
  EITHER: 'either',   // Can run in GPU or OpenCV (dual-domain)
};

// Import 2D operations
import { Clip2DOp } from './unary/Clip2DOp.js';
import { runUnaryOpenCV, runBinaryOpenCV, writeOpenCVResult } from './opencvExecuteBridge.js';
import { unaryPhysicalGrid, binaryPhysicalGrid, binaryCoordinateAxes } from './physicalGrid.js';
import { FFT2DOp } from './unary/FFT2DOp.js';
import { IFFT2DOp } from './unary/IFFT2DOp.js';
import { Autocorrelate2DOp } from './unary/Autocorrelate2DOp.js';
import { Magnitude2DOp } from './unary/Magnitude2DOp.js';
import { Phase2DOp } from './unary/Phase2DOp.js';
import { Conjugate2DOp } from './unary/Conjugate2DOp.js';
import { RealPart2DOp } from './unary/RealPart2DOp.js';
import { ImagPart2DOp } from './unary/ImagPart2DOp.js';
import { Decibel2DOp } from './unary/Decibel2DOp.js';
import { Negate2DOp } from './unary/Negate2DOp.js';
import { Abs2DOp } from './unary/Abs2DOp.js';
import { Scale2DOp } from './unary/Scale2DOp.js';
import { Log2DOp } from './unary/Log2DOp.js';
import { Exp2DOp } from './unary/Exp2DOp.js';
import { Sqrt2DOp } from './unary/Sqrt2DOp.js';
import { Square2DOp } from './unary/Square2DOp.js';
import { Quantize2DOp } from './unary/Quantize2DOp.js';
import { Threshold2DOp } from './unary/Threshold2DOp.js';
import { Power2DOp } from './unary/Power2DOp.js';
import { FFTShift2DOp } from './unary/FFTShift2DOp.js';
import { FlipH2DOp, FlipV2DOp } from './unary/Flip2DOp.js';
import { Rotate902DOp } from './unary/Rotate902DOp.js';
import { Transpose2DOp } from './unary/Transpose2DOp.js';
import { SquaredMagnitude2DOp } from './unary/SquaredMagnitude2DOp.js';
import { Reverse2DOp } from './unary/Reverse2DOp.js';
import { Signum2DOp } from './unary/Signum2DOp.js';
import { PowerSpectrum2DOp } from './unary/PowerSpectrum2DOp.js';
import { Normalize2DOp } from './unary/Normalize2DOp.js';
import { Lowpass2DOp, Highpass2DOp, Bandpass2DOp } from './unary/FrequencyFilter2DOp.js';
import { Complement2DOp } from './unary/Complement2DOp.js';
import { Shift2DOp } from './unary/Shift2DOp.js';
import { Derivative2DOp } from './unary/Derivative2DOp.js';
import { Cepstrum2DOp } from './unary/Cepstrum2DOp.js';
import { Hilbert2DOp } from './unary/Hilbert2DOp.js';
import { Hartley2DOp } from './unary/Hartley2DOp.js';
import { WalshHadamard2DOp } from './unary/WalshHadamard2DOp.js';
import { Integral2DOp } from './unary/Integral2DOp.js';
import { Rotate2DOp } from './unary/Rotate2DOp.js';
import { AffineTransform2DOp } from './unary/AffineTransform2DOp.js';
import { Resize2DOp } from './unary/Resize2DOp.js';
import { Radon2DOp } from './unary/Radon2DOp.js';
import { Backprojection2DOp } from './unary/Backprojection2DOp.js';
import { MatrixProperties2DOp, RowReduction2DOp, MatrixInverse2DOp, Pseudoinverse2DOp, MatrixProjector2DOp, Eigenpairs2DOp } from './unary/MatrixAlgebra2D.js';
import { MatrixTranspose2DOp } from './unary/MatrixTranspose2DOp.js';
import { HologramEncoder2DOp } from './unary/HologramEncoder2DOp.js';
import { PhaseDetourHologram2DOp } from './unary/PhaseDetourHologram2DOp.js';
import { LogDisplay2DOp } from './unary/LogDisplay2DOp.js';
import { Propagate2DOp } from './unary/Propagate2DOp.js';
import { PsfOtfMtf2DOp } from './unary/PsfOtfMtf2DOp.js';
import { FourF2DOp } from './unary/FourF2DOp.js';
import { DetectorSample2DOp } from './unary/DetectorSample2DOp.js';
import { DetectorNps2DOp } from './unary/DetectorNps2DOp.js';
import { PartialCoherence2DOp } from './unary/PartialCoherence2DOp.js';
import { PolychromaticPsf2DOp } from './unary/PolychromaticPsf2DOp.js';
import { Image2DOp } from './unary/Image2DOp.js';
import { Deconvolve2DOp } from './unary/Deconvolve2DOp.js';
import { RadialAverage2DOp } from './unary/RadialAverage2DOp.js';
import { PhaseRetrieval2DOp } from './unary/PhaseRetrieval2DOp.js';
import { ShackHartmann2DOp } from './unary/ShackHartmann2DOp.js';
import { Invert2DOp } from './unary/Invert2DOp.js';
import { Offset2DOp } from './unary/Offset2DOp.js';
import { SubtractMean2DOp } from './unary/SubtractMean2DOp.js';
import { Add2DOp } from './binary/Add2DOp.js';
import { Subtract2DOp } from './binary/Subtract2DOp.js';
import { Multiply2DOp } from './binary/Multiply2DOp.js';
import { MatrixProduct2DOp } from './binary/MatrixProduct2DOp.js';
import { Divide2DOp } from './binary/Divide2DOp.js';
import { Convolve2DOp } from './binary/Convolve2DOp.js';
import { Correlate2DOp } from './binary/Correlate2DOp.js';
import { UnwrapCoherence2DOp } from './binary/UnwrapCoherence2DOp.js';
import { DetectorDqe2DOp } from './binary/DetectorDqe2DOp.js';

/**
 * Registry of all unary 2D operations
 */
export const UNARY_OPERATIONS_2D = {
  'clip': Clip2DOp,
  'fft': FFT2DOp,
  'ifft': IFFT2DOp,
  'autocorrelate': Autocorrelate2DOp,
  'magnitude': Magnitude2DOp,
  'phase': Phase2DOp,
  'conjugate': Conjugate2DOp,
  'real': RealPart2DOp,
  'imag': ImagPart2DOp,
  'decibels': Decibel2DOp,
  'negate': Negate2DOp,
  'abs': Abs2DOp,
  'scale': Scale2DOp,
  'log': Log2DOp,
  'exp': Exp2DOp,
  'sqrt': Sqrt2DOp,
  'square': Square2DOp,
  quantize: Quantize2DOp,
  'threshold': Threshold2DOp,
  'power': Power2DOp,
  'fftshift': FFTShift2DOp,
  'fliph': FlipH2DOp,
  'flipv': FlipV2DOp,
  'rotate90': Rotate902DOp,
  'transpose': Transpose2DOp,
  'squaredMagnitude': SquaredMagnitude2DOp,
  'reverse': Reverse2DOp,
  'sgn': Signum2DOp,
  'powerSpectrum': PowerSpectrum2DOp,
  'normalize': Normalize2DOp,
  'lowpass': Lowpass2DOp,
  'highpass': Highpass2DOp,
  'bandpass': Bandpass2DOp,
  'complement': Complement2DOp,
  'shift': Shift2DOp,
  'derivative': Derivative2DOp,
  'cepstrum': Cepstrum2DOp,
  'hilbert': Hilbert2DOp,
  'hartley': Hartley2DOp,
  'walsh-hadamard': WalshHadamard2DOp,
  'integral': Integral2DOp,
  'rotate': Rotate2DOp,
  'affineTransform': AffineTransform2DOp,
  'resize': Resize2DOp,
  'radon': Radon2DOp,
  'backprojection': Backprojection2DOp,
  'hologramEncoder': HologramEncoder2DOp,
  'phaseDetour': PhaseDetourHologram2DOp,
  'log-display': LogDisplay2DOp,
  'propagate-2d': Propagate2DOp,
  'psf-otf-mtf': PsfOtfMtf2DOp,
  'four-f': FourF2DOp,
  'detector-sample': DetectorSample2DOp,
  'detector-nps': DetectorNps2DOp,
  'partial-coherence': PartialCoherence2DOp,
  'polychromatic-psf': PolychromaticPsf2DOp,
  'image-2d': Image2DOp,
  'deconvolve-2d': Deconvolve2DOp,
  'radial-average-2d': RadialAverage2DOp,
  'phase-retrieval-2d': PhaseRetrieval2DOp,
  'shack-hartmann-2d': ShackHartmann2DOp,
  'invert': Invert2DOp,
  'matrix-properties': MatrixProperties2DOp,
  'row-reduction': RowReduction2DOp,
  'matrix-inverse': MatrixInverse2DOp,
  'matrix-transpose': MatrixTranspose2DOp,
  pseudoinverse: Pseudoinverse2DOp,
  'matrix-projector': MatrixProjector2DOp,
  'eigenpairs': Eigenpairs2DOp,
  'offset': Offset2DOp,
  'subtractMean': SubtractMean2DOp,
};

/**
 * Registry of all binary 2D operations
 */
export const BINARY_OPERATIONS_2D = {
  'add': Add2DOp,
  'subtract': Subtract2DOp,
  'multiply': Multiply2DOp,
  'matrix-product': MatrixProduct2DOp,
  'divide': Divide2DOp,
  'convolve': Convolve2DOp,
  'correlate': Correlate2DOp,
  'detector-dqe': DetectorDqe2DOp,
  'unwrap-coherence': UnwrapCoherence2DOp,
};

/**
 * Get an operation class by type and ID
 * @param {'unary'|'binary'} type - Operation type
 * @param {string} operationId - Operation ID
 * @returns {Function} Operation class
 */
export function getOperationClass2D(type, operationId) {
  const registry = type === 'unary' ? UNARY_OPERATIONS_2D : BINARY_OPERATIONS_2D;
  const OpClass = registry[operationId];
  if (!OpClass) {
    throw new Error(`Unknown 2D ${type} operation: ${operationId}`);
  }
  return OpClass;
}

/**
 * Get metadata for an operation (for documentation/UI)
 * @param {'unary'|'binary'} type - Operation type
 * @param {string} operationId - Operation ID
 * @returns {Object} Operation metadata
 */
export function getOperationMetadata2D(type, operationId) {
  const OpClass = getOperationClass2D(type, operationId);
  return OpClass.getMetadata ? OpClass.getMetadata() : {
    id: operationId,
    name: operationId,
    description: '',
    parameters: [],
  };
}

/**
 * Get the execution domain for a 2D operation
 * @param {string} operationId - Operation ID
 * @returns {string} Domain constant (DOMAIN.GPU, DOMAIN.OPENCV, DOMAIN.EITHER, etc.)
 */
export function getOperationDomain2D(operationId) {
  const OpClass = UNARY_OPERATIONS_2D[operationId] || BINARY_OPERATIONS_2D[operationId];
  if (!OpClass) return DOMAIN.EITHER; // Unknown ops default to EITHER
  return OpClass.getDomain ? OpClass.getDomain() : DOMAIN.EITHER;
}

/**
 * Execute a 2D unary operation on GPU
 *
 * @param {string} operationId - Operation ID (e.g., 'clip')
 * @param {Object} params - Operation parameters
 * @param {WebGLSignalAccumulator} inputAcc - Input accumulator with signal data
 * @param {WebGLSignalAccumulator} outputAcc - Output accumulator to write result
 * @returns {boolean} True if successful
 */
export function executeUnary2D(operationId, params, inputAcc, outputAcc, suspendForBackend = false, yAxisMode, workerResult, inputAxes, metadata) {
  const OpClass = UNARY_OPERATIONS_2D[operationId];
  if (!OpClass) {
    throw new Error(`Unknown 2D unary operation: ${operationId}`);
  }
  let success;
  if (workerResult) {
    success = writeOpenCVResult(outputAcc, workerResult, metadata);
  } else {
    const op = new OpClass(params);
    success = typeof op.execute !== 'function' && typeof op.executeOpenCV === 'function'
      ? runUnaryOpenCV(op, inputAcc, outputAcc, yAxisMode, metadata)
      : op.execute(inputAcc, outputAcc, suspendForBackend, yAxisMode, inputAxes, metadata);
  }
  if (success) {
    outputAcc.spatialGrid = unaryPhysicalGrid(operationId, inputAcc.spatialGrid, outputAcc.spatialGrid,
      params, inputAcc.dimX || inputAcc.width, inputAcc.dimY || inputAcc.height);
  }
  return success;
}

/**
 * Execute a 2D binary operation on GPU
 *
 * @param {string} operationId - Operation ID (e.g., 'add')
 * @param {Object} params - Operation parameters
 * @param {WebGLSignalAccumulator} inputAccA - First input accumulator
 * @param {WebGLSignalAccumulator} inputAccB - Second input accumulator
 * @param {WebGLSignalAccumulator} outputAcc - Output accumulator to write result
 * @returns {boolean} True if successful
 */
export function executeBinary2D(operationId, params, inputAccA, inputAccB, outputAcc, yAxisMode, resultMetadata,
    { sourceA = inputAccA, sourceB = inputAccB, placed = false, workerResult, realUploadA, realUploadB } = {}) {
  const OpClass = BINARY_OPERATIONS_2D[operationId];
  if (!OpClass) {
    throw new Error(`Unknown 2D binary operation: ${operationId}`);
  }
  OpClass.validateInputs?.(sourceA, sourceB);
  const op = new OpClass(params);
  // Staged textures can have equal sizes even when the source grids differ.
  const width = inputAccA.dimX || inputAccA.width;
  const height = inputAccA.dimY || inputAccA.height;
  const coordinateAxes = binaryCoordinateAxes(operationId, sourceA.coordinateAxes, sourceB.coordinateAxes, {
    placed, gridA: inputAccA.spatialGrid, gridB: inputAccB.spatialGrid,
    width, height, centered: outputAcc.zeroCentered ?? true, yAxisMode,
  });
  // CPU-only binary ops (executeOpenCV but no execute()): bridge them.
  const success = workerResult ? writeOpenCVResult(outputAcc, workerResult, resultMetadata)
    : typeof op.execute !== 'function' && typeof op.executeOpenCV === 'function'
      ? runBinaryOpenCV(op, inputAccA, inputAccB, outputAcc, resultMetadata, realUploadA, realUploadB)
      : op.execute(inputAccA, inputAccB, outputAcc, yAxisMode, resultMetadata);
  if (success && resultMetadata) resultMetadata.coordinateAxes = coordinateAxes;
  if (success) outputAcc.spatialGrid = binaryPhysicalGrid(operationId, inputAccA.spatialGrid, inputAccB.spatialGrid, width, height);
  return success;
}
