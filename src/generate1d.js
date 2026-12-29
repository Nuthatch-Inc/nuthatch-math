import { checkOptions, requireBoolean, requireChannel } from './validation.js';
import { generateFloat64Indices } from './grid.js';
import { signal1D } from './signals/input1d.js';
import { composeSamples } from './signals/compose.js';
import { numericalGenerators1D } from './signals/generators/numericalRegistry.js';
import { createGeneratorTerm1D } from './signals/generators/createGeneratorTerm1D.js';
import { sampleDataParameters, writeDataChannels } from './signals/generators/sampleData.js';
import { writeTermChannels } from './signals/generators/termSamples.js';

export const generatorTypes1D = Object.freeze(Object.keys(numericalGenerators1D).sort());

function validateGrid(dimension, zeroCentered) {
  if (!Number.isSafeInteger(dimension) || dimension < 1) {
    throw new RangeError('The signal dimension must be a positive integer.');
  }
  requireBoolean('zeroCentered', zeroCentered);
}

/** Resolve a generator's parameter defaults without allocating any samples. */
export function describeGenerator1D(options) {
  checkOptions(options, ['type', 'params']);
  const { type, params } = options;
  const { term, modes } = createGeneratorTerm1D(type, params);
  const choices = {};
  for (const field of numericalGenerators1D[type].getParameterMetadata(term.params)) {
    if (field.options) choices[field.name] = field.options.map(option => option.value ?? option);
  }
  return { type, params: { ...term.params }, modes, choices };
}

/** Sample one native function on Chirplet's ascending, unit-spaced 1D grid. */
export function generate1D(options) {
  checkOptions(options, ['type', 'params', 'dimension', 'zeroCentered', 'mode']);
  const { type, params, dimension, zeroCentered = true } = options;
  validateGrid(dimension, zeroCentered);
  const { term, modes } = createGeneratorTerm1D(type, params);
  const { mode = modes[0] } = options;
  if (!modes.includes(mode)) throw new RangeError('For ' + type + ', choose ' + modes.join(' or ') + '.');
  const indices = generateFloat64Indices(dimension, zeroCentered);
  const real = new Float64Array(dimension);
  const imag = new Float64Array(dimension);
  writeTermChannels(term, mode, indices, real, imag);
  return {
    type, params: { ...term.params }, mode, dimension, zeroCentered, real, imag,
    isRealOnly: mode === 'real', isImagOnly: mode === 'imaginary',
  };
}

/** Evaluate a Signal 1D expression using the supplied samples as its terms. */
export function compose1D(options) {
  return composeSamples(options, signal1D, terms => {
    const { dimension, zeroCentered, transformAxis } = terms[0];
    if (terms.some(term => term.dimension !== dimension || term.zeroCentered !== zeroCentered)) {
      throw new RangeError('All signals must have the same length and zeroCentered setting.');
    }
    const sameAxis = terms.every(term => term.transformAxis === transformAxis);
    return { dimension, zeroCentered, transformAxis: sameAxis ? transformAxis : undefined };
  });
}

/** Fit sampled input to a new grid, then translate and dilate it as in Data. */
export function resample1D(options) {
  checkOptions(options, ['real', 'imag', 'params', 'dimension', 'zeroCentered']);
  const { real: source, imag: sourceImag, dimension, zeroCentered = true, params = {} } = options;
  validateGrid(dimension, zeroCentered);
  requireChannel('real', source);
  if (!source.length) throw new RangeError('Resampling requires at least one input sample.');
  if (sourceImag !== undefined) requireChannel('imag', sourceImag, source.length);
  checkOptions(params, ['amplitude', 'center', 'width', 'fitToDimension', 'interpolation', 'fillMode']);
  for (const [name, value] of Object.entries(params)) {
    if (value == null) throw new TypeError('Missing value for ' + name + '.');
  }
  const settings = sampleDataParameters(params);
  const indices = generateFloat64Indices(dimension, zeroCentered);
  const real = new Float64Array(dimension);
  const imag = new Float64Array(dimension);
  writeDataChannels(settings, indices, real, source, { zeroCentered }, imag, sourceImag);
  return {
    type: 'data', params: settings, mode: sourceImag === undefined ? 'real' : 'complex',
    dimension, zeroCentered, real, imag, isRealOnly: sourceImag === undefined, isImagOnly: false,
  };
}
