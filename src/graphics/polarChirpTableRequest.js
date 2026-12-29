import { exceedsChirpPhaseBudget } from '../signals/generators/chirpParameters.js';
import { integerGridScale } from '../signals/generators/chirpPhase.js';
import { THETA_STEP, getPolarSampleCounts } from '../polarSampleGrid.js';
import { purePolarChirp, radialChirpTableRequest, radialChirpPeriod, chirpPhaseBits } from '../radialChirpPeriod.js';

const maxAngularBits = 18000;
const angularWorkLimit = 3.2e11;

function angularTableRequest(term, dimX, dimY, centered) {
  const angular = purePolarChirp(term, 'dimB');
  if (!angular) return null;
  const { center, width, exponent } = angular;
  const start = centered ? -180 : 0;
  const end = centered ? 180 : 90;
  const distance = Math.max(Math.abs(start - center), Math.abs(end - center));
  const logBase = Math.log2(distance) - Math.log2(Math.abs(width));
  // Include the angle-to-degrees error, especially for a center near an
  // endpoint. An ordinary, low-error angular chirp stays on the shader.
  const coordinateScale = Math.max(distance, end);
  const logPhaseError = (exponent - 1) * Math.max(0, logBase)
    + Math.log2(coordinateScale) - Math.log2(Math.abs(width))
    + Math.log2(Math.PI * (exponent + 8) * 2 ** -23);
  if (logPhaseError <= Math.log2(.001)) return null;

  // The two Y conventions pick opposite endpoints on even centered grids.
  // Cover their union so the same immutable table serves both orientations.
  const h = dimY + (centered && dimY % 2 === 0 ? 1 : 0);
  const samples = getPolarSampleCounts(dimX, dimY, centered).angular;
  const precision = chirpPhaseBits(distance, width, exponent, 93);
  const request = { key: ['angular', dimX, h, centered, center, width, exponent].join('|'),
    component: 'dimB', w: dimX, h, centered, start, step: THETA_STEP, samples, precision, ...angular };
  // Measured complete calculation includes the quarter-degree component
  // curve. Bound the output allocation and the cost of interval arithmetic.
  if (dimX * dimY > 262144 || dimX > 2048 || h > 2048 || precision > maxAngularBits
      || (dimX * h + samples) * precision ** 2 > angularWorkLimit) {
    return { ...request, error: 'This angular chirp exceeds the precision budget for this grid and power.' };
  }
  return { ...request, workFraction: (dimX * h + samples) * precision ** 2 / angularWorkLimit };
}


const unitFactor = Object.freeze({ type: 'constant', params: Object.freeze({ amplitude: 1 }) });

export function polarFactorTerm(term, component) {
  return { ...term, [component === 'dimA' ? 'dimB' : 'dimA']: unitFactor };
}

// A sampled companion changes the field contract: calculate one regular
// axis of chirp texels, never a table of continuous per-pixel angles.
export function sampledChirpRequest(definition, component, start, step, samples) {
  if (!definition?.type?.endsWith('-chirp') || !samples) return null;
  const { center = 0, width = 1, exponent = 2 } = definition.params ?? {};
  if (!Number.isInteger(exponent) || exponent < 1 || exponent > 1000 ||
      !Number.isFinite(center) || !Number.isFinite(width) || !width) return null;
  // Preserve the generator's existing exact integer-grid modular fast path.
  if (step === 1 && integerGridScale(center, width, exponent)) return null;
  const distance = Math.max(Math.abs(start - center), Math.abs(start + (samples - 1) * step - center));
  if (!exceedsChirpPhaseBudget(distance, width, exponent)) return null;
  const precision = chirpPhaseBits(distance, width, exponent, 93);
  const key = ['sampled', start, step, samples, center, width, exponent].join('|');
  const request = { key, sampled: true, component, start, step, samples, center, width, exponent, precision };
  if (precision > maxAngularBits || samples * precision ** 2 > angularWorkLimit) {
    return { ...request, error: 'This sampled chirp exceeds the precision budget for this grid and power.' };
  }
  return request;
}

export function polarChirpTableRequest(term, dimX, dimY, centered, usesSampledPolarSequence) {
  if (term?.coordinateSystem !== 'polar') return null;
  const { dimA, dimB } = term;
  if (!dimA?.type?.endsWith('-chirp') && !dimB?.type?.endsWith('-chirp')) return null;
  if ([dimA, dimB].some(def => def?.type === 'constant' || def?.type === 'complex-constant')) {
    return angularTableRequest(term, dimX, dimY, centered) ?? radialChirpTableRequest(term, dimX, dimY, centered);
  }
  // A discrete component defines sampling for the entire polar product.
  if (usesSampledPolarSequence(term)) {
    const counts = getPolarSampleCounts(dimX, dimY, centered);
    return sampledChirpRequest(dimA, 'dimA', 0, 1, counts.radial)
      ?? sampledChirpRequest(dimB, 'dimB', centered ? -180 : 0, THETA_STEP, counts.angular);
  }

  const radial = polarFactorTerm(term, 'dimA');
  const params = purePolarChirp(radial, 'dimA');
  let radialRequest = null, modular = false;
  if (params) {
    const { center, width, exponent } = params;
    const end = getPolarSampleCounts(dimX, dimY, centered).radial - 1;
    const distance = Math.max(Math.abs(center), Math.abs(end - center));
    const logError = exponent * (Math.log2(distance) - Math.log2(Math.abs(width)))
      + Math.log2(Math.PI * (exponent + 8) * 2 ** -23);
    if (logError > Math.log2(.001)) {
      modular = radialChirpPeriod(radial, dimX, dimY) !== 0;
      radialRequest = radialChirpTableRequest(radial, dimX, dimY, centered, true);
    }
  }
  const angularRequest = angularTableRequest(polarFactorTerm(term, 'dimB'), dimX, dimY, centered);
  if (!radialRequest && !angularRequest && !modular) return null;
  const combinedWork = (radialRequest?.workFraction ?? 0) + (angularRequest?.workFraction ?? 0);
  const error = radialRequest?.error ?? angularRequest?.error ?? (combinedWork > 1
    ? 'This combination of polar chirps exceeds the precision budget for this grid and power.' : null);
  return { mixed: true, dimA: radialRequest, dimB: angularRequest, error };
}
