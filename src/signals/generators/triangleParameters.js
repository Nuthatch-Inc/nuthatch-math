// Easton's TRI[(x-c)/b] is even in b. The editor exposes positive half-widths;
// authored models may use either sign, but zero has no defined scaled formula.
export function triangleParameters(params = {}) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? 32,
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Triangle amplitude and center must be finite numbers.');
  }
  if (!Number.isFinite(result.width) || result.width === 0) {
    throw new RangeError('Triangle width must be finite and nonzero.');
  }
  return result;
}
