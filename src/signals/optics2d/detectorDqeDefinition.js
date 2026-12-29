import { binaryExponent, scaleByPowerOfTwo } from '../../math/binaryParts.js';

export function detectorDqeParameterError(params = {}) {
  if (!Number.isFinite(params.meanSignal ?? 1)) return 'Mean detector signal must be finite';
  const quanta = params.quanta ?? 1;
  if (!Number.isFinite(quanta) || quanta <= 0) return 'Incident quanta per area must be positive and finite';
  return null;
}

export function detectorDqeCalibration(params = {}) {
  const error = detectorDqeParameterError(params);
  if (error) throw new RangeError(error);
  return { meanSignal: Math.abs(params.meanSignal ?? 1), quanta: params.quanta ?? 1 };
}

// Extreme unit conversions can make either product overflow or lose
// precision even when their ratio is near one. Combine exponents separately.
function scaledEfficiency(mtf, nps, mean, quanta) {
  const m = binaryExponent(mtf), n = binaryExponent(nps);
  const d = binaryExponent(mean), q = binaryExponent(quanta);
  const amplitude = scaleByPowerOfTwo(mean, -d) * scaleByPowerOfTwo(mtf, -m);
  const power = scaleByPowerOfTwo(quanta, -q) * scaleByPowerOfTwo(nps, -n);
  return scaleByPowerOfTwo(amplitude * amplitude / power, 2 * (m + d) - n - q);
}

/** Zero NPS stores zero as an invalid-bin marker. The editor marks those
 * bins separately so that a measured zero remains distinguishable. */
export function detectorDqeValue(mtf, nps, { meanSignal, quanta }) {
  if (!Number.isFinite(mtf) || mtf < 0 || !Number.isFinite(nps) || nps < 0) {
    throw new RangeError('DQE requires finite, nonnegative MTF and NPS samples');
  }
  if (mtf === 0 || nps === 0 || meanSignal === 0) return 0;
  const signal = meanSignal * mtf;
  const numerator = signal * signal, denominator = quanta * nps;
  const value = numerator >= 2 ** -1022 && denominator >= 2 ** -1022 &&
    Number.isFinite(numerator) && Number.isFinite(denominator)
    ? numerator / denominator
    : scaledEfficiency(mtf, nps, meanSignal, quanta);
  if (!Number.isFinite(value)) throw new RangeError('DQE exceeds the numerical range; check signal and area units');
  return value;
}

export function detectorDqeEquation(mtf, nps, params = {}, latex = true, formatNumber = String) {
  const number = latex ? formatNumber : String;
  const d = params.meanSignal ?? 1000, q = params.quanta ?? 1000;
  return latex ? `\\operatorname{DQE}_{\\bar d=${number(d)},\\,\\bar q=${number(q)}}\\!\\left[\\operatorname{Re}\\!\\left(${mtf}\\right),\\operatorname{Re}\\!\\left(${nps}\\right)\\right]`
    : `DQE(MTF=Re(${mtf}), NPS=Re(${nps}); mean=${number(d)}, quanta/area=${number(q)})`;
}
