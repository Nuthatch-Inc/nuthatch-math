import { equationSetting, fmtBoundaryLatex } from '../equationFormatting.js';
import { interpolation2DLabel } from './interpolation2D.js';

// Describe resampling of the whole input, including a compound expression.
// Substituting a coordinate into a string like "f(x)+g(x)" is not safe.
export function spatialTransformEquation(id, input, params = {}, latex = false, format = fmtBoundaryLatex) {
  const setting = (symbol, value) => equationSetting(symbol, value, latex ? format : String);
  if (id === 'transform') {
    const interpolation = params.interpolation ?? 'linear';
    const values = [
      setting('A', params.amplitude ?? 1),
      setting(latex ? 'x_0' : 'center', params.center ?? 0),
      setting(latex ? 'b' : 'width', params.width ?? 1),
    ].join(', ');
    const method = interpolation === 'lanczos8' ? (latex ? 'Lanczos\\,8' : 'Lanczos 8') : interpolation;
    const modes = `${method},${params.fillMode ?? 'zero'}`;
    return latex
      ? `\\operatorname{Transform}_{${values};\\,\\mathrm{${modes}}}\\left[${input}\\right]`
      : `Transform(${input}; ${values}; ${modes})`;
  }
  const interpolation = interpolation2DLabel(params.interpolation, latex);
  const values = [
    setting('t', [params.tx ?? 0, params.ty ?? 0]),
    setting('s', [params.scaleX ?? 1, params.scaleY ?? 1]),
    setting('k', [params.shearX ?? 0, params.shearY ?? 0]),
    setting(latex ? '\\theta' : 'θ', params.rotation ?? 0),
    setting('A', params.amplitude ?? 1),
  ].join(', ');
  return latex
    ? `\\operatorname{Affine}_{${values};\\,\\mathrm{${interpolation}}}\\left[${input}\\right]`
    : `Affine(${input}; ${values}; ${interpolation})`;
}
