/**
 * ScaleOp - Scale a complex signal by a complex factor
 *
 * Output = input × (scaleReal + i·scaleImag)
 * (a+bi)(c+di) = (ac-bd) + i(ad+bc)
 */

import { boundedProductSum, needsProductScaling, productSumQuotient } from '../../../math/binaryParts.js';
import { finiteAffineParameters, affineEquation, affinePlainEquation } from '../affineParameters.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

export class ScaleOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    this.params = finiteAffineParameters(params, { scaleReal: 1, scaleImag: 0 });
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  getEquation(inputVar = 'f') {
    return affineEquation('scale', inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    this.params = finiteAffineParameters(params, this.params);
  }

  clone() {
    return new ScaleOp(this.getParams());
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const scaleReal = this.params.scaleReal ?? 1;
    const scaleImag = this.params.scaleImag ?? 0;
    const dimension = input.real.length;

    const zeroScale = scaleReal === 0 && scaleImag === 0;
    let zeroScaleIsReal = zeroScale;

    if (scaleImag === 0) {
      // A real scalar acts on each component separately, including signed zero.
      for (let i = 0; i < dimension; i++) {
        output.real[i] = input.real[i] * scaleReal;
        const imag = input.imag[i] * scaleReal;
        output.imag[i] = imag;
        // A zero multiplier produces NaN for an infinite or undefined component.
        if (zeroScaleIsReal && Number.isNaN(imag)) zeroScaleIsReal = false;
      }
    } else if (scaleReal === 0) {
      for (let i = 0; i < dimension; i++) {
        output.real[i] = -input.imag[i] * scaleImag;
        output.imag[i] = input.real[i] * scaleImag;
      }
    } else {
      const extremeGain = needsProductScaling(scaleReal) || needsProductScaling(scaleImag);
      for (let i = 0; i < dimension; i++) {
        const a = input.real[i];
        const b = input.imag[i];
        if (a === 0 || b === 0 || !Number.isFinite(a) || !Number.isFinite(b)) {
          // Keep signed zeros and nonfinite components on the direct path.
          output.real[i] = a * scaleReal - b * scaleImag;
          output.imag[i] = a * scaleImag + b * scaleReal;
        } else if (extremeGain || needsProductScaling(a) || needsProductScaling(b)) {
          // As in Multiply, combine the products before restoring their scale.
          output.real[i] = productSumQuotient(a, scaleReal, -b, scaleImag, 1, 0);
          output.imag[i] = productSumQuotient(a, scaleImag, b, scaleReal, 1, 0);
        } else {
          output.real[i] = boundedProductSum(a, scaleReal, -b, scaleImag);
          output.imag[i] = boundedProductSum(a, scaleImag, b, scaleReal);
        }
      }
    }

    output.name = affinePlainEquation('scale', input.name || 'f', this.params);
    output.isRealOnly = zeroScale ? zeroScaleIsReal
      : (input.isRealOnly === true && scaleImag === 0) || (input.isImagOnly === true && scaleReal === 0);
    output.isImagOnly = !zeroScale && !output.isRealOnly &&
      ((input.isImagOnly === true && scaleImag === 0) || (input.isRealOnly === true && scaleReal === 0));
    copySampleGrid(input, output);
    return output;
  }

  static getMetadata() {
    return {
      id: 'scale',
      name: 'Scale',
      symbol: 'c \\cdot f',
      description: 'Scale a complex signal by a complex constant factor',
      category: 'Math',
      docPath: '/operationdoc/scale.md',
      mathDefinition: '(c_{re} + \\imagunit \\, c_{im}) \\cdot f',
      parameters: [
        {
          name: 'scaleReal',
          displayName: 'Real part of multiplier',
          type: 'number',
          default: 1,
        },
        {
          name: 'scaleImag',
          displayName: 'Imaginary part of multiplier',
          type: 'number',
          default: 0,
        },
      ],
    };
  }
}
