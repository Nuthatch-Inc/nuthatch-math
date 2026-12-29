export function checkOptions(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || ArrayBuffer.isView(value)) {
    throw new TypeError('Supply the calculation options as one object.');
  }
  for (const key of Object.keys(value)) {
    if (!keys.includes(key)) throw new TypeError('Unknown option: ' + key);
  }
}

export function requireBoolean(name, value) {
  if (typeof value !== 'boolean') throw new TypeError(name + ' must be true or false.');
}

export function requireChannel(name, data, size, { scanTyped = true } = {}) {
  if (!(data instanceof Float64Array || data instanceof Float32Array || Array.isArray(data))) {
    throw new TypeError(name + ' must be an array of numbers.');
  }
  if (size !== undefined && data.length !== size) {
    throw new RangeError(name + ' must contain ' + size + ' samples.');
  }
  // The Fourier and pupil kernels can check typed arrays during their existing range scan.
  if (scanTyped || Array.isArray(data)) {
    for (let i = 0; i < data.length; i++) {
      if (!Number.isFinite(data[i])) throw new RangeError(name + '[' + i + '] must be a finite number.');
    }
  }
}

export function imaginaryChannel(real, imag, options) {
  if (imag === undefined) return new Float64Array(real.length);
  requireChannel('imag', imag, real.length, options);
  return imag;
}
