import { sparsePreview, impulsePreviewInfo } from './graphics/impulsePreview2D.js';
import { includeFiniteRange } from './includeFiniteRange.js';
import { spectrumDisplayRange2D } from './signals/spectrumDisplayRange2D.js';
import { filterPreviewFloor } from './signals/filterPreviewFloor.js';
import { paddedPlotRange } from './signals/paddedPlotRange.js';

// FFT Shift only permutes samples. Follow the source across a shift before
// or after taking magnitude, without reclassifying shifted spatial images.
function beforeFftShift(node) {
  while (node?.operationId === 'fftshift') node = node.operand;
  return node;
}

// Only a forward spectrum or its intensity should preserve isolated peaks
// when reduced. Magnitude after an inverse FFT is a spatial image.
export function operationSpectrumPeakMode(node) {
  const source = beforeFftShift(node);
  const id = source?.operationId;
  if (id === 'fft') return 'complex';
  if (id === 'powerSpectrum' ||
      ((id === 'magnitude' || id === 'squaredMagnitude') && beforeFftShift(source.operand)?.operationId === 'fft')) {
    return 'scalar';
  }
  return undefined;
}

// Each of these moves existing samples or maps zero to zero. Power does
// so only for positive exponents. In particular the zeroth power fills
// the entire grid, even when the input was a single Delta.
const preservesSupport = new Set(['shift', 'rotate90', 'reverse', 'transpose', 'fftshift',
  'magnitude', 'squaredMagnitude', 'conjugate', 'real', 'imag', 'negate', 'scale', 'square']);
const resamples = new Set(['rotate', 'affineTransform', 'resize']);
const ordinaryPreview = { previewPeakMode: undefined, previewSupport: undefined };

// Each pair of occupied sites contributes at one sum or difference of
// coordinates. Wrapping and collisions can reduce that count. This describes
// the ideal support for display only, never a reason to discard FFT residuals.
function pairedSupport(a, b) {
  if (a === 0 || b === 0) return 0;
  return a * b;
}

export function operationPreviewInfo(node, result, cache) {
  const id = node.operationId;
  if (!id) return { previewPeakMode: result.previewPeakMode, previewSupport: result.previewSupport };
  const spectrum = operationSpectrumPeakMode(node);
  if (spectrum) return { previewPeakMode: spectrum, previewSupport: undefined };

  const pairwise = id === 'convolve' || id === 'correlate';
  if (pairwise || id === 'add' || id === 'subtract' || id === 'multiply') {
    // Zero padding and cropping cannot increase either count. Sums and
    // differences lie in the union. A product lies in the intersection.
    const a = cache.get(node.leftOperand?.boxId)?.previewSupport ?? Infinity;
    const b = cache.get(node.rightOperand?.boxId)?.previewSupport ?? Infinity;
    const bound = pairwise ? pairedSupport(a, b)
      : id === 'multiply' ? Math.min(a, b) : a + b;
    return impulsePreviewInfo(bound, result.dimensionX, result.dimensionY);
  }

  const input = node.operand && cache.get(node.operand.boxId);
  if (id === 'autocorrelate') {
    // All self-pairs land at zero lag. Only distinct sites can add other lags.
    const count = input?.previewSupport ?? Infinity;
    const bound = count === 0 ? 0 : count * (count - 1) + 1;
    return impulsePreviewInfo(bound, result.dimensionX, result.dimensionY);
  }
  if (RADIAL_FILTER_2D_OPS.has(id)) {
    const range = currentOperationRange(input);
    // The texture and FFT workspace use Float32. Reuse this input's
    // published bounds without forcing a GPU read or borrowing old data.
    const peak = range && Math.max(Math.abs(range.minVal), Math.abs(range.maxVal));
    return { ...ordinaryPreview, filterDisplayFloor: filterPreviewFloor(peak, 2 ** -23) };
  }
  if (preservesSupport.has(id) || (id === 'power' && node.params?.n > 0)) {
    return input?.previewPeakMode === 'impulse' || input?.previewSupport === 0
      ? { previewPeakMode: input.previewPeakMode, previewSupport: input.previewSupport }
      : ordinaryPreview;
  }

  // A large scale factor can spread one impulse over the entire result.
  // Only inspect current samples already supplied by the native resampler.
  if (input?.previewPeakMode !== 'impulse' || !resamples.has(id) || result.deferredReadback) return ordinaryPreview;
  const { real, imag, isRealOnly, dimensionX: w, dimensionY: h } = result;
  const n = w * h;
  if (real?.length !== n || (!isRealOnly && imag?.length !== n)) return ordinaryPreview;
  let count = 0;
  for (let i = 0; i < n; i++) {
    if (real[i] !== 0 || (!isRealOnly && imag[i] !== 0)) {
      if (!sparsePreview(++count, w, h)) return ordinaryPreview;
    }
  }
  return impulsePreviewInfo(count, w, h);
}

// Only Fourier-derived intensities have the transform's roundoff budget.
// Preserve intentional one-step differences in ordinary authored images.
export function spectrumSampleCount(node, result) {
  const intensity = node.operationId === 'powerSpectrum' ||
    ((node.operationId === 'magnitude' || node.operationId === 'squaredMagnitude') &&
      (node.operand?.operationId === 'fft' || node.operand?.operationId === 'ifft'));
  return intensity ? result.dimensionX * result.dimensionY : 0;
}

export function spectrumSliceBounds(signal, values) {
  if (!signal?.spectrumSampleCount || !values?.length) return undefined;
  const range = scanLessonChannelRange(values);
  return sliceBounds(spectrumDisplayRange2D(range, signal.spectrumSampleCount), range);
}

function sliceBounds({ min, max }, measured) {
  const padded = paddedPlotRange(min, max, .15);
  const bounds = { customYMin: padded.min, customYMax: padded.max };
  // Keep the same precision throughout a run of equal samples when the
  // displayed range is much wider than the measurements.
  if (measured && measured.max > measured.min) bounds.readoutSpan = measured.max - measured.min;
  return bounds;
}

// A unit plane wave can alternate between 1 and the preceding Float32 value
// as its phase changes. Check the matching input only for adjacent levels.
// A real change of one step in the input magnitude must remain visible.
export function unaryOutputSliceBounds(id, signal, values, input) {
  if ((id !== 'magnitude' && id !== 'squaredMagnitude') || signal?.spectrumSampleCount || !values?.length) {
    return spectrumSliceBounds(signal, values);
  }
  // Supply the normal bounds too. An imperative edit can replace a flat
  // slice before React has replaced its fixed range.
  const range = scanLessonChannelRange(values);
  const { min, max } = range;
  if (!(min > 0 && max > min && max - min <= min * 2 ** -23) ||
      Math.fround(min) !== min || Math.fround(max) !== max ||
      input?.real?.length !== values.length || input.imag?.length !== values.length) {
    return sliceBounds(range);
  }
  let magnitude;
  for (let i = 0; i < values.length; i++) {
    const re = input.real[i], im = input.imag[i];
    const length = Math.hypot(re, im);
    if (i === 0) magnitude = Math.fround(length);
    if (Math.fround(length) !== magnitude) return sliceBounds(range);
    // One rounded magnitude can still hide a genuine change in power.
    // A common radius must reproduce both stored components at every angle.
    const scale = magnitude / length;
    if (Math.fround(re * scale) !== re || Math.fround(im * scale) !== im) return sliceBounds(range);
  }
  const level = id === 'magnitude' ? magnitude : Math.fround(magnitude * magnitude);
  return level === min || level === max ? sliceBounds({ min: level, max: level }, range) : sliceBounds(range);
}

// Only limit the contrast of filter previews. A rejected sinusoid can
// otherwise leave full-contrast stripes. Plots, cursor values, saved
// samples and the bounds used by subsequent operations remain unchanged.
export function filterPreviewRange(signal, range = getLessonDisplayRange(signal)) {
  const floor = signal?.filterDisplayFloor;
  if (!(floor > 0)) return range;
  const { min, max } = range;
  const peak = Math.max(Math.abs(min), Math.abs(max));
  if (peak < floor) return { ...range, min: -floor, max: floor };

  // Lowpass can remove all but a constant background. Match the display
  // of an exactly constant image only for a tiny spread relative to both
  // the input and the retained background, so faint detail keeps contrast.
  const span = max - min;
  if (span > 0 && span < floor && span < filterPreviewFloor(peak, 2 ** -23)) {
    return { ...range, min: Math.min(min, 0), max: Math.max(max, 0) };
  }
  return range;
}

export function operationImageRange(signal, minVal, maxVal) {
  const range = spectrumDisplayRange2D({ min: minVal, max: maxVal }, signal?.spectrumSampleCount);
  return { minVal: range.min, maxVal: range.max };
}

// A deferred result can carry the preceding CPU mirror's extrema. Consumers
// must not promote that provisional range into a new analytical range.
export function currentOperationRange(result) {
  if (!result || !Number.isFinite(result.minVal) || !Number.isFinite(result.maxVal)
      || result.minVal > result.maxVal) return null;
  if (result.deferredReadback && (!Number.isFinite(result.version)
      || result._op2dRangeVersion !== result.version)) return null;
  return { minVal: result.minVal, maxVal: result.maxVal };
}

// A resized intermediate is placed again at the binary operation. A crop
// preserves the bound. Padding adds zero to the values the shader receives.
export function placedOperationRange(input, placement, target) {
  const range = currentOperationRange(input);
  if (!range || !placement) return range;
  const { offsetX, offsetY } = placement;
  if (offsetX > 0 || offsetY > 0 || offsetX + input.dimensionX < target.dimensionX ||
      offsetY + input.dimensionY < target.dimensionY) {
    return { minVal: Math.min(0, range.minVal), maxVal: Math.max(0, range.maxVal) };
  }
  return range;
}

// Real and imaginary components add independently. For example, adding
// 10 to 1 - i shifts only the real component. The imaginary part stays -1.
const ZERO = { minVal: 0, maxVal: 0 };
export function additiveOperationRange(a, b, inputA, inputB, subtract) {
  const combine = (x, y) => subtract
    ? { minVal: x.minVal - y.maxVal, maxVal: x.maxVal - y.minVal }
    : { minVal: x.minVal + y.minVal, maxVal: x.maxVal + y.maxVal };
  const realOnlyA = inputA?.isRealOnly === true, realOnlyB = inputB?.isRealOnly === true;
  const imagOnlyA = inputA?.isImagOnly === true, imagOnlyB = inputB?.isImagOnly === true;
  if (realOnlyA === realOnlyB && imagOnlyA === imagOnlyB) return combine(a, b);
  const real = combine(imagOnlyA ? ZERO : a, imagOnlyB ? ZERO : b);
  const imag = combine(realOnlyA ? ZERO : a, realOnlyB ? ZERO : b);
  return { minVal: Math.min(real.minVal, imag.minVal), maxVal: Math.max(real.maxVal, imag.maxVal) };
}

// These previews draw packed textures and read a single row or column.
export const ARITHMETIC_2D_OPS = new Set(['add', 'subtract', 'multiply', 'divide']);

// Same-size shaders whose previews can draw from a retained texture.
// Square, Power and Exp need a measured range for the new result.
export const LIVE_POINTWISE_OPS = new Set([
  'conjugate', 'real', 'imag', 'scale', 'negate', 'magnitude', 'squaredMagnitude',
  'square', 'power', 'exp',
]);

// These views can use current GPU extrema when a live edit leaves the
// full CPU copy deferred. FFT and IFFT can also reuse extrema when only
// the scalar divisor changes.
export const RADIAL_FILTER_2D_OPS = new Set(['lowpass', 'highpass', 'bandpass']);
const frequencyReductions = [
  'autocorrelate', 'hartley', 'walsh-hadamard', 'hilbert', 'cepstrum', 'powerSpectrum',
  ...RADIAL_FILTER_2D_OPS,
];
// Radon needs the new sinogram's extrema after a mask or angle edit, but
// does not have a frequency transform's normalization or scalar reuse rules.
export const GPU_RANGE_REDUCTION_UNARY_OPS = new Set([...frequencyReductions, 'radon']);
export const FREQUENCY_DOMAIN_2D_OPS = new Set(['fft', 'ifft', ...frequencyReductions]);

export function hasPackedOperationFrame(signal) {
  return !!signal?.frame && !!signal.retain && signal.gpuSourceRepresentation === 'complex'
    && signal.gpuImagChannel === 'partA.imag';
}

// A plot or image can read this exact revision from the retained texture.
// Never let a retired texture fall back to the preceding edit's arrays.
export function deferredTexturePreview(signal, { requireRange = true } = {}) {
  if (!signal?.deferredReadback || !hasPackedOperationFrame(signal) || (requireRange && !currentOperationRange(signal))) return null;
  return { ...signal, real: null, imag: null };
}

// An intermediate can feed its parent via the retained texture when its
// current bounds are available without reading the pixels.
// Explicit GPU previews already have their own range and readback policy.
export function canDeferOperationReadback(result, { skipReadback = false, intermediate = false }) {
  return skipReadback || (intermediate && !!currentOperationRange(result));
}

// Lesson previews display both signed channels on a common color scale.
export function scanLessonChannelRange(...channels) {
  const range = { min: Infinity, max: -Infinity };
  for (const channel of channels) includeFiniteRange(range, channel);
  return Number.isFinite(range.min) ? range : { min: -1, max: 1 };
}

export function getLessonDisplayRange(signal) {
  if (Number.isFinite(signal?.minVal) && Number.isFinite(signal?.maxVal)) {
    return { min: signal.minVal, max: signal.maxVal, usedScan: false };
  }
  const real = signal?.real;
  const imag = signal?.isRealOnly === true ? null : signal?.imag;
  return { ...scanLessonChannelRange(real, imag), usedScan: Boolean(real?.length || imag?.length) };
}
