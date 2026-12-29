import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';
import { Conjugate2DOp } from './Conjugate2DOp.js';

// Matrix rows run down from the top. Texture rows run up from the bottom.
// Convert both row indices around the swap, regardless of the plotted Y labels.
export const FS_MATRIX_TRANSPOSE_2D = `#version 300 es
precision highp float;
uniform highp sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform bool u_adjoint;
out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize.yx))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = u_inputSize - ivec2(1) - data.yx;
    vec2 value = texelFetch(u_source, source + u_inputOrigin, 0).rg;
    outColor = vec4(value.r, u_adjoint ? -value.g : value.g, 0.0, 1.0);
}
`;

function setUniforms(gl, program, input, output, mode) {
  setPermutationRegions2D(gl, program, input, output);
  gl.uniform1i(program.locs.u_adjoint, mode === 'adjoint' ? 1 : 0);
}

function definition({ mode } = {}) {
  return mode === 'adjoint'
    ? '(A^{\\mathsf{H}})_{rc}=\\overline{A_{cr}}'
    : '(A^{\\mathsf{T}})_{rc}=A_{cr}';
}

export class MatrixTranspose2DOp {
  constructor(params = {}) {
    this.mode = 'plain';
    this.setParams(params);
  }

  getParams() { return { mode: this.mode }; }

  setParams({ mode = this.mode } = {}) {
    if (mode !== 'plain' && mode !== 'adjoint') throw new RangeError('Choose Plain or Conjugate (adjoint).');
    this.mode = mode;
  }

  execute(input, output) {
    if (input?.dimX !== output?.dimY || input?.dimY !== output?.dimX) return false;
    return drawUnaryTexture2D(input, output, FS_MATRIX_TRANSPOSE_2D, setUniforms, this.mode);
  }

  static getDomain() { return 'gpu'; }
  static getOutputDimensions(_params, dimX, dimY) { return { dimX: dimY, dimY: dimX }; }
  static getOutputIsRealOnly(input) { return input?.isRealOnly === true; }
  static getOutputIsImagOnly(input) { return input?.isImagOnly === true; }

  static getOutputRange(range, params, input) {
    if (!range) return null;
    const bounds = params?.mode === 'adjoint' ? Conjugate2DOp.getOutputRange(range, params, input) : range;
    return { ...bounds, isRealOnly: input?.isRealOnly === true };
  }

  static getMetadata() {
    return {
      id: 'matrix-transpose', name: 'Matrix Transpose', symbol: 'Aᵀ', category: 'Math',
      description: 'Turn each row of the displayed matrix into a column, starting at the top left.',
      mathDefinition: definition(),
      getMathDefinition: definition,
      complexNote: 'Use Matrix to inspect the entries. Conjugate (adjoint) also changes the sign of the imaginary part.',
      parameters: [{
        name: 'mode', displayName: 'Mode', type: 'select', default: 'plain',
        options: [{ value: 'plain', label: 'Plain' }, { value: 'adjoint', label: 'Conjugate (adjoint)' }],
        description: 'Plain keeps each entry. Conjugate (adjoint) takes its complex conjugate.',
      }],
    };
  }
}
