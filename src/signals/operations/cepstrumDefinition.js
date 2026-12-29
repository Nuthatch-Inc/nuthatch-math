import { representationBoolean } from './representationParameters.js';

export const CEPSTRUM_FLOOR = 1e-10;
export const CEPSTRUM_LOG_FLOOR = Math.log(CEPSTRUM_FLOOR);
export function cepstrumParameters(params = {}) {
  return { complex: representationBoolean(params.complex === undefined ? false : params.complex, 'Complex cepstrum') };
}
export function cepstrumEquation(input, params = {}, latex = true) {
  const { complex } = cepstrumParameters(params);
  if (!latex) return `${complex ? 'ComplexCepstrum' : 'MagnitudeCepstrum'}(${input}; floor=1e-10${complex ? ', circular delay removed' : ''})`;
  return `\\operatorname{IDFT}\\!\\left[\\ln\\max\\!\\left(\\left|\\operatorname{DFT}\\!\\left[${input}\\right]\\right|,10^{-10}\\right)${complex ? '+\\imagunit\\phi_u' : ''}\\right]`;
}

export function cepstrumLessonDefinition(params) {
  const { complex } = cepstrumParameters(params);
  const phase = complex ? '+\\imagunit\\phi_u' : '';
  return '\\begin{gathered}F=\\mathcal F[f]\\\\'
    + '\\epsilon=10^{-10}\\\\A=\\max(|F|,\\epsilon)\\\\'
    + 'L=\\ln A' + phase + '\\\\'
    + 'c=\\mathcal F^{-1}[L]\\end{gathered}';
}
