import {
  DEFAULT_PHASE_UNWRAP_METHOD, PHASE_UNWRAP_METHODS, validatePhaseUnwrapMethod,
  DEFAULT_PHASE_UNWRAP_COST, PHASE_UNWRAP_COSTS, phaseUnwrapCostMode,
} from '../../signals/phaseUnwrapMethod.js';
import { COMPLEX_REPRESENTATIONS_GLSL } from '../../gpuRuntime/complexRepresentationsGLSL.js';
import { complexPhase } from '../../signals/complexRepresentations.js';
import { phaseLessonDefinition, representationBoolean } from '../../signals/operations/representationParameters.js';
/**
 * Phase2DOp - Extract phase (argument) of a 2D complex signal
 *
 * GPU-based phase extraction: ∠f = atan2(Im, Re)
 * Output is real-only, wrapped values in [-π, π].
 *
 * Parameters:
 * - unwrap: If true, unwrap phase using SNAPHU 2D statistical algorithm
 */

import { canDrawUnaryTexture2D, drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';
import { PendingOperationBackend } from '../PendingOperationBackend.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';

export const FS_PHASE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform vec4 u_sourceRegion;
uniform vec4 u_targetRegion;
in vec2 v_uv;
out vec4 outColor;
${COMPLEX_REPRESENTATIONS_GLSL}

void main() {
    vec2 cell = floor(gl_FragCoord.xy) - u_targetRegion.xy;
    if (any(lessThan(cell, vec2(0.0))) || any(greaterThanEqual(cell, u_targetRegion.zw))) {
        outColor = vec4(0.0, 0.0, 0.0, 0.0);
        return;
    }

    vec4 src = texelFetch(u_source, ivec2(cell + u_sourceRegion.xy), 0);
    // The phase of zero uses the same display convention as the 1D operation.
    float phase = complexPhase(src.rg);
    outColor = vec4(phase, 0.0, 0.0, 1.0);
}
`;

// Track SNAPHU initialization state (shared across instances)
// Unwrapping requires an explicitly supplied 2D solver. Reading the wrapped
// phase has no such dependency. The provider owns its compiled code and data.
let solver;
let pending;
export function setPhaseUnwrapper(provider) {
  if (['prepare', 'available', 'unwrap'].some(key => typeof provider?.[key] !== 'function')) {
    throw new TypeError('A phase solver must provide prepare, available and unwrap functions.');
  }
  solver = provider;
  pending = undefined;
}

export function isPhaseUnwrapperReady() {
  return solver?.available() === true;
}

export function preparePhaseUnwrapper() {
  if (!solver) throw new Error('Supply a 2D phase solver with setPhaseUnwrapper() before unwrapping.');
  if (!pending) {
    const request = solver.prepare().then(ok => {
      if (!ok && pending === request) pending = undefined;
      return ok;
    }, error => {
      if (pending === request) pending = undefined;
      throw error;
    });
    pending = request;
  }
  return pending;
}

function setPhaseUniforms(gl, prog, input, output) {
  const sourceRegion = getSignalTextureRegion(input);
  const targetRegion = getSignalTextureRegion(output);
  gl.uniform4f(prog.locs.u_sourceRegion, sourceRegion.x, sourceRegion.y, sourceRegion.width, sourceRegion.height);
  gl.uniform4f(prog.locs.u_targetRegion, targetRegion.x, targetRegion.y, targetRegion.width, targetRegion.height);
}

export class Phase2DOp {
  constructor(params = {}) {
    const { unwrapCost = DEFAULT_PHASE_UNWRAP_COST } = params;
    phaseUnwrapCostMode(unwrapCost);
    this.params = {
      unwrapCost,
      unwrap: representationBoolean(params.unwrap ?? false, 'unwrap'),
      unwrapMethod: validatePhaseUnwrapMethod(params.unwrapMethod ?? DEFAULT_PHASE_UNWRAP_METHOD),
    };
  }

  getUnwrapOptions() {
    const { unwrapMethod, unwrapCost } = this.params;
    return { method: unwrapMethod, costMode: phaseUnwrapCostMode(unwrapCost) };
  }

  execute(inputAcc, outputAcc, suspendForBackend = false) {
    return this.executePhase(inputAcc, outputAcc, suspendForBackend);
  }

  executePhase(inputAcc, outputAcc, suspendForBackend, coherence) {
    if (!canDrawUnaryTexture2D(inputAcc, outputAcc)) return false;

    // If unwrap requested but SNAPHU not ready, start init and signal deferred
    // state so the caller can schedule re-evaluation after init completes.
    if (this.params.unwrap && !isPhaseUnwrapperReady()) {
      const ready = preparePhaseUnwrapper();
      if (suspendForBackend) throw new PendingOperationBackend('SNAPHU', ready);
      return false;
    }

    if (!drawUnaryTexture2D(inputAcc, outputAcc, FS_PHASE_2D, setPhaseUniforms)) return false;

    // Step 2: If unwrap enabled, readback → SNAPHU → upload
    if (this.params.unwrap) {
      const dimX = outputAcc.dimX || outputAcc.width;
      const dimY = outputAcc.dimY || outputAcc.height;

      // Read back wrapped phase from GPU
      const targetRegion = getSignalTextureRegion(outputAcc);
      const phaseData = outputAcc.readback('real', targetRegion, null, Float32Array);
      if (!phaseData) return false;

      // Run SNAPHU 2D phase unwrapping
      const unwrapped = solver.unwrap(phaseData, dimY, dimX, { ...this.getUnwrapOptions(), coherence });

      outputAcc.clear();
      outputAcc.addFull2DGpuOrder(unwrapped, 'real', targetRegion);
      outputAcc.dataVersion++;
    }

    return true;
  }

  // DANGEROUS ALTERNATIVE CODEPATH: array-resident OpenCV segments share the
  // audited 1D phase scalar, then the SAME SNAPHU implementation as GPU calls.
  // Avoid an otherwise unnecessary GPU transfer. Actual parity is covered by
  // representation-2d-contract-audit.js; remove with GPU-only segments.
  executeOpenCV(realIn, imagIn, rows, cols) {
    // If unwrap requested but SNAPHU not ready, start init and return null
    if (this.params.unwrap && !isPhaseUnwrapperReady()) {
      preparePhaseUnwrapper();
      return null;
    }

    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    for (let i = 0; i < N; i++) {
      real[i] = complexPhase(realIn[i], imagIn[i]);
    }

    // The wrapper owns its Float32 transfer. Retain these measured
    // angles for reconstruction with the selected integer offsets.
    return {
      real: this.params.unwrap ? solver.unwrap(real, rows, cols, this.getUnwrapOptions()) : real,
      imag,
    };
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    // Validate the entire update before changing the authored parameters.
    this.params = new Phase2DOp({ ...this.params, ...params }).getParams();
  }

  static getOutputRange(inputRange, params) {
    // When unwrapping, range is unbounded (depends on data)
    if (params?.unwrap) return null;
    return { minVal: -Math.PI, maxVal: Math.PI, isRealOnly: true };
  }

  static getOutputIsRealOnly() {
    return true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'phase',
      name: 'Phase',
      symbol: '\\angle f',
      description: 'Extract phase (argument) of complex signal',
      category: 'Complex',
      mathDefinition: phaseLessonDefinition({}, 2),
      getMathDefinition: params => phaseLessonDefinition(params, 2),
      complexNote: 'Output is real-only. Wrapped range [-π, π]; unwrapped range depends on the input.',
      parameters: [
        {
          name: 'unwrap',
          displayName: 'Unwrap Phase',
          type: 'boolean',
          default: false,
          description: 'Remove 2π discontinuities using the method selected below',
        },
        {
          name: 'unwrapMethod', displayName: 'Unwrapping method', type: 'select',
          default: DEFAULT_PHASE_UNWRAP_METHOD, options: PHASE_UNWRAP_METHODS,
          description: 'Quick unwrap gives an initial estimate. Full optimization refines it. The saved operation keeps the method you select.',
        },
        {
          name: 'unwrapCost', displayName: 'Cost model', type: 'select',
          default: DEFAULT_PHASE_UNWRAP_COST, options: PHASE_UNWRAP_COSTS,
          visibleWhen: ({ unwrap }) => unwrap === true,
          description: 'Use Smooth for wavefronts. The radar models use fixed settings for comparison.',
        },
      ],
    };
  }
}
