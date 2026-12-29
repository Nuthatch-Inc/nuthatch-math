/**
 * ClipOp - Clip signal values to a specified range
 *
 * Hard clipping: Output = max(a, min(b, input))
 * Soft clipping: Output = center + range * tanh((input - center) / range)
 *   where center = (a + b) / 2, range = (b - a) / 2
 *
 * Applied separately to real and imaginary parts
 */

import { validateClipBounds, clipParameterError, clipParameters, UNSET_CLIP_MIN, UNSET_CLIP_MAX } from '../clipBounds.js';
import { clipEquation, clipLessonDefinition } from '../clipEquation.js';
import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';
import { clipMidpoint, clipHalfRange, softClipValue } from '../softClip.js';

export function getClipZeroOutput(params = {}) {
  const a = params.a ?? UNSET_CLIP_MIN;
  const b = params.b ?? UNSET_CLIP_MAX;
  return a === b ? a : params.soft
    ? softClipValue(0, a, b)
    : Math.max(a, Math.min(b, 0));
}

export class ClipOp extends UnaryOperation {
  constructor(params = {}) {
    super();
    validateClipBounds(params);
    this.params = {
      a: params.a ?? null,  // null = wide lower bound (-1e38)
      b: params.b ?? null,  // null = wide upper bound (1e38)
      soft: params.soft ?? false,
    };
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  /**
   * Execute clip into pre-allocated output buffers (zero allocation).
   * Used by the production evaluation path during parameter drag.
   *
   * @param {{ real: Float64Array, imag: Float64Array }} input - Input data
   * @param {{ real: Float64Array, imag: Float64Array }} output - Pre-allocated output buffers
   * @returns {{ real: Float64Array, imag: Float64Array, isRealOnly: boolean, dimension: number, zeroCentered: boolean }}
   */
  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const a = this.params.a ?? UNSET_CLIP_MIN;
    const b = this.params.b ?? UNSET_CLIP_MAX;
    const soft = this.params.soft;
    const dimension = input.real.length;

    if (a === b) {
      output.real.fill(a);
      output.imag.fill(a);
    } else if (soft) {
      const center = clipMidpoint(a, b);
      const range = clipHalfRange(a, b);
      for (let n = 0; n < dimension; n++) {
        output.real[n] = softClipValue(input.real[n], a, b, center, range);
        output.imag[n] = softClipValue(input.imag[n], a, b, center, range);
      }
    } else {
      for (let n = 0; n < dimension; n++) {
        output.real[n] = Math.max(a, Math.min(b, input.real[n]));
        output.imag[n] = Math.max(a, Math.min(b, input.imag[n]));
      }
    }

    const zeroOutput = getClipZeroOutput(this.params);
    output.isRealOnly = input.isRealOnly === true && zeroOutput === 0;
    output.isImagOnly = input.isImagOnly === true && zeroOutput === 0;
    output.name = `${soft ? 'softclip' : 'clip'}(${input.name || 'f'})`;
    copySampleGrid(input, output);
    return output;
  }

  getEquation(inputVar = 'f') {
    return clipEquation(inputVar, this.params);
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    validateClipBounds({
      a: params.a === undefined ? this.params.a : params.a,
      b: params.b === undefined ? this.params.b : params.b,
      soft: params.soft === undefined ? this.params.soft : params.soft,
    });
    if (params.a !== undefined) this.params.a = params.a;
    if (params.b !== undefined) this.params.b = params.b;
    if (params.soft !== undefined) this.params.soft = params.soft;
  }

  clone() {
    return new ClipOp(this.getParams());
  }

  static getParameterError(params) { return clipParameterError(params); }

  static getMetadata() {
    return {
      id: 'clip',
      name: 'Clip',
      symbol: 'clip(f)',
      description: 'Clip signal values to a specified range [a, b]',
      category: 'Nonlinear',
      docPath: '/operationdoc/clip.md',
      ...clipLessonDefinition,
      parameters: clipParameters(),
    };
  }
}
