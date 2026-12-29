import { WebGLSignalAccumulator } from './WebGLSignalAccumulator.js';
import { GPUFractionalFourierExecutor } from './signals/transforms/gpuFractionalFourier.js';
import { createFrFTUpload } from './signals/transforms/frftBasis.js';
export { WebGLSignalAccumulator, GPUFractionalFourierExecutor };
export { readScreenSignalRegion, getSignalTextureRegion } from './gpuRuntime/readSignalRegion.js';
export { buildRadialChirpTable } from './graphics/radialChirpTable.js';
export { buildAngularChirpTable } from './graphics/angularChirpTable.js';
export { isGpuFFTSupported } from './fft/gpu-fft2d.js';
export { setPhaseUnwrapper, preparePhaseUnwrapper, isPhaseUnwrapperReady } from './operations2d/unary/Phase2DOp.js';
export { createFrFTAlphaCoordinates, createFrFTCoordinateAxes, validateFrFTWorkload } from './signals/transforms/gpuFractionalFourier.js';

// Small standalone experiments can own one context. Hosts with shared contexts
// or a worker for basis construction can supply those to the executor directly.
export function createFractionalFourierExecutor() {
  let lost, restored;
  return new GPUFractionalFourierExecutor({
    onSharedContextLost(fn) { lost = fn; return () => { lost = null; }; },
    onSharedContextRestored(fn) { restored = fn; return () => { restored = null; }; },
    acquireSharedContext() {
      const root = new WebGLSignalAccumulator({
        onContextLost: () => lost?.(), onContextRestored: () => restored?.(),
      });
      if (!root.init()) {
        root.dispose();
        throw new Error('The fractional Fourier transform needs WebGL 2 with floating-point textures.');
      }
      return { root, release: () => root.dispose() };
    },
    acquireFrFTBasis(length) {
      const promise = Promise.resolve().then(() => createFrFTUpload(length));
      return { promise, release() {} };
    },
  });
}
