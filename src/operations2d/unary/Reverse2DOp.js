import { fftOutputOrigin2D } from '../../signals/coordinateOrder2D.js';
import { walshOrigin2D } from '../../signals/coordinateAxes2D.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { drawUnaryTexture2D, setPermutationRegions2D } from '../util/drawUnaryTexture2D.js';

// DANGEROUS ALTERNATIVE CODEPATH counterpart: this is the normal GPU permutation;
// executeOpenCV below serves existing mixed array chains. Keep their audited
// pixel mappings equivalent; remove the array adapter when that caller is removed.
export const FS_REVERSE_2D = `#version 300 es
precision highp float;
uniform sampler2D u_source;
uniform ivec2 u_inputSize;
uniform ivec2 u_start;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
out vec4 outColor;
void main() {
    ivec2 data = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(data, ivec2(0))) || any(greaterThanEqual(data, u_inputSize))) {
        outColor = vec4(0.0);
        return;
    }
    ivec2 source = u_start - data;
    if (source.x < 0) source.x += u_inputSize.x;
    if (source.y < 0) source.y += u_inputSize.y;
    vec4 value = texelFetch(u_source, source + u_inputOrigin, 0);
    outColor = vec4(value.rg, 0.0, 1.0);
}
`;

// Both permutations step backward from the source of output pixel (0, 0).
function start(width, height, about, centered, yAxisMode, axes) {
  if (about !== 'origin') return [width - 1, height - 1];
  const { x, y } = walshOrigin2D(axes, width, height) ?? fftOutputOrigin2D(width, height, centered, yAxisMode);
  return [2 * x % width, 2 * y % height];
}

function reversalDefinition(params = {}) {
  return params.about === 'origin'
    ? 'g(x,y) = f(-x \\bmod N_x,\\,-y \\bmod N_y)'
    : 'g(x,y) = f(N_x - 1 - x,\\, N_y - 1 - y)';
}

export class Reverse2DOp {
  constructor(params = {}) {
    this.setParams(params);
  }

  execute(inputAcc, outputAcc, _suspendForBackend, yAxisMode, inputAxes) {
    return drawUnaryTexture2D(inputAcc, outputAcc, FS_REVERSE_2D, (gl, program, input, output) => {
      setPermutationRegions2D(gl, program, input, output);
      const { width, height } = getSignalTextureRegion(input);
      gl.uniform2i(program.locs.u_start, ...start(width, height, this.params.about, input.zeroCentered ?? true, yAxisMode, inputAxes));
    });
  }

  // DANGEROUS ALTERNATIVE CODEPATH: mixed array-domain chains avoid transfers
  // by retaining Float64 samples. Midpoint image reversal deliberately differs
  // from 1D indexed-origin Reverse. GPU parity and forward routing are audited;
  // remove this adapter if array-domain chaining is removed.
  executeOpenCV(realIn, imagIn, rows, cols, { zeroCentered = true, yAxisMode, coordinateAxes } = {}) {
    if (!Number.isSafeInteger(rows) || !Number.isSafeInteger(cols) || rows < 0 || cols < 0
      || realIn.length !== rows * cols || imagIn.length !== rows * cols) {
      throw new Error('Reordering channels must match nonnegative integer rows × columns.');
    }
    const N = rows * cols;
    const real = new Float64Array(N);
    const imag = new Float64Array(N);
    if (!N) return { real, imag };
    const [sx, sy] = start(cols, rows, this.params.about, zeroCentered, yAxisMode, coordinateAxes);
    for (let y = 0; y < rows; y++) {
      const row = (sy >= y ? sy - y : sy - y + rows) * cols;
      for (let x = 0; x < cols; x++) {
        const dst = y * cols + x;
        const src = row + (sx >= x ? sx - x : sx - x + cols);
        real[dst] = realIn[src];
        imag[dst] = imagIn[src];
      }
    }
    return { real, imag };
  }

  getParams() { return { ...this.params }; }
  setParams({ about = this.params?.about ?? 'midpoint' } = {}) {
    if (about !== 'midpoint' && about !== 'origin') throw new Error('Unknown Reverse center.');
    this.params = { about };
  }

  // Pixel rearrangement only — values unchanged
  static getOutputRange(inputRange, _params, input) {
    if (!inputRange) return inputRange;
    return { ...inputRange, isRealOnly: input?.isRealOnly === true };
  }

  static getOutputIsRealOnly(input) {
    return input?.isRealOnly === true;
  }

  static getOutputIsImagOnly(input) {
    return input?.isImagOnly === true;
  }

  static getDomain() { return 'either'; }

  static getMetadata() {
    return {
      id: 'reverse',
      name: 'Reverse',
      symbol: 'rev(f)',
      description: 'Reflect both axes about the image midpoint or indexed origin',
      category: 'Spatial',
      mathDefinition: reversalDefinition(),
      getMathDefinition: reversalDefinition,
      parameters: [{
        name: 'about', displayName: 'Reverse about', type: 'select', default: 'midpoint',
        options: [
          { value: 'midpoint', label: 'Image midpoint' },
          { value: 'origin', label: 'Indexed origin (circular)' },
        ],
      }],
    };
  }
}
