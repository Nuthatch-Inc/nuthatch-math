import { checkOptions, requireBoolean, requireChannel } from './validation.js';
import { composeSamples } from './signals/compose.js';
import { signal2D } from './signals/input2d.js';
import { createGeneratorTerm1D } from './signals/generators/createGeneratorTerm1D.js';
import { numericRegistry2D } from './signals/generators2d/numericRegistry.js';
import { generateCoordinateGrid2D, generateXIndices, generateYIndices } from './signals/generators2d/coordinateLayout2D.js';
import { checkImageDimensions, IMAGE_FIT_MODES, IMAGE_GRAYSCALE_MODES, prepareImagePixels, resizeImageData } from './signals/generators2d/imagePixels.js';
import { matchingSampledGrid2D, readSampledChannel2D } from './signals/generators2d/sampledData.js';

export const generatorTypes2D = Object.freeze(Object.keys(numericRegistry2D).sort());

const scalar = Object.freeze(['real', 'imaginary']);
const complex = Object.freeze(['complex']);
const describeKeys = ['type', 'params', 'rows', 'cols'];
const generateKeys = [...describeKeys, 'mode', 'zeroCentered', 'yAxisMode'];

function factor(definition) {
  checkOptions(definition, ['type', 'params', 'mode']);
  const { type, params } = definition;
  const { term, modes } = createGeneratorTerm1D(type, params);
  const { mode = modes[0] } = definition;
  if (!modes.includes(mode)) throw new RangeError('For ' + type + ', choose ' + modes.join(' or ') + '.');
  term.isImaginary = mode === 'complex' ? null : mode === 'imaginary';
  return { term, definition: { type, params: { ...term.params }, mode } };
}

function separableTerm(Term, params) {
  const keys = Term.getParameterMetadata().map(field => field.name);
  checkOptions(params, keys);
  const [first, second] = keys;
  // Signal 2D begins with a zero first factor and a unit second factor.
  const a = factor(Object.hasOwn(params, first) ? params[first] : { type: 'zero' });
  const b = factor(Object.hasOwn(params, second) ? params[second] : { type: 'constant' });
  const term = new Term({ [first]: a.definition, [second]: b.definition });
  term.setTermInstances(a.term, b.term);
  const x = a.definition.mode, y = b.definition.mode;
  const mode = x === 'complex' || y === 'complex' ? 'complex' : x === y ? 'real' : 'imaginary';
  return { term, modes: [mode], separable: true };
}

function createTerm(type, params = {}, rows, cols) {
  if (typeof type !== 'string' || !Object.hasOwn(numericRegistry2D, type)) {
    throw new RangeError('Unknown 2D generator: ' + String(type));
  }
  if (!Number.isSafeInteger(rows) || rows < 1 || !Number.isSafeInteger(cols) || cols < 1
    || !Number.isSafeInteger(rows * cols)) {
    throw new RangeError('Supply positive integer rows and cols for the 2D grid.');
  }
  const Term = numericRegistry2D[type];
  if (type === 'xy-separable' || type === 'polar-separable') return separableTerm(Term, params);
  const defaults = Term.getDefaultParams(cols, rows);
  checkOptions(params, Object.keys(defaults));
  // Check types here, then let the term enforce its own mathematical domain.
  // Slider limits are not bounds on mathematical input.
  for (const field of Term.getParameterMetadata(cols, rows)) {
    const { name } = field;
    if (!Object.hasOwn(params, name)) continue;
    const value = params[name];
    if (value === null && field.nullable) continue;
    if (field.type === 'boolean') requireBoolean(name, value);
    else if (field.type === 'enum') {
      if (!field.options.some(option => (option.value ?? option) === value)) {
        throw new RangeError('Unknown ' + name + ' for ' + type + '.');
      }
    } else if (field.type === 'integer' ? !Number.isSafeInteger(value) : !Number.isFinite(value)) {
      throw new RangeError(name + ' must be a finite ' + (field.type === 'integer' ? 'integer.' : 'number.'));
    }
  }
  const term = new Term({ ...defaults, ...params });
  const modes = Term.isComplex?.() ? complex : scalar;
  return { term, modes };
}

/** Inspect grid-dependent model defaults without allocating the image. */
export function describeGenerator2D(options) {
  checkOptions(options, describeKeys);
  const { type, params, rows = 256, cols = 256 } = options;
  const { term, modes } = createTerm(type, params, rows, cols);
  const choices = {};
  for (const field of numericRegistry2D[type].getParameterMetadata(cols, rows)) {
    if (field.options) choices[field.name] = field.options.map(option => option.value ?? option);
  }
  return { type, params: { ...term.params }, rows, cols, modes, choices };
}

/** Sample an existing array-model term. Chirplet still renders its GPU terms with their shaders. */
export function generate2D(options) {
  checkOptions(options, generateKeys);
  const { type, params, rows, cols, zeroCentered = true, yAxisMode = 'math' } = options;
  requireBoolean('zeroCentered', zeroCentered);
  if (yAxisMode !== 'math' && yAxisMode !== 'image') {
    throw new RangeError('Choose math or image for yAxisMode.');
  }
  const { term, modes, separable } = createTerm(type, params, rows, cols);
  const { mode = modes[0] } = options;
  if (!modes.includes(mode)) throw new RangeError('For ' + type + ', choose ' + modes.join(' or ') + '.');

  // These terms work in raster order. Avoid allocating two unused images
  // of coordinates, especially before the turbulence grid has been checked.
  const rasterOnly = term.constructor.isNoise?.() || type === 'poisson-process'
    || type === 'turbulence' || type === 'usaf-target';
  let xIndices, yIndices;
  if (!rasterOnly && term.constructor.acceptsAxisVectors) {
    xIndices = generateXIndices(cols, zeroCentered);
    yIndices = generateYIndices(rows, zeroCentered, yAxisMode);
  } else if (!rasterOnly && !separable) {
    ({ xIndices, yIndices } = generateCoordinateGrid2D(cols, rows, zeroCentered, yAxisMode));
  }
  let real, imag;
  if (mode === 'complex' || separable) {
    // Scalar products can involve two imaginary factors. Keep their sign.
    ({ real, imag } = term.generateComplex(xIndices, yIndices, cols, rows, zeroCentered, yAxisMode));
  } else {
    const values = term.generate(xIndices, yIndices, cols, rows, zeroCentered);
    const zeros = new Float64Array(rows * cols);
    real = mode === 'real' ? values : zeros;
    imag = mode === 'imaginary' ? values : zeros;
  }
  return { type, params: { ...term.params }, rows, cols, zeroCentered, yAxisMode, mode,
    real, imag, isRealOnly: mode === 'real', isImagOnly: mode === 'imaginary' };
}

/** Evaluate arithmetic at corresponding pixels of fields on the same grid. */
export function compose2D(options) {
  return composeSamples(options, signal2D, terms => {
    const { dimensionX: cols, dimensionY: rows, zeroCentered, yAxisMode } = terms[0];
    for (const term of terms) {
      if (term.dimensionX !== cols || term.dimensionY !== rows) {
        throw new RangeError('All fields must have the same numbers of rows and columns.');
      }
      if (term.zeroCentered !== zeroCentered || term.yAxisMode !== yAxisMode) {
        throw new RangeError('All fields must have the same zeroCentered and yAxisMode settings.');
      }
    }
    const grid = matchingSampledGrid2D(terms, cols, rows, term => term);
    return { rows, cols, zeroCentered, yAxisMode, ...structuredClone(grid) };
  });
}

function imageTarget(rows, cols, fitMode = IMAGE_FIT_MODES.CONTAIN) {
  checkImageDimensions(cols, rows);
  if (!Object.values(IMAGE_FIT_MODES).includes(fitMode)) {
    throw new RangeError('Choose contain, cover or stretch for fitMode.');
  }
  return { height: rows, width: cols, fitMode };
}

function fittedImage({ data, height, width, ...fit }) {
  return { data, rows: height, cols: width, fit };
}

/** Convert decoded, unpremultiplied RGBA bytes using the same white background as Image. */
export function prepareImage2D(options) {
  checkOptions(options, ['rows', 'cols', 'pixels', 'grayscaleMode', 'resize']);
  const { rows, cols, pixels, grayscaleMode = IMAGE_GRAYSCALE_MODES.LUMINANCE, resize } = options;
  const count = checkImageDimensions(cols, rows);
  if (!(pixels instanceof Uint8Array || pixels instanceof Uint8ClampedArray) || pixels.length !== count * 4) {
    throw new TypeError('Supply four RGBA bytes for each image pixel.');
  }
  let target;
  if (resize !== undefined) {
    checkOptions(resize, ['rows', 'cols', 'fitMode']);
    target = imageTarget(resize.rows, resize.cols, resize.fitMode);
  }
  const gray = prepareImagePixels({ pixels, width: cols, height: rows, grayscaleMode, resize: target });
  return gray.resized ? { ...fittedImage(gray.resized), meta: gray.meta } : { data: gray.data, rows, cols, meta: gray.meta };
}

/** Resize one grayscale plane without changing the input or its scale. */
export function resizeImage2D(options) {
  checkOptions(options, ['rows', 'cols', 'data', 'targetRows', 'targetCols', 'fitMode']);
  const { rows, cols, data, targetRows, targetCols, fitMode } = options;
  const target = imageTarget(targetRows, targetCols, fitMode);
  requireChannel('data', data, checkImageDimensions(cols, rows));
  return fittedImage(resizeImageData(data, cols, rows, targetCols, targetRows, target));
}

/** Read Chirplet's encoded Float32 sample descriptors without opening a document. */
export function readSampledField2D(options) {
  checkOptions(options, ['real', 'imag']);
  // The editor caches immutable descriptors by identity. Give each call private
  // keys so editing an input or a returned array cannot affect the next call.
  const assets = [options.real];
  if (options.imag !== undefined) assets.push(options.imag);
  const channels = assets.map(asset => {
    if (!asset || typeof asset !== 'object') throw new TypeError('Supply a sampled channel descriptor.');
    return { ...asset };
  });
  const { dimensionX: cols, dimensionY: rows } = channels[0];
  if (channels.some(channel => channel.dimensionX !== cols || channel.dimensionY !== rows)) {
    throw new RangeError('Sampled channels must have the same dimensions.');
  }
  const grid = matchingSampledGrid2D(channels, cols, rows);
  const real = readSampledChannel2D(channels[0]).values;
  const imag = channels.length === 2 ? readSampledChannel2D(channels[1]).values : new Float32Array(real.length);
  return { rows, cols, real, imag, isRealOnly: channels.length === 1, isImagOnly: false, ...structuredClone(grid) };
}
