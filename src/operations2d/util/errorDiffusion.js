import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { additionResidual } from '../../math/binaryParts.js';

// Read only the logical image. These arrays are owned by the caller, so
// the scan (or its worker) can reuse them as the upload destination.
export function readDiffusionInput(acc) {
  const input = acc.readback('all', getSignalTextureRegion(acc), null, Float32Array);
  if (!input) throw new Error('Could not read the image for error diffusion.');
  return input;
}

// Floyd–Steinberg, left to right from the top displayed row. Framebuffer
// row 0 is the bottom. Guard entries discard weights beyond the side edges.
function scan(values, width, step) {
  // Before the first nonzero row there is no error to propagate. Often
  // the entire imaginary plane is zero.
  let end = values.length;
  while (end > 0 && values[end - 1] === 0) end--;
  if (!end) return;
  const scale = step === 2 ** Math.round(Math.log2(step)) ? 1 / step : 0;
  let row = new Float64Array(width + 2);
  let next = new Float64Array(width + 2);
  for (let y = Math.floor((end - 1) / width); y >= 0; y--) {
    let right = 0;
    for (let x = 0, i = y * width; x < width; x++, i++) {
      const value = values[i];
      const above = row[x + 1];
      const error = above + right;
      const adjusted = value + error;
      const q = scale ? adjusted * scale : adjusted / step;
      let code = Math.round(q) + 0;
      // A pixel and step have Float32 precision. At an apparent midpoint
      // recover the parts lost while adding the two incoming shares.
      if (q - code === -.5 &&
          additionResidual(above, right, error) + additionResidual(value, error, adjusted) < 0) code--;
      const level = Math.abs(q) >= 2 ** 53 ? adjusted : step * code;
      values[i] = level;
      // Carry the rounding error, excluding any final Float32 storage error.
      const unit = Number.isFinite(values[i]) ? ((value - level) + error) / 16 : 0;
      right = 7 * unit;
      next[x] += 3 * unit;
      next[x + 1] += 5 * unit;
      next[x + 2] = unit;
    }
    const prev = row;
    row = next;
    next = prev;
    // The unit assignment overwrites every other entry before accumulation.
    next[0] = next[1] = 0;
  }
}

export function diffuseImage(input, width, height, stepSize) {
  const step = Math.fround(stepSize);
  if (!Number.isFinite(step) || step < 2 ** -126) throw new RangeError('Invalid image quantization step.');
  if (input.real.length !== width * height || input.imag.length !== width * height) {
    throw new RangeError('The image dimensions do not match the quantization input.');
  }
  scan(input.real, width, step);
  scan(input.imag, width, step);
  return input;
}
