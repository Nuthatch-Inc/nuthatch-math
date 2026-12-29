import { FILTER_OPERATION_DEFINITION } from '../filterEquations.js';
/**
 * BandpassFilterOp - Apply bandpass filter to a signal
 *
 * Passes frequencies between low and high cutoffs, attenuates frequencies outside.
 * The filter is applied in the frequency domain by multiplying
 * the FFT with a transfer function.
 *
 * Supports multiple filter shapes:
 * - rectangular: Ideal brick-wall (hard cutoff)
 * - gaussian: Flat passband with supergaussian roll-off
 * - butterworth: Maximally flat passband
 * - cosine: Raised cosine roll-off
 *
 * Parameters:
 * - lowCutoff: number - Low normalized cutoff frequency (0 to 0.5)
 * - highCutoff: number - High normalized cutoff frequency (0 to 0.5)
 * - shape: string - Filter shape ('rectangular', 'gaussian', 'butterworth', 'cosine')
 * - rolloff: number - Roll-off width (normalized, for smooth shapes)
 * - order: number - Filter order (for Butterworth)
 */

import { FrequencyFilterOp, frequencyFilterMetadata } from '../FrequencyFilterOp.js';

export class BandpassFilterOp extends FrequencyFilterOp {
  constructor(params = {}) {
    super('bandpass', params);
  }

  static getMetadata() {
    return {
      id: 'bandpass',
      name: 'Bandpass Filter',
      symbol: 'BP',
      description: 'Apply bandpass filter. Passes frequencies between low and high cutoffs. Supports multiple filter shapes.',
      category: 'Filter',
      docPath: '/operationdoc/bandpass.md',
      mathDefinition: FILTER_OPERATION_DEFINITION,
      parameters: frequencyFilterMetadata('bandpass'),
    };
  }
}
