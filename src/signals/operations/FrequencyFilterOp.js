import { filterFFT1D, publishedFFTFrame, createInPlaceFFT1DWorkspace, restoreIndependentChannels1D } from '../FFT1D.js';
import { UnaryOperation, copySampleGrid } from './UnaryOperation.js';
import { filterEquation } from './filterEquations.js';
import { filterParameters } from './filterParameters.js';
import { createFilterResponse, SHAPE_PARAM_METADATA, ROLLOFF_PARAM_METADATA, ORDER_PARAM_METADATA } from './filterShapes.js';
import { validatePointwiseBuffers } from './validatePointwiseBuffers.js';

export function frequencyFilterMetadata(kind, detailed = false) {
  const range = { type: 'number', min: 0, max: 0.5, step: 0.01 };
  const units = '0 to 0.5 cycles per sample';
  const cutoffs = kind === 'bandpass' ? [
    {
      ...range, name: 'lowCutoff', displayName: 'Low Cutoff', default: 0.1, maxParameter: 'highCutoff',
      description: detailed ? 'Low normalized cutoff frequency (0 to 0.5)' : units,
    },
    {
      ...range, name: 'highCutoff', displayName: 'High Cutoff', default: 0.4, minParameter: 'lowCutoff',
      description: detailed ? 'High normalized cutoff frequency (0 to 0.5)' : units,
    },
  ] : [
    {
      ...range, name: 'cutoff', displayName: 'Cutoff', default: 0.25,
      description: detailed ? 'Normalized cutoff frequency (0 to 0.5, where 0.5 is Nyquist)' : units,
    },
  ];
  return [
    ...cutoffs,
    { ...SHAPE_PARAM_METADATA, displayName: 'Shape' },
    { ...ROLLOFF_PARAM_METADATA, displayName: 'Rolloff' },
    { ...ORDER_PARAM_METADATA, displayName: 'Order' },
  ];
}

function applyGain({ real, imag }, zeroCentered, gainAt) {
  const dimension = real.length, half = dimension >> 1;
  // A real even response has the same gain at ±k. DC and the even-length
  // Nyquist bin are each their own partner and must be scaled just once.
  const pairSum = zeroCentered ? 2 * half : dimension;
  for (let i = 0; i <= half; i++) {
    const gain = gainAt(zeroCentered ? half - i : i);
    real[i] *= gain;
    imag[i] *= gain;
    const j = pairSum - i;
    if (j !== i && j < dimension) {
      real[j] *= gain;
      imag[j] *= gain;
    }
  }
}

/** Real, even responses share one FFT workspace and channel contract. */
export class EvenFrequencyFilterOp extends UnaryOperation {
  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  applyFrequencyResponse(input, output, zeroCentered, gainAt, onSpectrum) {
    const dimension = input.real.length;
    if (this.fftWorkspace?.realIn.length !== dimension) {
      this.fftWorkspace = createInPlaceFFT1DWorkspace(dimension);
    }
    const frame = publishedFFTFrame(input);
    const bands = filterFFT1D(input.real, input.imag, zeroCentered, this.fftWorkspace, output, applyGain, gainAt, frame, onSpectrum);
    if (bands) restoreIndependentChannels1D(bands, output);
  }

  executeInto(input, output, onSpectrum) {
    validatePointwiseBuffers(input, output);
    const zeroCentered = input.zeroCentered ?? true;
    this.filter(input, output, zeroCentered, onSpectrum);
    // A real, even transfer function cannot mix the time-domain channels.
    if (input.isImagOnly === true) output.real.fill(0);
    if (input.isRealOnly === true) output.imag.fill(0);
    copySampleGrid(input, output);
    output.isRealOnly = input.isRealOnly === true;
    output.isImagOnly = input.isImagOnly === true;
    output.name = this.outputName(input.name || 'f');
    return output;
  }
}

export class FrequencyFilterOp extends EvenFrequencyFilterOp {
  constructor(kind, params) {
    super(params);
    this.kind = kind;
    Object.assign(this, filterParameters(kind, params));
  }

  // A source edit changes the Fourier samples, but the gain depends only
  // on the filter and the absolute bin. Wait for a repeat before storing a
  // table so dragging a cutoff doesn't allocate a new one on every frame.
  responseFor(dimension) {
    const last = this.response;
    if (last?.dimension === dimension && last.kind === this.kind &&
        Object.keys(last.params).every(key => last.params[key] === this[key])) {
      if (!last.lookup) {
        const gains = new Float64Array(Math.floor(dimension / 2) + 1);
        for (let k = 0; k < gains.length; k++) gains[k] = last.evaluate(k);
        last.lookup = k => gains[k];
      }
      return last.lookup;
    }

    const evaluate = createFilterResponse(this.kind, this, dimension);
    // A rectangular mask already costs just a comparison or two.
    this.response = this.shape === 'rectangular' ? null
      : { dimension, kind: this.kind, params: this.getParams(), evaluate };
    return evaluate;
  }

  filter(input, output, zeroCentered, onSpectrum) {
    this.applyFrequencyResponse(input, output, zeroCentered, this.responseFor(input.real.length), onSpectrum);
  }

  outputName(inputName) {
    const label = this.kind[0].toUpperCase() + this.kind.slice(1);
    const cutoffs = this.kind === 'bandpass' ? `${this.lowCutoff}, ${this.highCutoff}` : this.cutoff;
    const shape = this.shape === 'rectangular' ? '' : `, ${this.shape}`;
    return `${label}[${inputName}, ${cutoffs}${shape}]`;
  }

  getEquation(inputVar = 'f') {
    return filterEquation(this.kind, inputVar, this.getParams(), true);
  }

  getParameterMetadata() {
    return frequencyFilterMetadata(this.kind, true);
  }

  getParams() {
    const cutoffs = this.kind === 'bandpass'
      ? { lowCutoff: this.lowCutoff, highCutoff: this.highCutoff }
      : { cutoff: this.cutoff };
    return { ...cutoffs, shape: this.shape, rolloff: this.rolloff, order: this.order };
  }

  setParams(params) {
    Object.assign(this, filterParameters(this.kind, params, this.getParams()));
  }

  clone() {
    return new this.constructor(this.getParams());
  }
}
