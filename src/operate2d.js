import { checkOptions, requireBoolean } from './validation.js';
import { WebGLSignalAccumulator } from './WebGLSignalAccumulator.js';
import { copyReadbackToScreenRegion, screenRowToReadbackRow } from './signals/coordinateOrder2D.js';
import { fieldDescriptor2D, requireFieldChannels } from './signals/input2d.js';
import { isOpenCVLoaded } from './opencv.js';
import { UNARY_OPERATIONS_2D, BINARY_OPERATIONS_2D, executeUnary2D, executeBinary2D } from './operations2d/index.js';
import { isPhaseUnwrapperReady } from './operations2d/unary/Phase2DOp.js';
import { PendingOperationBackend } from './operations2d/PendingOperationBackend.js';
import { isGpuFFTSupported } from './fft/gpu-fft2d.js';
import { withPrivateFFTInput } from './operations2d/util/gpuFrequencyDomainTransforms2D.js';
import { getUnaryOutputCoordinates, getUnaryOutputDimensions, validateOperationDimensions } from './operations2d/outputDimensions.js';
import { getUnaryOutputIsRealOnly, getUnaryOutputIsImagOnly, getBinaryOutputIsImagOnly } from './operations2d/outputSignalType.js';
import { binaryCoordinateAxes, binaryPhysicalGrid, unaryPhysicalGrid } from './operations2d/physicalGrid.js';

export const operationTypes2D = Object.freeze([...Object.keys(UNARY_OPERATIONS_2D), ...Object.keys(BINARY_OPERATIONS_2D)].sort());

// These numerical settings are exposed by getParams but have no editor control.
const additionalFields = {
  'log-display': [{ name: 'eps', type: 'number' }],
  'propagate-2d': [{ name: 'pixelPitchY', type: 'number', default: null }],
};

function configure({ operation, params = {} }) {
  if (!operationTypes2D.includes(operation)) throw new RangeError('Choose an operation from operationTypes2D.');
  const unary = Object.hasOwn(UNARY_OPERATIONS_2D, operation);
  const Type = (unary ? UNARY_OPERATIONS_2D : BINARY_OPERATIONS_2D)[operation];
  const fields = [...(Type.getMetadata().parameters ?? []), ...(additionalFields[operation] ?? [])];
  checkOptions(params, fields.map(field => field.name));
  const choices = {};
  for (const field of fields) {
    const { name, type } = field;
    if (field.options) choices[name] = field.options.map(option => option.value ?? option);
    if (!Object.hasOwn(params, name)) continue;
    const value = params[name];
    if (value === null && field.default === null) continue;
    if (type === 'boolean') requireBoolean(name, value);
    if (type === 'integer' && !Number.isSafeInteger(value)) throw new TypeError(name + ' must be an integer.');
    if (type === 'number' && !Number.isFinite(value)) throw new TypeError(name + ' must be a finite number.');
    if (choices[name] && !choices[name].includes(value)) throw new RangeError('Unknown choice for ' + name + '.');
  }
  const error = Type.getParameterError?.(params);
  if (error) throw new RangeError(error);
  const operator = new Type(params);
  const info = { operation, inputs: unary ? 1 : 2, params: operator.getParams(), choices,
    arrays: typeof operator.executeOpenCV === 'function' };
  return { Type, operator, info };
}

export function describeOperation2D(options) {
  checkOptions(options, ['operation', 'params']);
  return configure(options).info;
}

const operationKeys = ['operation', 'params', 'input', 'secondInput'];

function requireTexture(input) {
  if (!(input instanceof WebGLSignalAccumulator) || !input.isSupported || !input.accumTexture ||
      !input.gl || input.contextLost || input.gl.isContextLost()) {
    throw new TypeError('Supply a live WebGLSignalAccumulator with an allocated texture.');
  }
}

function descriptor(input, texture, yAxisMode) {
  if (texture) {
    requireTexture(input);
    if (!input.dataVersion) throw new TypeError('Write the input samples to the texture before applying an operation.');
  }
  return fieldDescriptor2D(input, texture, yAxisMode);
}

function plan(options, texture = false) {
  checkOptions(options, texture ? [...operationKeys, 'output', 'yAxisMode'] : operationKeys);
  const { Type, operator, info } = configure(options);
  const { operation, params, inputs } = info;
  if (inputs === 2 && options.secondInput === undefined) throw new TypeError(operation + ' requires a secondInput.');
  if (inputs === 1 && options.secondInput !== undefined) throw new TypeError(operation + ' takes only one input.');
  const a = descriptor(options.input, texture, options.yAxisMode);
  const b = inputs === 2 ? descriptor(options.secondInput, texture, options.yAxisMode) : undefined;
  const { dimensionX: width, dimensionY: height } = a;
  let shape;
  if (!b) {
    shape = getUnaryOutputDimensions(operation, params, width, height, a.coordinateAxes);
  } else {
    if (a.zeroCentered !== b.zeroCentered || a.yAxisMode !== b.yAxisMode) {
      throw new RangeError('Both fields must have the same zeroCentered and yAxisMode settings.');
    }
    if (Type.getOutputDimensions) {
      const { dimensionX, dimensionY } = Type.getOutputDimensions(params, a, b);
      shape = validateOperationDimensions(dimensionX, dimensionY);
    } else {
      if (b.dimensionX !== width || b.dimensionY !== height) throw new RangeError('Both fields must have the same size.');
      shape = validateOperationDimensions(width, height);
    }
    Type.validateInputs?.(a, b);
  }
  return { Type, operator, info, a, b, shape, rows: shape.dimensionY, cols: shape.dimensionX };
}

/** Determine the size of a destination without reading any samples. */
export function operationShape2D(options) {
  const { rows, cols } = plan(options, options?.input instanceof WebGLSignalAccumulator);
  return { rows, cols };
}

function requireSolver({ operation, params }) {
  if ((operation === 'unwrap-coherence' || (operation === 'phase' && params.unwrap)) && !isPhaseUnwrapperReady()) {
    throw new Error('Call setPhaseUnwrapper(provider) and await preparePhaseUnwrapper() from @nuthatch/math/graphics before unwrapping.');
  }
}

// The native array operations use WebGL readback order, even when no GPU is
// present. Reversing the rows converts in either direction. The public API
// always takes and returns the first displayed row first.
function channels({ real, imag }, source) {
  const { dimensionX: cols, dimensionY: rows } = source;
  requireFieldChannels({ real, imag }, source);
  return {
    real: copyReadbackToScreenRegion(real, cols, cols, rows),
    imag: imag === undefined ? new Float64Array(rows * cols) : copyReadbackToScreenRegion(imag, cols, cols, rows),
  };
}

function outputInfo(job, result, metadata) {
  const { Type, info: { operation, params }, a, b, shape, rows, cols } = job;
  const { zeroCentered, yAxisMode, dimensionX: width, dimensionY: height } = a;
  const isRealOnly = b ? Type.getOutputIsRealOnly(a, b, params) : getUnaryOutputIsRealOnly(Type, a, params);
  const isImagOnly = b ? getBinaryOutputIsImagOnly(Type, a, b, params) : getUnaryOutputIsImagOnly(Type, a, params);
  requireBoolean('isRealOnly', isRealOnly);
  const coordinates = b ? { spatialGrid: result.spatialGrid, coordinateAxes: metadata.coordinateAxes }
    : getUnaryOutputCoordinates({ id: operation, params }, a, width, height, shape, result.spatialGrid, yAxisMode);
  const output = { operation, params, rows, cols, zeroCentered, yAxisMode, isRealOnly, isImagOnly, ...coordinates };
  if (metadata.psfMetrics) output.psfMetrics = metadata.psfMetrics;
  if (metadata.phaseTrace) output.phaseTrace = metadata.phaseTrace;
  const profile = metadata.radialProfile;
  if (profile) output.radialProfile = { ...profile, centerY: screenRowToReadbackRow(profile.centerY, rows) };
  if (metadata.unavailableSamples) {
    const mask = metadata.unavailableSamples;
    if (mask.length !== rows * cols) throw new Error('The operation returned an invalid sample mask.');
    const screen = new Uint8Array(mask.length);
    for (let y = 0; y < rows; y++) {
      screen.set(mask.subarray(y * cols, (y + 1) * cols), screenRowToReadbackRow(y, rows) * cols);
    }
    output.unavailableSamples = screen;
  }
  return output;
}

export function operate2D(options) {
  const job = plan(options);
  const { operator, info, a, b, rows, cols } = job;
  const { operation, params } = info;
  if (!info.arrays) throw new Error(operation + ' requires operateTextures2D with WebGL accumulators.');
  requireSolver(info);
  Object.assign(a, channels(options.input, a));
  const { dimensionX: width, dimensionY: height } = a;
  let result;
  if (b) {
    Object.assign(b, channels(options.secondInput, b));
    const metadata = {};
    metadata.coordinateAxes = binaryCoordinateAxes(operation, a.coordinateAxes, b.coordinateAxes, {
      gridA: a.spatialGrid, gridB: b.spatialGrid, width, height, centered: a.zeroCentered, yAxisMode: a.yAxisMode,
    });
    result = operator.executeOpenCV(a.real, a.imag, b.real, b.imag, height, width, metadata);
    if (result) Object.assign(result, metadata, {
      spatialGrid: binaryPhysicalGrid(operation, a.spatialGrid, b.spatialGrid, width, height),
    });
  } else {
    result = operator.executeOpenCV(a.real, a.imag, height, width, a);
    if (result) result.spatialGrid = unaryPhysicalGrid(operation, a.spatialGrid, result.spatialGrid, params, width, height);
  }
  if (!result && !isOpenCVLoaded()) {
    throw new Error(operation + ' requires an initialized OpenCV.js module. Call setOpenCV(cv) from @nuthatch/math/opencv.');
  }
  if (result?.real?.length !== rows * cols || result?.imag?.length !== rows * cols) {
    throw new Error(operation + ' did not return both channels at the expected size.');
  }
  return { ...outputInfo(job, result, result),
    real: copyReadbackToScreenRegion(result.real, cols, cols, rows),
    imag: copyReadbackToScreenRegion(result.imag, cols, cols, rows) };
}

/** Run Chirplet's texture dispatcher with caller-owned input and destination textures. */
export function operateTextures2D(options) {
  const job = plan(options, true);
  const { info, a, b, rows, cols } = job;
  const { operation, params } = info;
  const { input, secondInput, output } = options;
  requireTexture(output);
  if (output.dimX !== cols || output.dimY !== rows) {
    throw new RangeError(operation + ' requires an output with ' + rows + ' rows and ' + cols + ' columns.');
  }
  if (output.gl !== input.gl || (b && output.gl !== secondInput.gl)) {
    throw new RangeError('All accumulators must share one WebGL context.');
  }
  if (output.accumTexture === input.accumTexture || output.accumTexture === secondInput?.accumTexture) {
    throw new RangeError('Use a separate output texture for each calculation.');
  }
  requireSolver(info);
  output.setZeroCentered(a.zeroCentered);
  output.setYAxisMode(a.yAxisMode);
  output.coordinateAxes = output.spatialGrid = undefined;
  output.isRealOnly = output.isImagOnly = false;
  const metadata = {};
  let ok;
  try {
    if (b) {
      ok = executeBinary2D(operation, params, input, secondInput, output, a.yAxisMode, metadata);
    } else {
      const apply = (from, to) => executeUnary2D(operation, params, from, to, true,
        a.yAxisMode, undefined, a.coordinateAxes, metadata);
      const usesInputAsWorkspace = (operation === 'fft' || operation === 'ifft') && isGpuFFTSupported(cols, rows);
      ok = usesInputAsWorkspace ? withPrivateFFTInput(input, output, apply) : apply(input, output);
    }
  } catch (error) {
    if (!(error instanceof PendingOperationBackend)) throw error;
    error.ready.catch(() => {});
    throw new Error(error.backend + ' must be initialized before calling operateTextures2D.', { cause: error });
  }
  if (!ok || output.contextLost || output.gl.isContextLost()) throw new Error(operation + ' did not produce a texture.');
  const result = outputInfo(job, output, metadata);
  output.spatialGrid = result.spatialGrid;
  output.coordinateAxes = result.coordinateAxes;
  output.isRealOnly = result.isRealOnly;
  output.isImagOnly = result.isImagOnly;
  return { ...result, output };
}
