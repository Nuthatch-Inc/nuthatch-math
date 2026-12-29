/**
 * Deconvolve2DOp - Restore a blurred image using a built-in Gaussian PSF.
 *   mode: 'wiener' (regularized inverse) | 'richardson-lucy' (iterative, Poisson)
 * Output is real. Shared KissFFT WASM array bridge (historic domain name 'opencv').
 *
 * Chirplet Handbook, optics article: deconvolve-2d.md
 */

import { prepareWienerFilter, richardsonLucy, gaussianPSF } from '../../signals/optics2d/deconvolution.js';

import { deconvolutionParameterError } from '../../signals/optics2d/deconvolutionDefinition.js';
import { MAX_RL_ITERATIONS } from '../../signals/optics2d/restorationMath.js';

const wienerDefinition = String.raw`\hat f=\mathcal F^{-1}\!\left[\frac{H^*G}{|H|^2+K}\right]`;
const richardsonLucyDefinition = String.raw`u_{t+1}=u_t\odot\left[h^\dagger*\frac{g}{h*u_t}\right]`;

export class Deconvolve2DOp {
  constructor(params = {}) {
    const error = deconvolutionParameterError(params);
    if (error) throw new RangeError(error);
    this.params = {
      mode: params.mode ?? 'wiener',
      sigma: params.sigma ?? 1.5,
      K: params.K ?? 1e-3,
      iterations: params.iterations ?? 20,
    };
  }

  executeRealOpenCV(realIn, rows, cols, { workspace } = {}) {
    const { mode, sigma, iterations, K } = this.params;
    if (mode === 'richardson-lucy') {
      if (workspace) {
        workspace.wiener = null;
        workspace.observation = null;
      }
      return richardsonLucy(realIn, gaussianPSF(rows, cols, sigma), rows, cols, { iterations, workspace });
    }
    // A worker serves successive edits in one editor. The Gaussian
    // depends on both dimensions and sigma, regardless of K and input.
    if (workspace) workspace.richardsonLucy = null;
    let plan = workspace?.wiener;
    if (!plan || plan.rows !== rows || plan.cols !== cols || plan.sigma !== sigma) {
      const restore = prepareWienerFilter(gaussianPSF(rows, cols, sigma), rows, cols);
      plan = { rows, cols, sigma, restore };
      if (workspace) workspace.wiener = plan;
    }
    return plan.restore(realIn, K, workspace);
  }

  // Array chains pass a complete complex pair to the next operation.
  executeOpenCV(realIn, imagIn, rows, cols) {
    return { real: this.executeRealOpenCV(realIn, rows, cols), imag: new Float64Array(rows * cols) };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    const error = deconvolutionParameterError({ ...this.params, ...params });
    if (error) throw new RangeError(error);
    if (params.mode !== undefined) this.params.mode = params.mode;
    if (params.sigma !== undefined) this.params.sigma = params.sigma;
    if (params.K !== undefined) this.params.K = params.K;
    if (params.iterations !== undefined) this.params.iterations = params.iterations;
  }

  static getParameterError(params) { return deconvolutionParameterError(params); }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() {
    return 'opencv';
  }

  static getMetadata() {
    return {
      id: 'deconvolve-2d',
      name: 'Deconvolution (Wiener / Richardson-Lucy)',
      symbol: '\\hat{F}',
      description: 'Restore a blurred image using a built-in Gaussian PSF',
      category: 'Optics',
      docKey: 'deconvolve-2d',
      mathDefinition: wienerDefinition,
      getMathDefinition: ({ mode } = {}) => mode === 'richardson-lucy' ? richardsonLucyDefinition : wienerDefinition,
      complexNote: 'Output is real-only',
      parameters: [
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          default: 'wiener',
          options: ['wiener', 'richardson-lucy'],
          description: 'Restoration method',
        },
        { name: 'sigma', displayName: 'PSF Sigma (px)', type: 'number', default: 1.5, min: Number.MIN_VALUE, step: 0.1, description: 'Gaussian blur width assumed' },
        { name: 'K', displayName: 'Regularization K', visibleWhen: ({ mode }) => (mode ?? 'wiener') === 'wiener', type: 'number', default: 1e-3, min: 0, step: 1e-3, description: 'Wiener noise-to-signal ratio' },
        { name: 'iterations', displayName: 'RL Iterations', visibleWhen: ({ mode }) => mode === 'richardson-lucy', type: 'integer', default: 20, min: 1, max: MAX_RL_ITERATIONS, step: 1, description: 'Richardson-Lucy iteration count' },
      ],
    };
  }
}
