import { centralDifference } from '../../signals/centralDifference.js';
import { validateCalculusParameters, calculusParameterError, gradientSymbol } from '../../signals/operations/calculusDefinition.js';
import { SCALED_COMPLEX_GLSL } from '../../gpuRuntime/scaledComplexGLSL.js';
/**
 * Derivative2DOp - 2D discrete gradient (central differences)
 *
 * GPU-based: computes gradient magnitude or directional derivative.
 *
 * Modes:
 * - 'magnitude': |∇f| = sqrt(|df/dx|² + |df/dy|²) — real gradient norm
 * - 'x': ∂f/∂x — horizontal derivative
 * - 'y': ∂f/∂y — vertical derivative
 *
 * Uses central difference: df/dx ≈ (f[x+1] - f[x-1]) / 2
 * With circular boundary conditions by default.
 */

import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { drawUnaryTexture2D } from '../util/drawUnaryTexture2D.js';

// DANGEROUS ALTERNATIVE CODEPATH: GPU-resident counterpart of the shared
// central difference used by the existing array adapter. Independently checked
// against stencils; remove when execution backends share a compiled kernel.
export const FS_DERIVATIVE_2D = `#version 300 es
precision highp float;
precision highp int;
uniform sampler2D u_source;
uniform ivec2 u_dataSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform int u_mode;
out vec4 outColor;
${SCALED_COMPLEX_GLSL}

vec2 sampleAt(ivec2 data) {
    return texelFetch(u_source, (data + u_dataSize) % u_dataSize + u_inputOrigin, 0).rg;
}

float stableLength(vec4 v) {
    vec4 a = abs(v);
    // Match Math.hypot even on GPUs where max drops a NaN operand.
    uvec4 bits = floatBitsToUint(a);
    uvec4 infinity = uvec4(0x7f800000u);
    if (any(equal(bits, infinity))) return uintBitsToFloat(0x7f800000u);
    if (any(greaterThan(bits, infinity))) return uintBitsToFloat(0x7fc00000u);
    float scale = max(max(a.x, a.y), max(a.z, a.w));
    return scale == 0.0 ? 0.0 : scale * length(vec4(scaleComplex(v.xy, scale), scaleComplex(v.zw, scale)));
}

void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_dataSize))) {
        outColor = vec4(0.0);
        return;
    }
    vec2 dx = sampleAt(data + ivec2(1, 0)) * 0.5 - sampleAt(data - ivec2(1, 0)) * 0.5;
    vec2 dy = sampleAt(data + ivec2(0, 1)) * 0.5 - sampleAt(data - ivec2(0, 1)) * 0.5;
    // The norm combines both complex components and both spatial directions.
    vec2 value = u_mode == 1 ? dx : u_mode == 2 ? dy
        : vec2(stableLength(vec4(dx, dy)), 0.0);
    outColor = vec4(value, 0.0, 1.0);
}
`;

const MODE_MAP = { magnitude: 0, x: 1, y: 2 };

function derivativeLessonDefinition({ mode } = {}, _formatNumber, yAxisMode = 'math') {
  if (mode === 'x') return String.raw`D_x f[x,y] = \frac{f[x+1,y]-f[x-1,y]}{2}`;
  // The signed Y difference always takes the sample above minus the one
  // below. Only the displayed coordinates of those neighbors change.
  if (mode === 'y') return yAxisMode === 'image'
    ? String.raw`D_y f[x,y] = \frac{f[x,y-1]-f[x,y+1]}{2}`
    : String.raw`D_y f[x,y] = \frac{f[x,y+1]-f[x,y-1]}{2}`;
  return String.raw`\begin{gathered}a=D_x f\\b=D_y f\\${gradientSymbol(mode)}f=|\nabla f|\\=\sqrt{|a|^2+|b|^2}\end{gathered}`;
}

function setDerivativeUniforms(gl, prog, input, output, params) {
  const inputRegion = getSignalTextureRegion(input);
  const outputRegion = getSignalTextureRegion(output);
  gl.uniform2i(prog.locs.u_dataSize, inputRegion.width, inputRegion.height);
  gl.uniform2i(prog.locs.u_inputOrigin, inputRegion.x, inputRegion.y);
  gl.uniform2i(prog.locs.u_outputOrigin, outputRegion.x, outputRegion.y);
  gl.uniform1i(prog.locs.u_mode, MODE_MAP[params.mode]);
}

export class Derivative2DOp {
  constructor(params = {}) {
    validateCalculusParameters('derivative', params, 2);
    this.params = {
      mode: params.mode ?? 'magnitude',
    };
  }

  execute(inputAcc, outputAcc) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_DERIVATIVE_2D, setDerivativeUniforms, this.params);
  }

  // DANGEROUS ALTERNATIVE CODEPATH: existing mixed-domain array adapter.
  // Shares the audited central difference; remove with that executor route.
  executeOpenCV(realIn, imagIn, rows, cols) {
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    const mode = this.params.mode;

    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const idx = y * cols + x;
        // Central differences with circular wrapping
        const xL = ((x - 1) % cols + cols) % cols;
        const xR = ((x + 1) % cols + cols) % cols;
        const yU = ((y - 1) % rows + rows) % rows;
        const yD = ((y + 1) % rows + rows) % rows;

        const dxRe = centralDifference(realIn[y * cols + xR], realIn[y * cols + xL]);
        const dxIm = centralDifference(imagIn[y * cols + xR], imagIn[y * cols + xL]);
        const dyRe = centralDifference(realIn[yD * cols + x], realIn[yU * cols + x]);
        const dyIm = centralDifference(imagIn[yD * cols + x], imagIn[yU * cols + x]);

        if (mode === 'x') {
          real[idx] = dxRe;
          imag[idx] = dxIm;
        } else if (mode === 'y') {
          real[idx] = dyRe;
          imag[idx] = dyIm;
        } else {
          real[idx] = Math.hypot(dxRe, dxIm, dyRe, dyIm);
          // The allocated imaginary channel remains zero for a real norm.
        }
      }
    }
    return { real, imag };
  }

  getParams() { return { ...this.params }; }

  setParams(params) {
    validateCalculusParameters('derivative', params, 2);
    if (params.mode !== undefined) this.params.mode = params.mode;
  }

  static getOutputIsRealOnly(input, params = {}) {
    return (params.mode ?? 'magnitude') === 'magnitude' || input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input, params = {}) {
    return (params.mode ?? 'magnitude') !== 'magnitude' && input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getParameterError(params) { return calculusParameterError('derivative', params, 2); }

  static getMetadata() {
    return {
      id: 'derivative',
      name: 'Derivative (Gradient)',
      symbol: '∇f',
      description: '2D gradient via central differences',
      category: 'Math',
      mathDefinition: derivativeLessonDefinition(),
      getMathDefinition: derivativeLessonDefinition,
      parameters: [
        {
          name: 'mode',
          displayName: 'Mode',
          type: 'select',
          options: [
            { value: 'magnitude', label: 'Magnitude' },
            { value: 'x', label: 'X (right)' },
            { value: 'y', label: 'Y (up)' },
          ],
          default: 'magnitude',
          description: 'Change per pixel, rightward for X and upward for Y.',
        },
      ],
    };
  }
}
