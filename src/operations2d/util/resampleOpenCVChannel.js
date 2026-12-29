import { canOmitZeroSample } from '../../signals/complexRepresentations.js';

// Interpolating +0 against a zero border preserves it. A nominally
// absent plane can still hold -0 (phase information) or stale values.
function canSkipResampling(channel, absent) {
  if (absent !== true) return false;
  for (let i = 0; i < channel.length; i++) {
    if (!canOmitZeroSample(channel[i])) return false;
  }
  return true;
}

// Keep doubles through a chain or an affine gain. At the final texture
// boundary the native result can go straight into its Float32 upload.
export function resampleChannels(real, imag, input, sample, amplitude = 1) {
  const Output = input?.forUpload && amplitude === 1 ? Float32Array : Float64Array;
  function channel(values, absent, debug) {
    if (!sample) return new Output(values);
    if (canSkipResampling(values, absent)) return new Output(values.length);
    return sample(values, Output, debug);
  }
  const result = {
    real: channel(real, input?.isImagOnly, true),
    imag: channel(imag, input?.isRealOnly, false),
  };
  if (amplitude !== 1) {
    for (let i = 0; i < result.real.length; i++) result.real[i] *= amplitude;
    for (let i = 0; i < result.imag.length; i++) result.imag[i] *= amplitude;
  }
  return result;
}

// Both Mats are private working buffers. Keep the native interpolation grid
// and border policy supplied by the caller, including for exceptional samples.
export function resampleOpenCVChannel(cv, src, dst, interpolationFlag, resample) {
  resample(src, dst);
  if (interpolationFlag === cv.INTER_NEAREST || !dst.data64F.includes(NaN)) return;

  // OpenCV can multiply a zero interpolation weight by NaN or infinity.
  // Resize finite values and marker images with the very same native weights.
  const groups = new Map();
  const input = src.data64F;
  const columns = src.cols;
  const cubic = interpolationFlag === cv.INTER_CUBIC;
  for (let i = 0; i < input.length; i++) {
    const value = input[i];
    if (Number.isFinite(value)) continue;
    // Cubic weights are signed. A 4×4 stencil contains at most one site
    // from each residue class, so marker contributions cannot cancel.
    const residue = cubic ? (i % columns) % 4 + 4 * (Math.floor(i / columns) % 4) : 0;
    const key = residue * 3 + (Number.isNaN(value) ? 0 : value > 0 ? 1 : 2);
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(i);
    input[i] = 0;
  }
  if (!groups.size) return;
  resample(src, dst);
  const result = dst.data64F.slice();
  for (const [key, indices] of groups) {
    const mask = src.data64F;
    mask.fill(0);
    for (const i of indices) mask[i] = 1;
    resample(src, dst);
    const weights = dst.data64F;
    const value = [NaN, Infinity, -Infinity][key % 3];
    for (let i = 0; i < result.length; i++) {
      if (weights[i] !== 0) result[i] += weights[i] * value;
    }
  }
  dst.data64F.set(result);
}
