import { parseTermRule2D } from '../signals/validateSignalExpression.js';
import { FUNCTION_TERM, ADD } from '../signals/tokens.js';
import { setPointwiseRegions2D } from '../gpuRuntime/pointwiseRegion2D.js';
import { drawChannels } from './drawChannels.js';

function parseTerms(rule, count) {
  try {
    return parseTermRule2D(rule, count);
  } catch (error) {
    console.error('Cannot combine Signal 2D terms', error);
    return null;
  }
}

// A + (B + C) can differ from (A + B) + C in floating point. Blending in
// source order is valid only for the latter, including a single operand.
function canBlend(postfix) {
  return postfix.every((token, index) =>
    token === (index === 0 || index % 2 ? FUNCTION_TERM : ADD));
}

function drawBinary(target, program, a, b, operation, fbo, channel, phase = false) {
  const { gl } = target;
  const { locs } = program;
  gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
  gl.viewport(0, 0, target.width, target.height);
  gl.disable(gl.BLEND);
  gl.useProgram(program.handle);
  gl.activeTexture(gl.TEXTURE0);
  gl.bindTexture(gl.TEXTURE_2D, a.texture);
  gl.uniform1i(locs.u_texA, 0);
  gl.activeTexture(gl.TEXTURE1);
  gl.bindTexture(gl.TEXTURE_2D, b.texture);
  gl.uniform1i(locs.u_texB, 1);
  gl.uniform1i(locs.u_operation, operation);
  gl.uniform1i(locs.u_resident, 1);
  if (locs.u_phaseOperands) {
    gl.uniform1i(locs.u_phaseOperands, phase ? 1 | (a.tail ? 2 : 0) | (b.tail ? 4 : 0) : 0);
  }
  setPointwiseRegions2D(gl, program, a.grid, target, b.grid);
  gl.colorMask(channel !== 'imag', channel !== 'real', !channel, !channel);
  try {
    target.drawQuad(program);
  } finally {
    if (channel) gl.colorMask(true, true, true, true);
  }
}

// Raw texture callers supply same-grid operands. Expressions below keep the
// grid of each operand until the draw so padding cannot stretch a signal.
export function _combineTextures(texA, texB, operation, targetFbo) {
  if (!this.isSupported || !this.progCombineGpu) return;
  drawBinary(this, this.progCombineGpu, { grid: this, texture: texA },
    { grid: this, texture: texB }, operation, targetFbo);
}

export function _combineTexturesComplex(texA, texB, operation, targetFbo) {
  if (!this.isSupported || !this.progCombineComplexGpu) return;
  drawBinary(this, this.progCombineComplexGpu, { grid: this, texture: texA },
    { grid: this, texture: texB }, operation, targetFbo);
}

function gridOf({ width, height, dimX, dimY, zeroCentered }) {
  return { width, height, dimX, dimY, zeroCentered };
}

// A result may reuse a previous temporary only after its last draw as an
// operand. Never allocate a new texture for an already resident source.
function evaluateStack(target, postfix, channel, nextOperand, accumulate) {
  const program = channel ? target.progCombineGpu : target.progCombineComplexGpu;
  const stack = [];
  const free = [];
  let nextSlot = 0;
  let term = 0;
  function scratch() {
    if (free.length) return free.pop();
    return { ...target._getPoolTexture(nextSlot++), grid: target };
  }
  for (let i = 0; i < postfix.length; i++) {
    const token = postfix[i];
    if (token === FUNCTION_TERM) {
      stack.push(nextOperand(term++, scratch));
      continue;
    }
    const b = stack.pop();
    const a = stack.pop();
    const direct = !accumulate && i === postfix.length - 1;
    const result = direct ? target : scratch();
    const phase = channel === 'phase';
    drawBinary(target, program, a, b, token, result.fbo, direct ? channel : null, phase);
    if (!direct) result.tail = phase;
    if (a.grid === target) free.push(a);
    if (b.grid === target) free.push(b);
    if (!direct) stack.push(result);
  }
  if (accumulate) {
    drawChannels(target, { ...gridOf(target), accumTexture: stack[0].texture },
      { sourceChannel: 'real', targetChannel: channel, additive: true });
  }
}

function evaluateResident(target, sources, rule, channel) {
  if (!target.isSupported || target.contextLost || !sources?.length) return false;
  const postfix = parseTerms(rule, sources.length);
  if (!postfix) return false;
  for (const source of sources) {
    if (!source?.isSupported || source.contextLost || source.gl !== target.gl ||
        !source.accumTexture || source.accumTexture === target.accumTexture ||
        source.dimX !== target.dimX || source.dimY !== target.dimY) return false;
  }

  // The G lane of a phase plane can carry the low part of the angle.
  // Plain additive blending would lose the rounding error of each sum.
  const phasePair = channel === 'phase' && (sources.length > 1 || sources[0].hasPhaseTail);
  if (channel === 'phase' && !phasePair) channel = 'real';
  // Scalar results have one active lane. Zero its counterpart once. Complex
  // results overwrite both lanes, including padding, on their first draw.
  const gl = target.gl;
  const scissor = gl.isEnabled(gl.SCISSOR_TEST);
  if (scissor) gl.disable(gl.SCISSOR_TEST);
  try {
    if (channel && !phasePair) target.clear();
    if ((!phasePair || sources.length === 1) && canBlend(postfix)) {
      for (let i = 0; i < sources.length; i++) {
        drawChannels(target, sources[i], { sourceChannel: channel, targetChannel: channel, additive: i !== 0 });
      }
    } else {
      evaluateStack(target, postfix, channel,
        index => ({ texture: sources[index].accumTexture, grid: sources[index], tail: sources[index].hasPhaseTail }), false);
    }
    target.dataVersion++;
    if (phasePair) target.phaseTailVersion = target.dataVersion;
    return true;
  } finally {
    if (scissor) gl.enable(gl.SCISSOR_TEST);
  }
}

export function evaluateFromAccumulators(sources, rule, targetChannel = 'real') {
  return evaluateResident(this, sources, rule, targetChannel);
}

export function evaluateComplexFromAccumulators(sources, rule) {
  return evaluateResident(this, sources, rule, null);
}

// The separable-array API adds its result into an existing channel. Each
// generated scalar term lives in R, even when the final destination is G.
export function evaluateExpression(termData, rule, targetChannel = 'real') {
  if (!this.isSupported || this.contextLost || !termData?.length) return false;
  const postfix = parseTerms(rule, termData.length);
  if (!postfix) return false;
  if (canBlend(postfix)) {
    for (const term of termData) this.addTerm(term.dataA, term.dataB, term.mode, targetChannel);
  } else {
    evaluateStack(this, postfix, targetChannel, (index, scratch) => {
      const term = termData[index];
      const operand = scratch();
      this.writeTerm(term.dataA, term.dataB, term.mode, 'real', operand.fbo);
      return operand;
    }, true);
    this.dataVersion++;
  }
  return true;
}
