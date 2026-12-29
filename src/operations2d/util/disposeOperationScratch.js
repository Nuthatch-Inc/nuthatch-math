import { disposeHologramGrid } from './gpuHologramCells.js';
import { disposePhaseDetourScratch } from '../unary/PhaseDetourHologram2DOp.js';
import { disposeConvolutionScratch } from './gpuFrequencyDomainConvolution2D.js';
import { disposeIntegralScratch } from './gpuIntegral2D.js';
import { disposeFrequencyTransformScratch } from './gpuFrequencyDomainTransforms2D.js';
import { disposeCircularShiftScratch } from './circularShifts2D.js';
import { disposeScalarReductionScratch } from './gpuScalarReduction2D.js';
import { disposeFrequencyFilterWorkspace } from './FrequencyFilterWorkspace.js';
import { disposeFftBoundaryWorkspace } from './FftBoundaryWorkspace.js';
import { disposeOpenCVFFTWorkspace } from '../../opencv/fft2d.js';
import { disposeOpenCVConvolutionWorkspace } from '../../opencv/convolution2d.js';

// Only disposable evaluator workspace lives here. Published frames have their
// own reader leases and must not be reclaimed with the executor's scratch.
export function disposeOperationScratch(gl) {
  disposePhaseDetourScratch();
  disposeHologramGrid();
  disposeOpenCVFFTWorkspace();
  disposeOpenCVConvolutionWorkspace();
  if (!gl) return;
  disposeIntegralScratch(gl);
  disposeConvolutionScratch(gl);
  disposeFrequencyTransformScratch(gl);
  disposeCircularShiftScratch(gl);
  disposeScalarReductionScratch(gl);
  disposeFrequencyFilterWorkspace(gl);
  disposeFftBoundaryWorkspace(gl);
}
