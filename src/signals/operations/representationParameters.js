import { DEFAULT_PHASE_UNWRAP_METHOD, DEFAULT_PHASE_UNWRAP_COST, phaseUnwrapCostMode, validatePhaseUnwrapMethod } from '../phaseUnwrapMethod.js';
import { fmtBoundaryLatex, fmtCompactLatex } from '../equationFormatting.js';

export function representationBoolean(value, name) {
  if (typeof value !== 'boolean') throw new RangeError(`${name} must be a boolean`);
  return value;
}

/** 1D exposes a base; the 2D operation is natural log with a real-part floor. */
export function logEquation(input, params = {}, dimensions = 1, format = fmtCompactLatex) {
  if (dimensions === 2) return `\\max\\left(${format(params.floor ?? -30)},\\ln\\left|${input}\\right|\\right)+\\imagunit\\arg\\left\\{${input}\\right\\}`;
  const base = params.b ?? 'e';
  return `${base === 'e' ? '\\ln' : `\\log_{${base}}`}(${input})`;
}

export function magnitudeEquation(input, { squared = false, logarithm = false } = {}) {
  const magnitude = `\\left|${input}\\right|${squared ? '^2' : ''}`;
  return logarithm ? `\\ln\\left(${magnitude}\\right)` : magnitude;
}

export function phaseEquation(input, { unwrap = false, unwrapMethod, unwrapCost = DEFAULT_PHASE_UNWRAP_COST } = {}, dimensions = 1, coherence) {
  const phase = `\\arg\\left\\{${input}\\right\\}`;
  if (!unwrap) return phase;
  if (dimensions !== 2) return `\\operatorname{unwrap}_{0}\\left(${phase}\\right)`;
  const method = validatePhaseUnwrapMethod(unwrapMethod ?? DEFAULT_PHASE_UNWRAP_METHOD);
  phaseUnwrapCostMode(unwrapCost);
  return `\\operatorname{SNAPHU}_{\\mathrm{${method}}}^{\\mathrm{${unwrapCost}}}\\left[${phase}${coherence === undefined ? '' : `,\\,${coherence}`}\\right]`;
}

export function phaseLessonDefinition(params = {}, dimensions = 1) {
  return params.unwrap
    ? `\\phi = ${phaseEquation('f', params, dimensions)}`
    : '\\angle f = \\operatorname{atan2}(f_{\\mathrm{im}}, f_{\\mathrm{re}})';
}

export function shrinkEquation(input, { threshold = 0.1, soft = true } = {}, format = fmtBoundaryLatex) {
  return `\\eta_${soft ? 'S' : 'H'}\\left(${input}, ${format(threshold)}\\right)`;
}

export function decibelsEquation(input, { reference = 1, floor = -120 } = {}, format = fmtCompactLatex) {
  return `\\max\\left(${format(floor)},20\\log_{10}\\left(\\frac{\\left|${input}\\right|}{${format(reference)}}\\right)\\right)`;
}
