/**
 * stackTransforms.js - 1D -> 2D time-frequency transform bridge.
 *
 * The five time-frequency transforms take a 1D signal and produce a 2D field
 * (a "stack"): a fractional-Fourier angle stack, a spectrogram, a Wigner-Ville
 * distribution, an ambiguity function, and a chirplet energy map. FrFT has a
 * registered shape-changing Operation1D executor. Signal 1D and the development
 * viewer share the chirplet analysis. The array producers below do not act
 * as operation-chain executors.
 *
 * FrFT supplies picker metadata here; computation uses GPUFractionalFourierExecutor.
 * The remaining array transforms are described with their doc key,
 * UI metadata, parameter schema, and a `compute(real, imag, params)` producer
 * that returns a uniform 2D result:
 *
 *   {
 *     real:  Float64Array,   // length dimX * dimY, row-major (index = row*dimX + col)
 *     imag:  Float64Array,   // zeros when isRealOnly
 *     dimX:  number,         // columns  (inner/fast axis)
 *     dimY:  number,         // rows     (outer/slow axis)
 *     isRealOnly: boolean,
 *     axisX: string,         // label for the column axis
 *     axisY: string,         // label for the row axis
 *     meta:  object,         // transform-specific extras (alphas, hop, etc.)
 *   }
 *
 * The row-major layout matches the 2D apps' accumulator convention, so a Stage 5
 * visualization can upload `real`/`imag` directly. The producers delegate to the
 * already-tested cores and do not re-derive any math.
 */

import { chirpletDefaults, frameDefaults, spectrogramWindows } from './timeFrequencySettings.js';
import { frftParameters } from './frftParameters.js';
import { realStackField } from './realStackField.js';
import { computeSpectrogram } from './stft.js';
import { wignerControls } from './wignerSmoothing.js';
import { computeWignerVille } from './wignerVille.js';
import { computeAmbiguity } from './ambiguity.js';
import { startChirpletProjection } from './chirplet.js';

function frameControls(defaults) {
  return [
    { name: 'windowLength', displayName: 'Window length', type: 'integer', step: 1, default: defaults.windowLength, min: 1 },
    { name: 'hopSize', displayName: 'Hop size', type: 'integer', step: 1, default: defaults.hopSize, min: 1 },
    { name: 'window', displayName: 'Window', type: 'select', default: defaults.window, options: Object.keys(spectrogramWindows) },
  ];
}

/** Build a uniform real-only 2D result from a row-major data array. */
function realResult(data, dimX, dimY, axisX, axisY, meta = {}) {
  return realStackField({ real: data, dimX, dimY, axisX, axisY, meta });
}

/** Build a uniform complex 2D result from row-major real/imag arrays. */
function complexResult(real, imag, dimX, dimY, axisX, axisY, meta = {}) {
  return { real, imag, dimX, dimY, isRealOnly: false, axisX, axisY, meta };
}

/**
 * Registry of stack transforms, keyed by documentation key.
 * Each entry: { docKey, name, category, description, parameters, compute }.
 */
export const STACK_TRANSFORMS = {
  frft: {
    docKey: 'frft',
    name: 'Fractional Fourier Transform',
    category: 'Time-Frequency',
    description:
      'Stack of fractional Fourier transforms across rotation angles, sweeping from the signal toward its spectrum.',
    parameters: frftParameters,
    // FrFT uses its GPU-resident executor and result contract in every runtime
    // caller. Keeping a second array producer here would bypass that math.
    compute() {
      throw new Error('FrFT requires GPUFractionalFourierExecutor.');
    },
  },

  spectrogram: {
    docKey: 'spectrogram',
    name: 'Spectrogram',
    category: 'Time-Frequency',
    description: 'Squared magnitude of the short-time Fourier transform (time vs frequency).',
    parameters: frameControls(frameDefaults),
    compute(real, imag, params = {}) {
      const r = computeSpectrogram(real, imag, params);
      return realResult(r.data, r.bins, r.frames, 'frequency bin', 'time frame');
    },
  },

  wdf: {
    docKey: 'wdf',
    name: 'Wigner-Ville Distribution',
    category: 'Time-Frequency',
    description: 'Compare the signed distribution with lag and time smoothing. Requires a power-of-two length.',
    parameters: [
      { name: 'useAnalytic', displayName: 'Analytic signal', type: 'boolean', default: true },
      ...wignerControls,
    ],
    compute(real, imag, params = {}) {
      const r = computeWignerVille(real, imag, params);
      return realResult(r.data, r.freqs, r.times, 'frequency k/(2N), cycles/sample', 'time sample n');
    },
  },

  ambiguity: {
    docKey: 'ambiguity',
    name: 'Ambiguity Function',
    category: 'Time-Frequency',
    description: 'Joint time-lag / Doppler correlation surface (requires power-of-two length).',
    parameters: [
      { name: 'useAnalytic', displayName: 'Analytic signal', type: 'boolean', default: true },
    ],
    compute(real, imag, params = {}) {
      const r = computeAmbiguity(real, imag, params);
      return complexResult(r.real, r.imag, r.dopplers, r.lags, 'Doppler k/N, cycles/sample',
        'half-lag r (delay = 2r samples)', { magnitude: r.magnitude });
    },
  },

  chirplet: {
    docKey: 'chirplet',
    name: 'Chirplet Energy Map',
    category: 'Time-Frequency',
    description: 'Time-frequency energy after matching each cell to its best chirp rate (the chirplet ridge).',
    parameters: [
      { name: 'betaCount', displayName: 'Chirp-rate count', type: 'integer', step: 1, default: chirpletDefaults.betaCount, min: 1, max: 65 },
      { name: 'betaMax', displayName: 'Max chirp rate', type: 'number', default: chirpletDefaults.betaMax, min: 0 },
      ...frameControls(chirpletDefaults),
    ],
    compute(real, imag, params = {}) {
      const projection = startChirpletProjection(real, imag, params);
      let field;
      do { field = projection.advance(); } while (!field);
      const { bins, frames, magnitude, betas, ridgeBeta, tied } = field;
      const energy = magnitude.map(value => {
        const power = value * value;
        if (!Number.isFinite(power)) throw new Error('Chirplet energy exceeds the numerical range.');
        return power;
      });
      return realResult(energy, bins, frames, 'dechirped frequency bin', 'time frame', {
        betas, ridgeBeta: ridgeBeta ?? new Float64Array(energy.length), tied,
      });
    },
  },
};

/** Doc keys of all stack transforms. */
export const STACK_TRANSFORM_KEYS = Object.keys(STACK_TRANSFORMS);

/** Get a stack-transform descriptor by doc key (or null). */
export function getStackTransform(docKey) {
  return STACK_TRANSFORMS[docKey] ?? null;
}

/** True when the doc key names a 1D -> 2D stack transform. */
export function isStackTransform(docKey) {
  return Object.prototype.hasOwnProperty.call(STACK_TRANSFORMS, docKey);
}

/**
 * Compute a stack transform by doc key.
 * @param {string} docKey - One of STACK_TRANSFORM_KEYS.
 * @param {Float64Array} real - Input real part.
 * @param {Float64Array|null} imag - Input imaginary part (null for real input).
 * @param {Object} [params] - Transform parameters.
 * @returns {{real:Float64Array,imag:Float64Array,dimX:number,dimY:number,isRealOnly:boolean,axisX:string,axisY:string,meta:object}}
 */
export function computeStackTransform(docKey, real, imag, params = {}) {
  const t = getStackTransform(docKey);
  if (!t) throw new Error(`Unknown stack transform: ${docKey}`);
  if (!real || real.length === 0) throw new Error(`Stack transform ${docKey} requires a non-empty input`);
  return t.compute(real, imag, params);
}

/** Lightweight metadata list for pickers (no compute functions). */
export function getStackTransformMetadata() {
  return STACK_TRANSFORM_KEYS.map((docKey) => {
    const t = STACK_TRANSFORMS[docKey];
    return {
      docKey,
      name: t.name,
      category: t.category,
      description: t.description,
      parameters: t.parameters,
    };
  });
}
