import { FILTER_OPERATION_DEFINITION } from '../filterEquations.js';
/**
 * HighpassFilterOp - Apply highpass filter to a signal
 *
 * Passes frequencies above cutoff, attenuates frequencies below.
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
 * - cutoff: number - Normalized cutoff frequency (0 to 0.5, where 0.5 is Nyquist)
 * - shape: string - Filter shape ('rectangular', 'gaussian', 'butterworth', 'cosine')
 * - rolloff: number - Roll-off width (normalized, for smooth shapes)
 * - order: number - Filter order (for Butterworth)
 */

import { FrequencyFilterOp, frequencyFilterMetadata } from '../FrequencyFilterOp.js';

export class HighpassFilterOp extends FrequencyFilterOp {
  constructor(params = {}) {
    super('highpass', params);
  }

  static getMetadata() {
    return {
      id: 'highpass',
      name: 'Highpass Filter',
      symbol: 'HP',
      description: 'Apply highpass filter. Passes frequencies above cutoff, attenuates frequencies below. Supports multiple filter shapes.',
      category: 'Filter',
      docPath: '/operationdoc/highpass.md',
      mathDefinition: FILTER_OPERATION_DEFINITION,
      parameters: frequencyFilterMetadata('highpass'),
    };
  }
}
