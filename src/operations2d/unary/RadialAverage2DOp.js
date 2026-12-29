import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { radialAverage } from '../../signals/optics2d/radialAverage.js';
import { radialAverageDefinition } from '../../signals/optics2d/radialAverageEquation.js';
import { requireSampleRange } from '../OperationInputError.js';

const components = [
  { value: 'magnitude', label: 'Magnitude' },
  { value: 'real', label: 'Real' },
  { value: 'imaginary', label: 'Imaginary' },
  { value: 'intensity', label: 'Intensity |f|²' },
];
const centers = [
  { value: 'midpoint', label: 'Image midpoint' },
  { value: 'origin', label: 'Indexed origin (circular)' },
];

// The array bridge supplies framebuffer-ordered channels. Use the shared FFT
// origin in those coordinates so a frequency map and its DC bin stay aligned.
export class RadialAverage2DOp {
  static reusesSpatialInput = true;

  static readsRealInputOnly(params) { return params?.component === 'real'; }

  constructor(params = {}) {
    this.setParams(params);
  }

  executeOpenCV(realIn, imagIn, rows, cols, { zeroCentered = true, yAxisMode = 'math', forUpload = false } = {}) {
    const N = rows * cols;
    const { component, about } = this.params;
    const realOnly = component === 'real' && imagIn == null;
    if (realIn?.length !== N || (!realOnly && imagIn?.length !== N)) {
      throw new RangeError('Radial input channels must match rows × columns');
    }
    const options = { returnImage: true, intensity: component === 'intensity', forUpload };
    if (component === 'magnitude' || options.intensity) options.imaginary = imagIn;
    if (about === 'origin') {
      const { x, y } = fftOutputOrigin2D(cols, rows, zeroCentered, yAxisMode);
      options.centerX = x;
      options.centerY = y;
      options.circular = true;
    }
    const data = component === 'imaginary' ? imagIn : realIn;
    const { image, profile, counts } = radialAverage(data, rows, cols, options);
    if (options.intensity || forUpload) {
      requireSampleRange(profile, options.intensity
        ? 'Intensity is outside the sample range. Rescale the field before averaging.'
        : 'The result exceeds the sample range. Rescale the field before averaging.');
    }
    // The image already came from these means. Keep only one value and
    // one count per ring plus the exact framebuffer center for inspection.
    const radialProfile = {
      means: profile, counts, rows, cols, component, circular: about === 'origin',
      centerX: options.centerX ?? (cols - 1) / 2,
      centerY: options.centerY ?? (rows - 1) / 2,
    };
    return { real: image, imag: forUpload ? null : new Float64Array(N), radialProfile };
  }

  getParams() {
    return { ...this.params };
  }

  setParams({ component = this.params?.component ?? 'magnitude', about = this.params?.about ?? 'midpoint' } = {}) {
    const error = RadialAverage2DOp.getParameterError({ component, about });
    if (error) throw new RangeError(error);
    this.params = { component, about };
  }

  static getParameterError({ component = 'magnitude', about = 'midpoint' } = {}) {
    if (!components.some(option => option.value === component)) return 'Unknown radial average channel.';
    if (!centers.some(option => option.value === about)) return 'Unknown radial average center.';
    return null;
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'radial-average-2d',
      name: 'Radial / Azimuthal Average',
      symbol: 'f_{\\text{rad}}',
      description: 'Average magnitude, intensity or a signed component in rings one grid step wide.',
      category: 'Optics',
      docKey: 'radial-average-2d',
      mathDefinition: radialAverageDefinition(),
      getMathDefinition: radialAverageDefinition,
      complexNote: 'The selected values are averaged into the real output channel.',
      parameters: [
        { name: 'component', displayName: 'Channel', type: 'select', default: 'magnitude', options: components },
        { name: 'about', displayName: 'Center', type: 'select', default: 'midpoint', options: centers },
      ],
    };
  }
}
