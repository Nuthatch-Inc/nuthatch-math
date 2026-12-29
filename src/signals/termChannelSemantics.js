import { generatorChannelMode } from './generators/termSamples.js';
import { hasComplexLiveInput } from './liveInput.js';

/** Current terms override historical parallel channel flags, including explicit false or null. */
export function getTermImaginaryFlag(term, expression, index) {
  return term.isImaginary !== undefined ? term.isImaginary : expression.isImaginaryFlags?.[index];
}

/** A complex term owns both channels; scalar placement flags cannot override it.
 * Data and noise can author scalar or complex terms, so their explicit mode
 * remains meaningful. Class/source metadata determines this without sampling. */
export function getTermChannelMode(TermClass, params, isImaginary) {
  return hasComplexLiveInput(params) ? 'complex' : generatorChannelMode(TermClass, isImaginary);
}

/** A paired Data recording keeps its source identity when one channel is selected. */
export function recordedDataProjection(term, flag, complex) {
  if (term?.type !== 'data' || !term.params?.imagData?.length) return null;
  if (!complex || flag === false) return 'Re';
  return flag === true ? 'Im' : null;
}
