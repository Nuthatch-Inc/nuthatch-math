import { sampleMean } from '../../sampleStatistics.js';
import { validateFFTLength } from '../../fftDimension.js';
import { EvenFrequencyFilterOp } from '../FrequencyFilterOp.js';
import { waveletBins, waveletDefaults, waveletEquation, waveletParameterError, waveletSymbol } from '../waveletBand.js';

const parameters = [
  {
    name: 'level', displayName: 'Level', type: 'integer', default: 1, min: 1, max: 64, step: 1,
    description: 'Level 1 starts at Nyquist.',
  },
  {
    name: 'ratio', displayName: 'Edge ratio', type: 'number', default: 2, min: 1.01, max: 64, step: .01,
    description: 'Outer ÷ inner. A ratio of 2 spans an octave.',
  },
  {
    name: 'output', displayName: 'Output', type: 'select', default: 'band',
    options: [{ value: 'band', label: 'Band' }, { value: 'low', label: 'Low remainder' }],
    description: 'The low remainder includes the mean.',
  },
];

function definition({ level = 1, output = 'band' } = {}) {
  if (waveletParameterError({ level, output })) return '?';
  const rule = output === 'low' ? '|k|\\le b_{' + level + '}'
    : 'b_{' + level + '}<|k|\\le b_{' + (level - 1) + '}';
  return '\\begin{gathered}b_m=N/(2r^m)\\\\' + rule + '\\end{gathered}';
}

/** Shannon bands of a periodic record, with no decimation or resampling. */
export class WaveletBandOp extends EvenFrequencyFilterOp {
  constructor(params) {
    super({ ...waveletDefaults });
    this.setParams(params);
  }

  static getParameterError(params) {
    return waveletParameterError(params);
  }

  setParams({ level = this.params.level, ratio = this.params.ratio, output = this.params.output } = {}) {
    const error = waveletParameterError({ level, ratio, output });
    if (error) throw new RangeError(error);
    if (this.params.level === level && this.params.ratio === ratio && this.params.output === output) return;
    this.params = { level, ratio, output };
    this.response = null;
  }

  filter(input, output, zeroCentered) {
    const n = input.real.length;
    if (this.response?.length !== n) {
      validateFFTLength(n);
      const { first, last } = waveletBins(n, this.params);
      this.response = {
        length: n, first, last,
        gainAt: bin => bin >= first && bin <= last ? 1 : 0,
      };
    }
    const { first, last, gainAt } = this.response;
    // A fine band need not intersect any Fourier bin. Once only DC
    // remains, its inverse is exactly the mean at every sample.
    if (first > last) {
      output.real.fill(0);
      output.imag.fill(0);
    } else if (last === 0) {
      output.real.fill(sampleMean(input.real));
      output.imag.fill(sampleMean(input.imag));
    } else {
      this.applyFrequencyResponse(input, output, zeroCentered, gainAt);
    }
  }

  outputName(name) { return waveletEquation(name, this.params, false); }
  getEquation(input = 'f') { return waveletEquation(input, this.params); }
  getParameterMetadata() { return parameters; }

  static getMetadata() {
    return {
      id: 'wavelet-band', name: 'Wavelet Band', symbol: waveletSymbol(),
      description: 'Separate one frequency band or the low remainder of a Shannon wavelet decomposition.',
      category: 'Filter', docPath: '/operationdoc/wavelet-band.md',
      mathDefinition: definition(), getMathDefinition: definition,
      complexNote: 'Keep both signs of each frequency in this range. The edge ratio is r.',
      parameters,
    };
  }
}
