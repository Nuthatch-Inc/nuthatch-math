import { centerParameters2D } from '../base.js';

// Parameter names and units follow the existing optics kernels. Dimensional
// defaults are resolved by the editor; omitted saved values remain grid-relative.
const number = (name, displayName, label, value, min, max, step, unit = '') =>
  ({ name, displayName, label, type: 'number', default: value, min, max, step, unit });
const centers = centerParameters2D().map(field => ({ ...field, unit: 'px' }));
const wavelength = number('wavelength', 'Wavelength', '\\lambda', .5e-6, 1e-12, .1, 1e-8, 'm');
const pixelPitch = number('pixelPitch', 'Pixel Pitch', '\\Delta x', 1e-5, 1e-9, 1, 1e-6, 'm');
const focalLength = { ...number('focalLength', 'Focal Length', 'f', .1, -100, 100, .01, 'm'), nonZero: true };
const amplitude = number('amplitude', 'Amplitude', 'A_0', 1, -1000, 1000, .1);
const contrast = number('contrast', 'Contrast', 'C', 1, -1, 1, .05);
const diameter = number('diameter', 'Diameter', 'D', (w,h) => Math.min(w,h), 1, 16384, 1, 'px');
const spokes = { ...number('spokeCount', 'Spoke Count', 'N', 36, 2, 512, 2), type: 'integer' };
const phaseOffset = number('phaseOffset', 'Phase Offset', '\\phi_0', 0, -2*Math.PI, 2*Math.PI, .05, 'rad');

const parameters = {
  'thin-lens': [focalLength, wavelength, pixelPitch, ...centers],
  'gaussian-beam': [
    number('waist', 'Waist', 'w_0', 32, .001, 16384, 1, 'px'), wavelength, pixelPitch,
    number('propagationDistance', 'Propagation Distance', 'z', 0, -100, 100, .01, 'm'),
    amplitude, ...centers,
  ],
  'lenslet-array': [
    { name: 'configuration', displayName: 'Configuration', label: 'Configuration', type: 'enum', default: 'circular-square',
      options: [
        { value: 'circular-square', label: 'Circular · square grid' },
        { value: 'circular-hex', label: 'Circular · hexagonal packing' },
        { value: 'square', label: 'Square apertures' },
      ] },
    number('lensletPitch', 'Lenslet Pitch', 'p', 16, 1, 16384, 1, 'px'),
    { ...number('lensletFocalLength', 'Lenslet Focal Length', 'f_l', .05, -100, 100, .01, 'm'), nonZero: true },
    wavelength, pixelPitch, number('fillFactor', 'Fill Factor', '\\eta', .9, 0, 1, .01),
  ],
  'zone-plate': [focalLength, wavelength, pixelPitch,
    { ...number('binaryThreshold', 'Binary Threshold', '\\tau', null, 0, 1, .05), nullable: true, enabledDefault: .5 },
    ...centers],
  'newton-rings': [
    { ...number('radiusOfCurvature', 'Radius of Curvature', 'R', 1, -1000, 1000, .1, 'm'), nonZero: true },
    wavelength, pixelPitch, amplitude, number('filmIndex', 'Film Index', 'n', 1, .01, 10, .01), ...centers,
  ],
  'fabry-perot': [
    number('reflectance', 'Reflectance', 'R', .9, 0, .9999, .01), amplitude,
    number('ringRate', 'Ring Rate', '\\beta', .01, -10, 10, .001, 'rad/px²'), phaseOffset, ...centers,
  ],
  'two-beam': [
    number('intensity1', 'Intensity 1', 'I_1', 1, 0, 1000, .1),
    number('intensity2', 'Intensity 2', 'I_2', 1, 0, 1000, .1),
    number('coherence', 'Coherence', '\\gamma', 1, 0, 1, .05),
    number('fringeFreqX', 'Fringe Frequency X', 'f_x', .05, -.5, .5, .005, 'cycles/px'),
    number('fringeFreqY', 'Fringe Frequency Y', 'f_y', 0, -.5, .5, .005, 'cycles/px'),
    { ...phaseOffset, label: '\\Delta\\phi' }, ...centers,
  ],
  'siemens-star': [{ ...spokes, displayName: 'Wedge Count', multipleOf: 2 }, contrast, diameter, ...centers],
  'spoke-target': [{ ...spokes, displayName: 'Cycle Count', step: 1, min: 1 }, contrast, diameter, ...centers],
  'slanted-edge': [
    number('angle', 'Angle', '\\theta', 5, -180, 180, 1, '°'), contrast,
    number('edgePosition', 'Edge Position', 'd', 0, -16384, 16384, 1, 'px'),
    number('sigma', 'Edge Width', '\\sigma', .7, .001, 1000, .1, 'px'), ...centers,
  ],
  'usaf-target': [
    { ...number('groups', 'Groups', 'G', 5, 1, 32, 1), type: 'integer' }, contrast,
    { ...number('startBarWidth', 'Start Bar Width', 'w_0', w => Math.max(2,Math.floor(w/16)), 1, 16384, 1, 'px'), type: 'integer' },
  ],
  turbulence: [
    { name: 'model', displayName: 'Model', label: 'M', type: 'enum', default: 'von-karman',
      options: [{ value: 'von-karman', label: 'von Kármán' }, { value: 'kolmogorov', label: 'Kolmogorov' }] },
    number('friedParameter', 'Fried Parameter', 'r_0', .1, 1e-6, 1000, .01, 'm'),
    number('outerScale', 'Outer Scale', 'L_0', 25, 1e-6, 1e6, 1, 'm'), pixelPitch,
    { ...number('seed', 'Seed', 's', 0, 0, 4294967295, 1), type: 'integer' },
  ],
};

export function getOpticsParameterMetadata(type, dimX = 256, dimY = 256) {
  return parameters[type].map(param => typeof param.default === 'function'
    ? { ...param, default: param.default(dimX,dimY) } : param);
}

export function getOpticsDefaults(type, dimX, dimY) {
  const defaults = {};
  for (const param of parameters[type]) {
    if (typeof param.default === 'function') {
      // Kernels resolve absent diameter/start-width against their actual grid.
      if (dimX !== undefined && dimY !== undefined) defaults[param.name] = param.default(dimX,dimY);
    } else defaults[param.name] = param.default;
  }
  return defaults;
}
