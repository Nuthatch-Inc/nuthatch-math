import { getSignalTextureRegion } from './readSignalRegion.js';

// Pointwise operations preserve logical framebuffer row order, independently of
// the padding/backing shape of either texture. They do not reinterpret yAxisMode.
export const POINTWISE_REGION_2D = `
uniform ivec2 u_logicalSize;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_inputOriginB;
`;

export function setPointwiseRegions2D(gl, prog, input, output, inputB = null) {
  const source = getSignalTextureRegion(input);
  const target = getSignalTextureRegion(output);
  const second = inputB ? getSignalTextureRegion(inputB) : null;
  if (source.width !== target.width || source.height !== target.height ||
      (second && (second.width !== target.width || second.height !== target.height))) {
    throw new RangeError('Pointwise operands must have the same logical dimensions.');
  }
  gl.uniform2i(prog.locs.u_logicalSize, target.width, target.height);
  gl.uniform2i(prog.locs.u_outputOrigin, target.x, target.y);
  gl.uniform2i(prog.locs.u_inputOrigin, source.x, source.y);
  if (second) gl.uniform2i(prog.locs.u_inputOriginB, second.x, second.y);
}
