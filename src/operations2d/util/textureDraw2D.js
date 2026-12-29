import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { setPointwiseRegions2D } from '../../gpuRuntime/pointwiseRegion2D.js';
import { VS_QUAD_PASSTHROUGH } from '../../shaders/common.js';

// createProgram registers its handle with the context root for disposal. Sibling
// targets share that handle until context loss invalidates this lookup.
const programsByContext = new ContextResourceCache();

export function getTextureDrawProgram2D(output, fragmentShader) {
  const gl = output.gl;
  let programs = programsByContext.get(gl);
  if (!programs) {
    programs = new Map();
    programsByContext.set(gl, programs);
  }
  let program = programs.get(fragmentShader);
  if (!program) {
    program = output.createProgram(VS_QUAD_PASSTHROUGH, fragmentShader);
    if (!program) return null;
    programs.set(fragmentShader, program);
  }

  return program;
}

export function beginTextureDraw2D(gl, output, program) {
  gl.bindFramebuffer(gl.FRAMEBUFFER, output.fbo);
  gl.viewport(0, 0, output.width, output.height);
  gl.disable(gl.BLEND);
  gl.colorMask(true, true, true, true);
  gl.useProgram(program.handle);
}

/** Draw a fullscreen pass reading from two source textures. */
export function drawTwoTexturePass2D(gl, destAcc, texA, texB, prog, setUniforms) {
  beginTextureDraw2D(gl, destAcc, prog);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, texA);
  gl.uniform1i(prog.locs.u_texA, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, texB);
  gl.uniform1i(prog.locs.u_texB, 1);
  if (setUniforms) setUniforms(prog.locs);
  destAcc.drawQuad(prog);
}

export function drawPointwiseBinary2D(inputA, inputB, output, fragmentShader, setParameters, params) {
  const gl = output?.gl;
  if (!gl || inputA?.gl !== gl || inputB?.gl !== gl || gl.isContextLost() ||
      inputA.contextLost || inputB.contextLost || output.contextLost) return false;
  const textureA = inputA.accumTexture, textureB = inputB.accumTexture;
  if (!textureA || !textureB || !output.fbo || !output.accumTexture ||
      textureA === output.accumTexture || textureB === output.accumTexture) return false;

  const program = getTextureDrawProgram2D(output, fragmentShader);
  if (!program) return false;
  drawTwoTexturePass2D(gl, output, textureA, textureB, program, locs => {
    setPointwiseRegions2D(gl, program, inputA, output, inputB);
    setParameters?.(gl, locs, params);
  });
  output.dataVersion++;
  return true;
}
