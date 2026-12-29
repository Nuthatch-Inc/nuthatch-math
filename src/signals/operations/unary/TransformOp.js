import { Lanczos8Kernel, sampleInterpolated1D } from '../../sampleInterpolated1D.js';
import { indexOrigin1D } from '../../transformAxis.js';
import { binary64Units, divideBinary64Units } from '../../../math/binaryParts.js';
import { transformParameters, TRANSFORM_INTERPOLATIONS } from '../spatialTransformParameters.js';
import { spatialTransformEquation } from '../spatialTransformEquations.js';

/**
 * TransformOp - Apply spatial/temporal transform to a signal
 *
 * Transforms the signal by applying center translation and width scaling,
 * with configurable interpolation and fill mode for out-of-bounds samples.
 *
 * The transform maps: output[n] = input[(n - center) / width]
 *
 * Parameters:
 * - center: number - Translation offset (positive = shift right)
 * - width: number - Scale factor (>1 = stretch, <1 = compress)
 * - fillMode: 'zero' | 'wrap' | 'mirror' | 'nearest' - How to handle out-of-bounds
 * - interpolation: 'linear' | 'nearest' | 'cubic' | 'lanczos8'
 */

import { UnaryOperation, copySampleGrid } from '../UnaryOperation.js';
import { validatePointwiseBuffers } from '../validatePointwiseBuffers.js';

const options = values => values.map(value => ({
  value, label: value === 'lanczos8' ? 'Lanczos 8' : value[0].toUpperCase() + value.slice(1),
}));
const interpolationParameter = () => ({
  name: 'interpolation', displayName: 'Interpolation', type: 'select', default: 'linear',
  options: options(TRANSFORM_INTERPOLATIONS),
  description: 'Lanczos 8 uses a windowed sinc',
});

// A large Center can lose the fractional phase or map consecutive output
// indices to the same double. Remove whole periods before subtracting.
// Form the period in exact binary64 units so even a fractional Width works.
function periodicCenter(center, width, period) {
  const span = binary64Units(width) * BigInt(period);
  const r = binary64Units(Math.abs(center)) % span;
  const offset = divideBinary64Units(2n * r > span ? r - span : r, 1);
  return center < 0 ? -offset : offset;
}

export class TransformOp extends UnaryOperation {
  constructor(params = {}) {
    super(params);
    Object.assign(this, transformParameters(params));
  }

  /**
   * Sample data with fill mode handling for out-of-bounds
   * @param {Float64Array} data - Source data
   * @param {number} x - Coordinate to sample
   * @param {string} interpolation - Interpolation method
   * @param {string} fillMode - Fill mode for out-of-bounds
   * @returns {number} - Sampled value
   */
  sampleWithFillMode(data, x, interpolation, fillMode, amplitude = 1) {
    if (interpolation === 'lanczos8') this.kernel ??= new Lanczos8Kernel();
    return sampleInterpolated1D(data, x, interpolation, fillMode, this.kernel, amplitude);
  }

  execute(input) {
    return this.executeInto(input, {
      real: new Float64Array(input.real.length),
      imag: new Float64Array(input.real.length),
    });
  }

  getEquation(inputVar = 'f') {
    return spatialTransformEquation('transform', inputVar, this.getParams(), true);
  }

  getParameterMetadata() {
    return [
      {
        name: 'amplitude',
        type: 'number',
        default: 1.0,
        step: 0.1,
        description: 'Amplitude scaling factor (A₀).',
      },
      {
        name: 'center',
        type: 'number',
        default: 0.0,
        step: 1,
        description: 'Translation offset (x₀). Positive shifts signal right.',
      },
      {
        name: 'width',
        type: 'number',
        default: 1.0,
        min: 0.01,
        step: 0.1,
        description: 'Scale factor (b₀). >1 stretches, <1 compresses.',
      },
      {
        name: 'fillMode',
        type: 'select',
        options: ['zero', 'wrap', 'mirror', 'nearest'],
        default: 'zero',
        description: 'How to handle out-of-bounds samples.',
      },
      interpolationParameter(),
    ];
  }

  setParams(params) {
    Object.assign(this, transformParameters(params, this.getParams()));
  }

  getParams() {
    return {
      amplitude: this.amplitude,
      center: this.center,
      width: this.width,
      fillMode: this.fillMode,
      interpolation: this.interpolation,
    };
  }

  clone() {
    return new TransformOp(this.getParams());
  }

  executeInto(input, output) {
    validatePointwiseBuffers(input, output);
    const { amplitude, center, width, fillMode, interpolation } = this;
    const dimension = input.real.length;
    const origin = indexOrigin1D(input);
    let translation = center;
    // A periodic extension cannot locate a source coordinate that overflowed.
    // Constant zero/nearest exteriors remain well defined at either infinity.
    if (dimension && (fillMode === 'wrap' || fillMode === 'mirror')) {
      const first = (-origin - center) / width + origin;
      const last = (dimension - 1 - origin - center) / width + origin;
      if (!Number.isFinite(first) || !Number.isFinite(last)) {
        throw new RangeError('Transform source coordinate exceeds the periodic sampling range.');
      }
      const period = fillMode === 'wrap' ? dimension : Math.max(1, 2 * (dimension - 1));
      // Keep the direct map for shifts inside either record. For example,
      // Width .01 and Center .625 must still reach the nearest-sample tie
      // at -62.5. Reducing modulo .01*N first can move that half step.
      if (Math.abs(center) > period * Math.max(1, width)) translation = periodicCenter(center, width, period);
    }

    for (let n = 0; n < dimension; n++) {
      const sourceX = (n - origin - translation) / width + origin;

      output.real[n] = this.sampleWithFillMode(input.real, sourceX, interpolation, fillMode, amplitude);
      output.imag[n] = this.sampleWithFillMode(input.imag, sourceX, interpolation, fillMode, amplitude);
    }

    output.name = `transform(${input.name || 'f'}, A=${amplitude}, x0=${center}, b=${width})`;
    output.isRealOnly = input.isRealOnly;
    output.isImagOnly = input.isImagOnly === true;
    copySampleGrid(input, output);
    return output;
  }

  static getMetadata() {
    return {
      id: 'transform',
      name: 'Transform',
      symbol: 'A \\cdot f((t-x_0)/b_0)',
      description: 'Scale, shift or stretch samples. Choose how to interpolate between them and fill the edges.',
      category: 'Transform',
      docPath: '/operationdoc/transform.md',
      mathDefinition: 'g(t) = A \\cdot f\\left(\\frac{t - x_0}{b}\\right)',
      parameters: [
        {
          name: 'amplitude', displayName: 'Amplitude',
          type: 'number',
          default: 1.0,
          description: 'Multiplier',
        },
        {
          name: 'center', displayName: 'Center',
          type: 'number',
          default: 0.0,
          description: 'Positive shifts right',
        },
        {
          name: 'width', displayName: 'Width',
          type: 'number',
          default: 1.0,
          min: 0.01,
          description: 'Above 1 stretches',
        },
        {
          name: 'fillMode', displayName: 'Fill Mode',
          type: 'select',
          options: options(['zero', 'wrap', 'mirror', 'nearest']),
          default: 'zero',
          description: 'Outside the record',
        },
        interpolationParameter(),
      ],
    };
  }
}
