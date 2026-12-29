import { createFourierKernel } from '../fourier.js';

export {
  NORMALIZE_ROOT_N, NORMALIZE_N, NORMALIZE_NONE,
  createFFT1DStaging, createFFT1DWorkspace, createInPlaceFFT1DWorkspace,
  interleavedFFT1DBuffers, restoreIndependentChannels1D,
} from '../fourier.js';

// The application can provide its lazy FFT loader for this JavaScript context.
// Importing the array operators alone performs no IO. Explicit createMath()
// engines own their storage independently of this shared operator context.
let provider;

export function setOperatorFFTProvider(value) {
  provider = value;
}

export function isWASMFFTAvailable() {
  return Boolean(provider?.current());
}

// An accepted node owns immutable samples until its readers release it.
// Editor buffers can be recycled. Pending edits can also change in place.
export function publishedFFTFrame(input) {
  return input.nodeRevision != null && typeof input.retain === 'function' && Object.isFrozen(input)
    ? input : undefined;
}

export const { computeFFT1D, computeRelativeSpectrum1D, independentFFT1D, filterFFT1D } =
  createFourierKernel({
    start: () => provider?.start(),
    getWasm: () => provider?.current(),
  });
