import { FUNCTION_TERM, MULTIPLY } from '../../tokens.js';
import { getOpticsDefaults } from './opticsParameters.js';

export function lensPhaseParameters(focalLength, wavelength, pixelPitch) {
  return { coordinateScale: pixelPitch / Math.sqrt(wavelength) / Math.sqrt(Math.abs(focalLength)),
    phaseScale: -Math.PI * Math.sign(focalLength) };
}

export function thinLensParameters(params = {}) {
  const result = getOpticsDefaults('thin-lens');
  for (const key of Object.keys(result)) {
    result[key] = params[key] ?? result[key];
    if (!Number.isFinite(result[key])) throw new RangeError(`Thin Lens ${key} must be finite`);
  }
  if (result.focalLength === 0) throw new RangeError('Thin Lens focal length must be nonzero');
  if (result.wavelength <= 0 || result.pixelPitch <= 0) {
    throw new RangeError('Thin Lens wavelength and pixel pitch must be positive');
  }
  return result;
}

// Advisory only. A pupil may carry one lens pitch through multiplication
// by a plain aperture. Neither generator establishes a detector grid.
export function lensPitchHint2D(representation, complexExpression, parts) {
  const complex = representation === 'complex';
  if (!complex && (representation !== 'realImag' || parts.partB?.terms?.length)) return;
  const { terms, combineRule } = (complex ? complexExpression : parts.partA) ?? {};
  if (!terms?.length || terms.length > 2 || combineRule?.length !== 2 * terms.length - 1
      || !combineRule.every((token, i) => token === (i % 2 ? MULTIPLY : FUNCTION_TERM))) return;
  let pitch;
  for (const term of terms) {
    if (term.coordinateSystem !== 'analytic') return;
    if (term.functionType === 'cylinder' || term.functionType === 'rect-aperture') continue;
    if (!complex || term.functionType !== 'thin-lens' || pitch !== undefined) return;
    pitch = term.params?.pixelPitch ?? getOpticsDefaults('thin-lens').pixelPitch;
    if (!Number.isFinite(pitch) || pitch <= 0) return;
  }
  return pitch ?? 'aperture';
}
