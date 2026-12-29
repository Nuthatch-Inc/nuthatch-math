import { numericalGenerators1D } from './numericalRegistry.js';
import { generatorChannelMode } from './termSamples.js';

const scalar = Object.freeze(['real', 'imaginary']);
const complex = Object.freeze(['complex']);
const either = Object.freeze([...scalar, 'complex']);

export function createGeneratorTerm1D(type, params = {}) {
  if (typeof type !== 'string' || !Object.hasOwn(numericalGenerators1D, type)) {
    throw new RangeError('Unknown 1D generator: ' + String(type));
  }
  if (!params || typeof params !== 'object' || Array.isArray(params) || ArrayBuffer.isView(params)) {
    throw new TypeError('Supply the generator parameters as one object.');
  }
  // Some settings, such as the upper edge of an FIR bandpass filter, only
  // exist for particular choices. Use the constructor's resolved parameters.
  const Term = numericalGenerators1D[type];
  const term = new Term(params);
  for (const [name, value] of Object.entries(params)) {
    if (!Object.hasOwn(term.params, name)) throw new TypeError('Unknown parameter for ' + type + ': ' + name);
    if (value === null || value === undefined) throw new TypeError('Missing value for ' + name + '.');
  }
  const modes = generatorChannelMode(Term, false) === 'complex' ? complex
    : generatorChannelMode(Term, null) === 'complex' ? either : scalar;
  return { term, modes };
}
