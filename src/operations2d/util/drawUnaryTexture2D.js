import { beginTextureDraw2D, getTextureDrawProgram2D } from './textureDraw2D.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';

export function canDrawUnaryTexture2D(input, output) {
  const gl = output?.gl;
  return Boolean(gl && input?.gl === gl && !input.contextLost && !output.contextLost && !gl.isContextLost()
    && input.accumTexture && output.fbo && output.accumTexture && input.accumTexture !== output.accumTexture);
}

export function drawUnaryTexture2D(input, output, fragmentShader, setUniforms = setPointwiseRegions2D, params) {
  if (!canDrawUnaryTexture2D(input, output)) return false;
  const gl = output.gl;
  const program = getTextureDrawProgram2D(output, fragmentShader);
  if (!program) return false;
  beginTextureDraw2D(gl, output, program);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, input.accumTexture);
  gl.uniform1i(program.locs.u_source, 0);
  setUniforms(gl, program, input, output, params);
  output.drawQuad(program);
  output.dataVersion++;
  return true;
}

// Permutations index the source dimensions. Quarter turns and transposes swap
// the output axes, while each texture retains its own padding and origin.
export function setPermutationRegions2D(gl, program, input, output) {
  const source = getSignalTextureRegion(input);
  const target = getSignalTextureRegion(output);
  gl.uniform2i(program.locs.u_inputSize, source.width, source.height);
  gl.uniform2i(program.locs.u_inputOrigin, source.x, source.y);
  gl.uniform2i(program.locs.u_outputOrigin, target.x, target.y);
}
