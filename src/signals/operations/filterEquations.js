import { equationSetting, fmtBoundaryLatex } from '../equationFormatting.js';

/** Configured mask applied to a whole operand, including compound expressions. */
export function filterEquation(kind, input, params = {}, latex = false, formatNumber = fmtBoundaryLatex) {
  const name = { lowpass: 'LP', highpass: 'HP', bandpass: 'BP' }[kind];
  const setting = (symbol, value) => equationSetting(symbol, value, latex ? formatNumber : String);
  const shape = params.shape ?? 'rectangular';
  const settings = [shape];
  if (kind === 'bandpass') {
    settings.push(setting('L', params.lowCutoff ?? .1), setting('H', params.highCutoff ?? .4));
  } else settings.push(setting('c', params.cutoff ?? .25));
  if (shape !== 'rectangular') settings.push(setting('n', params.order ?? 2));
  if (shape === 'gaussian' || shape === 'cosine') settings.push(setting(latex ? '\\Delta' : 'Δ', params.rolloff ?? .03));
  return latex
    ? `\\operatorname{${name}}_{\\mathrm{${settings[0]}},\\,${settings.slice(1).join(',')}}\\left[${input}\\right]`
    : `${name}(${input}; ${settings.join(', ')})`;
}

// General definition remains correct when the user selects any mask shape.
export const FILTER_OPERATION_DEFINITION = 'g=\\mathcal{F}^{-1}\\!\\left[H\\,\\mathcal{F}\\{f\\}\\right]';
