import { requireChannel, imaginaryChannel } from './validation.js';
import { fillMagnitudePhase, fillRealImag } from './signals/complexRepresentations.js';
export { complexPhase, complexMagnitude, complexSquaredMagnitude, complexAmplitudeDecibels,
  fillMagnitudePhase, fillRealImag } from './signals/complexRepresentations.js';
export { PhaseUnwrapper1D } from './signals/PhaseUnwrapper1D.js';
export { complexExponentialInto } from './signals/complexExponential.js';
export { complexPowerInto } from './signals/complexPower.js';
export { complexReciprocalInto } from './signals/complexReciprocal.js';
export { principalSquareRootInto } from './signals/complexSquareRoot.js';
export { complexSquareInto } from './signals/complexSquare.js';
export { complexUnitPhasorInto } from './signals/complexUnitPhasor.js';

// Accept complete signal and field results. The sample order is unchanged.
export function toPolar({ real, imag }) {
  requireChannel('real', real);
  const magnitude = new Float64Array(real.length);
  const phase = new Float64Array(real.length);
  fillMagnitudePhase({ real, imag: imaginaryChannel(real, imag), mag: magnitude, phase });
  return { magnitude, phase };
}

export function toCartesian({ magnitude, phase }) {
  requireChannel('magnitude', magnitude);
  requireChannel('phase', phase, magnitude.length);
  const real = new Float64Array(magnitude.length);
  const imag = new Float64Array(magnitude.length);
  fillRealImag(magnitude, phase, real, imag);
  return { real, imag };
}
