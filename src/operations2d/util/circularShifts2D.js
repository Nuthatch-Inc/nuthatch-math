import { ContextResourceCache } from '../../gpuRuntime/ContextResourceCache.js';
import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { beginTextureDraw2D, getTextureDrawProgram2D } from './textureDraw2D.js';

// An exact unit autocorrelation requires a translation that multiplies every
// stored sample by the same phase. On a finite grid of binary samples the
// possible multipliers are 1, i, -1 and -i (see selfCorrelationPeaks.js).
// Use the shorter dimension for rows. Each pass writes four narrow lines,
// one for each phase. No pixel data leaves the GPU.
const HEADER = `#version 300 es
precision highp float;
precision highp int;
uniform ivec2 u_size;
uniform highp sampler2D u_rows;
out vec4 outColor;
`;

const SAMPLES = `
uniform highp sampler2D u_field;
uniform ivec2 u_start;
uniform bool u_transpose;
uvec2 sampleBits(ivec2 p, int turn) {
    uvec2 bits = floatBitsToUint(texelFetch(u_field, u_start + (u_transpose ? p.yx : p), 0).rg);
    if ((turn & 1) != 0) bits = bits.yx;
    if (turn == 1 || turn == 2) bits.x ^= 0x80000000u;
    if (turn == 2 || turn == 3) bits.y ^= 0x80000000u;
    // Either signed zero counts as zero. The bit ordering otherwise just
    // needs to be a total order, including for subnormal samples.
    if (bits.x == 0x80000000u) bits.x = 0u;
    if (bits.y == 0x80000000u) bits.y = 0u;
    return bits;
}
`;

// Booth's two-candidate minimum rotation. At the first mismatch the larger
// candidate and its matched prefix cannot win. Two identical rotations left
// at the end are one primitive period apart.
const ROTATION = `
ivec2 rotation(int n, int turn) {
    int i = 0, j = 1, k = 0;
    while (i < n && j < n && k < n) {
        uvec2 a = at((i + k) % n, turn);
        uvec2 b = at((j + k) % n, turn);
        if (all(equal(a, b))) { k++; continue; }
        if (a.x > b.x || (a.x == b.x && a.y > b.y)) {
            i += k + 1;
            if (i == j) i++;
        } else {
            j += k + 1;
            if (i == j) j++;
        }
        k = 0;
    }
    return ivec2(min(i, j), k == n ? abs(i - j) : n);
}
`;

const ROWS = HEADER + SAMPLES + `
uvec2 at(int x, int turn) {
    return sampleBits(ivec2(x, int(gl_FragCoord.x)), turn);
}
` + ROTATION + `
void main() {
    outColor = vec4(rotation(u_size.x, int(gl_FragCoord.y)), 0.0, 1.0);
}
`;

// After aligning rows, a vertical shift must work for every column. Check
// the entire rotated column and record its required displacement and period.
const COLUMNS = HEADER + SAMPLES + `
uvec2 at(int y, int turn) {
    int start = int(texelFetch(u_rows, ivec2(y, turn), 0).r);
    return sampleBits(ivec2((start + int(gl_FragCoord.x)) % u_size.x, y), turn);
}
` + ROTATION + `
void main() {
    int turn = int(gl_FragCoord.y);
    int h = u_size.y;
    ivec2 a = rotation(h, 0);
    if (turn == 0) { outColor = vec4(0.0, a.y, 0.0, 1.0); return; }
    ivec2 b = rotation(h, turn);
    int dy = (a.x - b.x + h) % a.y;
    for (int y = 0; y < h; ++y) {
        if (any(notEqual(at((y + dy) % h, 0), at(y, turn)))) {
            outColor = vec4(-1.0); return;
        }
    }
    outColor = vec4(dy, a.y, 0.0, 1.0);
}
`;

// Each surviving dy gives one congruence on dx per row. Intersect their
// progressions. All moduli divide the width, so a growing stride at least
// doubles and the total number of additions per dy is bounded by 2*width.
const SHIFTS = HEADER + `
uniform highp sampler2D u_columns;
void main() {
    int dy = int(gl_FragCoord.x), turn = int(gl_FragCoord.y);
    int w = u_size.x, h = u_size.y;
    outColor = vec4(-1.0);
    for (int x = 0; x < w; ++x) {
        ivec2 col = ivec2(texelFetch(u_columns, ivec2(x, turn), 0).rg);
        if (col.y <= 0 || dy % col.y != col.x) return;
    }
    int dx = 0, stride = 1;
    for (int y = 0; y < h; ++y) {
        int target = int(texelFetch(u_rows, ivec2((y + dy) % h, 0), 0).r);
        ivec2 row = ivec2(texelFetch(u_rows, ivec2(y, turn), 0).rg);
        if (row.y <= 0) return;
        int start = (target + w - row.x) % row.y;
        while (dx < w && dx % row.y != start) dx += stride;
        if (dx >= w) return;
        int step = stride;
        while (stride <= w && stride % row.y != 0) stride += step;
        if (stride > w) return;
    }
    outColor = vec4(dx, stride, 0.0, 1.0);
}
`;

const scratch = new ContextResourceCache(entries => entries.forEach(acc => acc.dispose()));

export function disposeCircularShiftScratch(gl) {
  scratch.delete(gl);
}

export function circularShifts(input) {
  const { gl } = input;
  const region = getSignalTextureRegion(input);
  const transpose = region.height > region.width;
  const w = Math.max(region.width, region.height), h = Math.min(region.width, region.height);
  const buffers = scratch.get(gl) || [];
  if (!buffers.length) scratch.set(gl, buffers);
  let complete = false;
  try {
    for (const [index, shader] of [ROWS, COLUMNS, SHIFTS].entries()) {
      if (!buffers[index]) {
        const acc = input.createSibling();
        if (!acc) return null;
        acc.allowNonSquare = true;
        buffers.push(acc);
      }
      const target = buffers[index];
      target.resize(index === 1 ? w : h, 4);
      if (!target.isSupported || target.contextLost) return null;
      const program = getTextureDrawProgram2D(target, shader);
      if (!program) return null;
      const { locs } = program;
      beginTextureDraw2D(gl, target, program);
      gl.uniform2i(locs.u_size, w, h);
      if (index < 2) {
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, input.accumTexture);
        gl.uniform1i(locs.u_field, 0);
        gl.uniform2i(locs.u_start, region.x, region.y);
        gl.uniform1i(locs.u_transpose, transpose);
      }
      if (index > 0) {
        gl.activeTexture(gl.TEXTURE1);
        gl.bindTexture(gl.TEXTURE_2D, buffers[0].accumTexture);
        gl.uniform1i(locs.u_rows, 1);
      }
      if (index === 2) {
        gl.activeTexture(gl.TEXTURE2);
        gl.bindTexture(gl.TEXTURE_2D, buffers[1].accumTexture);
        gl.uniform1i(locs.u_columns, 2);
      }
      target.drawQuad(program);
    }
    complete = true;
    return buffers[2].accumTexture;
  } finally {
    if (!complete) scratch.delete(gl);
  }
}
