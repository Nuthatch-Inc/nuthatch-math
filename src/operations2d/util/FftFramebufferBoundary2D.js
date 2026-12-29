import { getSignalTextureRegion, readSignalRegionInto } from '../../gpuRuntime/readSignalRegion.js';
import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { shift2DInto } from '../../opencv/fft2d.js';
import { getFftBoundaryWorkspace } from './FftBoundaryWorkspace.js';

// Existing OpenCV FFT operations only. Borrowed arrays are synchronous scratch;
// transform in corner order, then restore the GPU's framebuffer origin on upload.
// Input and output storage may have different padding. No row reversal changes
// the frequency traversal used by directional or phase-sensitive operators.
export function readFftInputCornerOrder(acc, yAxisMode = 'math') {
  if (!acc?.gl) return null;
  const w = acc.dimX, h = acc.dimY, workspace = getFftBoundaryWorkspace(acc.gl, w * h);
  // Use the GPU's exact origin and bin order, including even-height y origin.
  // Reversing rows is insufficient here: phase unwrapping depends on path order.
  const origin = fftOutputOrigin2D(w, h, acc.zeroCentered, yAxisMode);
  const needsShift = origin.x !== 0 || origin.y !== 0;
  // Before the transform, the output planes can hold the unshifted samples.
  const result = readSignalRegionInto(acc, needsShift ? workspace.output : workspace);
  if (!result) return null;
  if (needsShift) {
    shift2DInto(result.real, result.imag, h, w, workspace, -origin.y, -origin.x);
  }
  return workspace;
}

export function writeFftOutputCornerOrder(acc, real, imag, yAxisMode = 'math') {
  const region = getSignalTextureRegion(acc);
  const { upload } = getFftBoundaryWorkspace(acc.gl, region.width * region.height);
  const origin = fftOutputOrigin2D(region.width, region.height, acc.zeroCentered, yAxisMode);
  if (origin.x || origin.y) {
    shift2DInto(real, imag, region.height, region.width, upload, origin.y, origin.x);
  } else {
    upload.real.set(real); upload.imag.set(imag);
  }
  writeFftOutputGpuOrder(acc, upload.real, upload.imag, region);
}

// A missing output plane is exactly zero, including when reusing an accumulator.
export function writeFftOutputGpuOrder(acc, real, imag, region = getSignalTextureRegion(acc)) {
  acc.clear();
  if (real) acc.addFull2DGpuOrder(real, 'real', region);
  if (imag) acc.addFull2DGpuOrder(imag, 'imag', region);
  acc.dataVersion++;
}
