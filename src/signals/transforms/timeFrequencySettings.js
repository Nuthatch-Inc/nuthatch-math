export function chirpletWindowLength(length, dimension) {
  if (length > 0 && length <= dimension) return length;
  // At 256 samples use 64, so a new signal shows 13 overlapping frames.
  const target = 2 ** Math.round(Math.log2(4 * Math.sqrt(dimension)));
  return Math.min(dimension, target, 256);
}

export const spectrogramWindows = {
  hann: 'Hann', hamming: 'Hamming', blackman: 'Blackman', gaussian: 'Gaussian', rect: 'Rectangular',
};

// At length two both endpoints of these symmetric tapers are zero.
export function availableTaper(window, length) {
  return length !== 2 || (window !== 'hann' && window !== 'blackman');
}

// Use the picker schema for missing fields in a file. Newly inserted
// operations always write explicit sizes adapted to the signal below.
export const frameDefaults = { window: 'hann', windowLength: 256, hopSize: 64 };
export const chirpletDefaults = { ...frameDefaults, window: 'gaussian', betaCount: 9, betaMax: 1 };
export function frameParameters(params) {
  return {
    window: params?.window ?? frameDefaults.window,
    windowLength: params?.windowLength ?? frameDefaults.windowLength,
    hopSize: params?.hopSize ?? frameDefaults.hopSize,
  };
}

// Materialize the automatic size once when an operation is inserted.
// Later source edits must preserve the authored frame and hop settings.
export function defaultSpectrogramParameters(dimension) {
  const windowLength = chirpletWindowLength(0, dimension);
  return {
    window: availableTaper('hann', windowLength) ? 'hann' : 'rect',
    windowLength,
    hopSize: Math.max(1, Math.floor(windowLength / 4)),
  };
}
