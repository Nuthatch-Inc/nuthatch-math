import { correlationEquation } from '../correlationEquation.js';
/**
 * AutoCorrelateOp - Auto-correlation of a signal with itself
 *
 * Auto-correlation: f ⋆ f = IFFT(|FFT(f)|²)
 *
 * This measures the similarity between a signal and shifted versions of itself.
 * The raw sum peaks at zero lag and equals the signal energy there.
 * Averaging over a different number of pairs at each lag can move the peak.
 */

import { productBoundary, productBoundaryParameter, pairAverageOption } from '../correlationParameters.js';
import { validateAutoCorrelationNormalization } from '../normalizeCorrelationInput.js';
import { UnaryOperation } from '../UnaryOperation.js';
import { executeSelfProduct, productLength } from '../binary/CircularProductWorkspace.js';
import { createInPlaceFFT1DWorkspace } from '../../FFT1D.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class AutoCorrelateOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = {
      boundary: productBoundary(params.boundary),
      normalize: validateAutoCorrelationNormalization(params.normalize ?? 'coefficient', 1),
    };
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const dimension = input.real.length;
    const boundary = productBoundary(this.params.boundary);
    const length = productLength(dimension, boundary);
    if (this.fftWorkspace?.realIn.length !== length) {
      this.fftWorkspace = createInPlaceFFT1DWorkspace(length);
    }
    const normalize = validateAutoCorrelationNormalization(this.params.normalize, 1);
    const zeroCentered = input.zeroCentered ?? true;
    executeSelfProduct(input, output, this.fftWorkspace, this.fftWorkspace, {
      zeroCentered, boundary, conjugateReference: true, outputScale: normalize === 'biased' ? 1 / dimension : 1,
      pairAverage: normalize === pairAverageOption.value,
      signalNormalization: normalize === 'coefficient' ? 'energy' : undefined,
    });

    const name = input.name || 'f';
    const outputName = `R(${name})`;
    output.dimension = dimension;
    output.zeroCentered = zeroCentered;
    output.name = outputName;
    output.isRealOnly = input.isRealOnly === true || input.isImagOnly === true;
    output.isImagOnly = false;
    return output;
  }

  getEquation(inputVar = 'f') {
    return correlationEquation('autocorrelate', inputVar, inputVar, this.params.normalize, this.params.boundary);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const boundary = productBoundary(params.boundary === undefined ? this.params.boundary : params.boundary);
    if (params.normalize !== undefined) this.params.normalize = validateAutoCorrelationNormalization(params.normalize, 1);
    this.params.boundary = boundary;
  }

  clone() {
    return new AutoCorrelateOp(this.getParams());
  }

  static getMetadata() {
    return {
      id: 'autocorrelate',
      name: 'Auto-Correlation',
      symbol: 'R',
      description: 'Auto-correlation of a signal with itself',
      category: 'Correlation',
      docPath: '/operationdoc/autocorrelation.md',
      mathDefinition: 'R_{ff}(\\tau)',
      getMathDefinition: ({ normalize, boundary } = {}) => correlationEquation('autocorrelate', 'f', 'f', normalize, boundary),
      parameters: [
        {
          name: 'normalize',
          displayName: 'Normalization',
          type: 'select',
          options: [
            { value: 'none', label: 'None (raw output)' },
            { value: 'biased', label: 'Average (÷N)' },
            pairAverageOption,
            { value: 'coefficient', label: 'Coefficient (peak = 1)' },
          ],
          default: 'coefficient',
        },
        productBoundaryParameter(),
      ],
    };
  }
}
