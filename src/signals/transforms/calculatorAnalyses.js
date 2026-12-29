// Calculator analyses consume a vector and publish a field. Keep this
// allowlist independent of the experimental Transform Viewer registry.
import { wignerDefinition, wignerSmoothing } from './wignerSmoothing.js';
import { isPow2 } from '../fftDimension.js';
import { availableTaper, chirpletDefaults, defaultSpectrogramParameters, frameParameters, spectrogramWindows } from './timeFrequencySettings.js';

export class AnalysisParameterError extends Error {}

// Express exactly what the calculator controls mean. In particular, do not
// forward a hidden FFT length or a raw formula from an imported document.
export function spectrogramParameters(params) {
  const frame = frameParameters(params);
  const { window, windowLength, hopSize } = frame;
  if (typeof window !== 'string' || !Object.hasOwn(spectrogramWindows, window)) {
    throw new AnalysisParameterError('Choose a window from the list.');
  }
  if (![windowLength, hopSize].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new AnalysisParameterError('Use positive whole numbers for the window length and hop size.');
  }
  if (!availableTaper(window, windowLength)) {
    throw new AnalysisParameterError('At length 2 this window gives both samples zero weight. Choose Rectangular or change the length.');
  }
  return frame;
}

export function chirpletParameters(params) {
  const frame = spectrogramParameters({ ...params, window: params?.window ?? chirpletDefaults.window });
  const betaCount = params?.betaCount ?? chirpletDefaults.betaCount;
  const betaMax = params?.betaMax ?? chirpletDefaults.betaMax;
  if (!Number.isInteger(betaCount) || betaCount < 1 || betaCount > 65 ||
      !Number.isFinite(betaMax) || betaMax < 0) {
    throw new AnalysisParameterError('Use 1 to 65 rates and a finite, nonnegative maximum.');
  }
  return { ...frame, betaCount, betaMax };
}

function quadraticInputDefaults(input) {
  return { useAnalytic: input ? !!input.isRealOnly : true };
}

// A missing field follows the input. Leave invalid saved values intact so
// validation can report them instead of silently changing the calculation.
export function withInputDefaults(params, defaults) {
  if (!defaults) return params;
  const effective = { ...params };
  for (const key of Object.keys(defaults)) {
    if (effective[key] === undefined) effective[key] = defaults[key];
  }
  return effective;
}

function quadraticParameters(params, input, name) {
  if (input.real && !isPow2(input.real.length)) {
    throw new AnalysisParameterError('Choose a power-of-two dimension, such as 256, for this analysis.');
  }
  const { useAnalytic } = withInputDefaults(params, quadraticInputDefaults(input));
  if (typeof useAnalytic !== 'boolean') throw new AnalysisParameterError('Check the analytic signal setting.');
  if (useAnalytic && !input.isRealOnly) {
    throw new AnalysisParameterError(`In Edit, select ${name}. Turn off Analytic signal to keep both channels of this complex input.`);
  }
  return { useAnalytic };
}

const quadratic = {
  backend: 'worker',
  // The input may be connected after the operation, or change while live.
  // Only a deliberate checkbox edit belongs in the saved parameters.
  defaults: () => ({}),
  inputDefaults: quadraticInputDefaults,
};

const definitions = {
  frft: {
    name: 'Fractional Fourier Transform',
    symbol: '\\mathcal{F}^{\\alpha}',
    mathDefinition: '\\mathcal{F}^{\\alpha}\\{f(x)\\}',
    backend: 'gpu',
  },
  spectrogram: {
    name: 'Spectrogram',
    symbol: '|\\mathrm{STFT}|^2',
    mathDefinition: 'P[m,k]=|\\mathrm{STFT}_{w,H}\\{f\\}[m,k]|^2',
    backend: 'worker',
    value: 'power',
    defaults: defaultSpectrogramParameters,
    parameters: spectrogramParameters,
  },
  wdf: {
    name: 'Wigner-Ville Distribution',
    symbol: 'W_f',
    mathDefinition: wignerDefinition({}),
    getMathDefinition: wignerDefinition,
    ...quadratic,
    parameters(params, input) {
      const signal = quadraticParameters(params, input, definitions.wdf.name);
      try { return { ...signal, ...wignerSmoothing(params) }; }
      catch (error) { throw new AnalysisParameterError(error.message); }
    },
    value: 'distribution',
  },
  ambiguity: {
    name: 'Ambiguity Function',
    symbol: 'A_f',
    mathDefinition: 'A_z[r,k]=\\sum_n {z[n+r]}\\,\\allowbreak {z^*[n-r]}\\,\\allowbreak e^{-2\\pi \\imagunit kn/N}',
    ...quadratic,
    parameters: (params, input) => quadraticParameters(params, input, definitions.ambiguity.name),
    value: 'complex',
  },
  chirplet: {
    name: 'Chirplet Energy Map',
    symbol: '\\max_{\\beta}|C|^2',
    mathDefinition: 'E[m,k]=\\max_{\\beta} \\left|C_{\\beta}[m,k]\\right|^2',
    backend: 'worker',
    value: 'maximum-energy',
    defaults: n => ({ ...chirpletDefaults, ...defaultSpectrogramParameters(n), window: chirpletDefaults.window }),
    parameters: chirpletParameters,
  },
};

export const calculatorAnalysisIds = Object.keys(definitions);
export function calculatorAnalysis(id) {
  return Object.hasOwn(definitions, id) ? definitions[id] : null;
}
export function isAnalysisResult(result) {
  return result?.kind === 'stack2d' && !!calculatorAnalysis(result.operationId);
}
export function analysisPlacementError(id) {
  return new Error(calculatorAnalysis(id).name +
    ' produces a 2D field and must remain the outermost operation. Use Operator 2D to process the result.');
}
