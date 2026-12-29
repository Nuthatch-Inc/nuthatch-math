import { getSignalTextureRegion } from '../gpuRuntime/readSignalRegion.js';

// Write a whole pair or just the selected lane. When adding expression
// terms, blend both components together and leave the source untouched.
export function drawChannels(target, source, {
  second, polar, realOnly, placement, sourceChannel, targetChannel, additive,
}) {
  const gl = target.gl;
  const program = target.progRealImag;
  const { locs } = program;
  gl.useProgram(program.handle);
  setChannelRegions(gl, locs, source, second, target, placement);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, source.accumTexture);
  gl.uniform1i(locs.u_source, 0);
  if (second) {
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, second.accumTexture);
    gl.activeTexture(gl.TEXTURE0);
  }
  gl.uniform1i(locs.u_second, second ? 1 : 0);
  gl.uniform1i(locs.u_split, second ? 1 : 0);
  gl.uniform1i(locs.u_polar, polar ? 1 : 0);
  gl.uniform1i(locs.u_phaseTail, (second ? second.hasPhaseTail : source.hasPackedPhaseTail) ? 1 : 0);
  gl.uniform1i(locs.u_realOnly, realOnly ? 1 : 0);
  gl.uniform1i(locs.u_copyLane, sourceChannel === 'imag' ? 2 : sourceChannel === 'real' ? 1 : 0);

  gl.bindFramebuffer(gl.FRAMEBUFFER, target.fbo);
  gl.viewport(0, 0, target.width, target.height);
  if (additive) {
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE);
  } else {
    gl.disable(gl.BLEND);
  }
  const scissorEnabled = gl.isEnabled(gl.SCISSOR_TEST);
  if (scissorEnabled) gl.disable(gl.SCISSOR_TEST);
  const masked = targetChannel === 'real' || targetChannel === 'imag';
  gl.colorMask(targetChannel !== 'imag', targetChannel !== 'real', !masked, !masked);
  try {
    target.drawQuad(program);
  } finally {
    if (additive) gl.disable(gl.BLEND);
    if (masked) gl.colorMask(true, true, true, true);
    if (scissorEnabled) gl.enable(gl.SCISSOR_TEST);
  }
}

function setChannelRegions(gl, locs, source, second, target, placement) {
  const a = getSignalTextureRegion(source);
  const b = second ? getSignalTextureRegion(second) : a;
  if (a.width !== b.width || a.height !== b.height) {
    throw new RangeError('Channel textures must have the same logical dimensions.');
  }
  const out = getSignalTextureRegion(target);
  // Clip against both logical rectangles. Padding can hold old values and
  // the two source textures can have different backing sizes and origins.
  const dx = placement?.offsetX ?? 0, dy = placement?.offsetY ?? 0;
  const sx = Math.max(0, -dx), sy = Math.max(0, -dy);
  const tx = Math.max(0, dx), ty = Math.max(0, dy);
  gl.uniform2i(locs.u_logicalSize, Math.max(0, Math.min(a.width - sx, out.width - tx)),
    Math.max(0, Math.min(a.height - sy, out.height - ty)));
  gl.uniform2i(locs.u_inputOrigin, a.x + sx, a.y + sy);
  gl.uniform2i(locs.u_inputOriginB, b.x + sx, b.y + sy);
  gl.uniform2i(locs.u_outputOrigin, out.x + tx, out.y + ty);
}
