import { regularizationError, iterationError } from './restorationMath.js';
export function deconvolutionParameterError(params = {}) {
  if (!['wiener', 'richardson-lucy'].includes(params.mode ?? 'wiener')) return 'Select Wiener or Richardson-Lucy';
  const sigma = params.sigma ?? 1.5;
  if (!Number.isFinite(sigma) || sigma <= 0) return 'PSF sigma must be positive and finite';
  return regularizationError(params.K ?? 1e-3) || iterationError(params.iterations ?? 20);
}
export function deconvolutionEquation(operand, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const sigma = params.sigma ?? 1.5;
  const rl = params.mode === 'richardson-lucy', value = rl ? params.iterations ?? 20 : params.K ?? 1e-3;
  return latex
    ? `\\operatorname{${rl ? 'RL' : 'Wiener'}}_{\\sigma=${number(sigma)},\\,${rl ? 'n' : 'K'}=${rl ? value : number(value)}}\\!\\left[\\operatorname{Re}\\!\\left[${operand}\\right]\\right]`
    : `${rl ? 'RichardsonLucy' : 'Wiener'}(Re(${operand}); sigma=${number(sigma)} px, ${rl ? 'iterations' : 'K'}=${rl ? value : number(value)})`;
}
