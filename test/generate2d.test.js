import assert from 'node:assert/strict';
import { test } from 'node:test';
import {
  compose2D, describeGenerator2D, generate2D, generatorTypes2D, prepareImage2D, resizeImage2D, readSampledField2D,
} from '@nuthatch/math/generate2d';
import { pupilToPsfOtfMtf } from '@nuthatch/math';
import { phaseReferenceLaw } from '@nuthatch/math/operations2d/util/phaseReference2D.js';
import { FUNCTION_TERM as T, ADD, MULTIPLY, DIVIDE, LEFT_PAREN, RIGHT_PAREN } from '@nuthatch/math/signals/tokens.js';

const close = (a, b) => assert.ok(Math.abs(a - b) < 1e-12, a + ' differs from ' + b);

test('all 2D generators accept their own resolved settings and return rectangular arrays', () => {
  for (const type of generatorTypes2D) {
    const { rows, cols, params, modes } = describeGenerator2D({ type, rows: 16, cols: 32 });
    const field = generate2D({ type, rows, cols, params });
    assert.equal(field.mode, modes[0], type);
    assert.deepEqual(field.params, params, type);
    for (const channel of [field.real, field.imag]) {
      assert.ok(channel instanceof Float64Array && channel.length === 512, type);
      assert.ok(channel.every(Number.isFinite), type);
    }
    if (field.isRealOnly) assert.ok(field.imag.every(value => value === 0), type);
  }
});

test('an analytical reference follows multiplication and rejects a cancellation between samples', () => {
  const formula = (terms, combineRule) => phaseReferenceLaw({
    dimensionX: 32, dimensionY: 16, zeroCentered: false, yAxisMode: 'image',
    representation: 'complex', complexExpression: { terms, combineRule },
  });
  const term = (functionType, params) => ({coordinateSystem: 'analytic', functionType, params});
  const wave = width => term('fourier-basis', { width });
  const product = formula([wave(3), wave(4)], [T, MULTIPLY, T]);
  close(product.linear[0], 2*Math.PI*7/12);
  close(product.center[0], 15.5);
  close(product.constant, 15.5*product.linear[0]);

  // Reversing the second wave preserves every integer sample. Only the
  // opposite pair has a zero at the unsampled point (4.5, 0.5).
  const beam = (centerX, sign) => term('gabor2d', { centerX, wavelength: 2, rotation: sign*Math.PI/2 });
  const a = beam(1,1), b = beam(8,1);
  assert.ok(formula([a,b], [T,ADD,T]).exchange);
  assert.equal(formula([a,beam(8,-1)], [T,ADD,T]), null);
  const mask = term('cylinder', { width: 8 });
  assert.ok(formula([mask,a,b], [T,MULTIPLY,LEFT_PAREN,T,ADD,T,RIGHT_PAREN]).usesAngle);
  assert.equal(formula([mask,a,b], [T,MULTIPLY,T,ADD,T]), null);
  assert.equal(formula([a,b], [T,DIVIDE,T]), null);
});

test('a close pass between columns preserves the turn, but an exact or poorly measured cancellation does not', () => {
  const near = (center, phase) => phaseReferenceLaw({
    representation:'complex', dimensionX:32, dimensionY:80, zeroCentered:true, yAxisMode:'math',
    complexExpression: { combineRule:[T,ADD,T], terms:[-1,1].map(sign=>({
      functionType:'gabor2d', coordinateSystem:'analytic', params:{
        sigmaX:16, sigmaY:16, wavelength:sign>0 ? 4 : 2,
        centerX:center+4*sign, phase:sign>0 ? phase : 0,
      },
    })) },
  });
  // At the midpoint the first carrier has phase 4π and the second has
  // phase −2π plus the offset. Crossing opposition changes one whole turn.
  const delta = .0002;
  const before = near(.5,Math.PI-delta), after = near(.5,Math.PI+delta);
  close(before.exchange.delta[0]-after.exchange.delta[0],2*Math.PI-2*delta);
  assert.equal(near(.5,Math.PI),null);
  assert.equal(near(.5,Math.PI+1e-9),null);
  assert.equal(near(0,Math.PI-delta),null);
  assert.equal(near(0,Math.PI+delta),null);
  assert.ok(near(0,Math.PI+.01));
});

test('a wave can gain two turns between separate amplitude crossings', () => {
  const term = (functionType, params) => ({coordinateSystem: 'analytic', functionType, params});
  const atPhase = (width, phase) => phaseReferenceLaw({
    representation: 'complex', dimensionX: 31, dimensionY: 17, zeroCentered: true, yAxisMode: 'math',
    complexExpression: {terms: [
      term('gaussian2d', {sigmaX: 4, sigmaY: Math.sqrt(72)}),
      term('gaussian2d', {amplitude: Math.exp(.5), sigmaX: 2.4, sigmaY: 12}),
      term('fourier-basis', {width, phase}),
    ], combineRule: [T, ADD, T, MULTIPLY, T]},
  });
  // Equal magnitudes at x = ±3 on the middle row. The modulated wave
  // gains two turns across that interval in the first case. In the
  // second it points opposite the plain Gaussian at the left crossing.
  close(atPhase(3, 0).exchange.divider[2], 4*Math.PI);
  assert.equal(atPhase(4, Math.PI/2), null);
});

test('a Gabor sum can use a rotated reference but must reject a zero between samples', () => {
  // After removing the middle Gaussian and carrier the two remaining
  // magnitudes are q exp(±βx). Together their squared magnitude is
  // 4q²(sinh²(βx) + sin²(kx)). This reaches 1 exactly at |x| = r.
  const pi = Math.PI, beta = pi/64, carrier = 15*pi/16;
  const testAt = (r, k = pi/36, period = 4) => {
    const q = 0.5 / Math.hypot(Math.sinh(beta*r), Math.sin(k*r));
    const terms = [0,1,-1].map(sign => {
      const x = sign*2, u = carrier + sign*k, v = sign ? 2*pi/period : 0;
      return { coordinateSystem: 'analytic', functionType: 'gabor2d', params: {
        centerX: x, sigmaX: 16, sigmaY: 16, amplitude: sign ? q*Math.exp(beta) : 1,
        phase: u*x + sign*pi/2, rotation: Math.atan2(v,u), wavelength: 2*pi/Math.hypot(u,v),
      } };
    });
    return phaseReferenceLaw({ representation: 'complex', dimensionX: 31, dimensionY: 17,
      zeroCentered: true, yAxisMode: 'math', complexExpression: { terms, combineRule: [T,ADD,T,ADD,T] } });
  };
  close(testAt(15.5).linear[0], carrier);
  assert.equal(testAt(15), null);
  assert.equal(testAt(14.5), null);

  // At x = 10 the pair must turn through this additional angle to
  // cancel the central wave. Only the shorter period reaches it for
  // |y| ≤ 8, even though neither image has a zero at a pixel center.
  const k = pi/48;
  const angle = Math.atan2(Math.tanh(10*beta), Math.tan(10*k));
  assert.ok(96*angle/(2*pi) > 8);
  assert.ok(64*angle/(2*pi) > 5 && 64*angle/(2*pi) < 6);
  const guide = testAt(10,k,96);
  assert.ok(guide?.usesAngle);
  assert.equal(testAt(10,k,64), null);
});

test('tilted and multi-wave phase guides must exclude cancellations between pixels', () => {
  const term = (functionType, params) => ({ coordinateSystem: 'analytic', functionType, params });
  const law = (terms, combineRule) => phaseReferenceLaw({
    representation: 'complex', dimensionX: 31, dimensionY: 17, zeroCentered: true, yAxisMode: 'math',
    complexExpression: { terms, combineRule },
  });
  const rotation = Math.PI/4;
  const tilted = phase => law([
    term('gaussian2d', { sigmaX: 12, sigmaY: 24/Math.SQRT2, rotation }),
    term('gaussian2d', { amplitude: Math.exp(.5), sigmaX: 12/Math.sqrt(17), sigmaY: 24, rotation }),
    term('fourier-basis', { width: 3, phase, rotation }),
  ], [T, ADD, T, MULTIPLY, T]);
  const [c,s,shift] = tilted(0).exchange.divider;
  close(Math.abs(c), Math.SQRT1_2);
  close(Math.abs(s), Math.SQRT1_2);
  close(Math.abs(shift), 4*Math.PI);
  assert.equal(tilted(Math.PI), null);

  // After removing the carrier this traces an ellipse. It surrounds
  // the origin for a = 1.3 and passes through it for a = 1.6.
  const wave = (amplitude, k) => term('fourier-basis', { amplitude, width: 2*Math.PI/k });
  const three = a => [wave(a,1.9), wave(1,2.38), wave(.6,1.42)];
  const sum = [T, ADD, T, ADD, T];
  close(law(three(1.3),sum).linear[0],2.38);
  assert.equal(law(three(1.6),sum),null);
  const product = law([...three(1.3),wave(1,.3)], [LEFT_PAREN,...sum,RIGHT_PAREN,MULTIPLY,T]);
  assert.equal(product.wide,true);
  close(product.linear[0],2.68);
});

test('the coordinate origin and the direction of Y are independent on an even-height grid', () => {
  const grid = { rows: 4, cols: 7 };
  const line = { type: 'line', params: { width: 1 } };
  for (const zeroCentered of [true, false]) for (const yAxisMode of ['math', 'image']) {
    const options = { ...grid, zeroCentered, yAxisMode };
    const impulse = generate2D({ ...options, type: 'delta2d', params: { centerX: 2, centerY: 1 } });
    const cartesian = generate2D({ ...options, type: 'xy-separable', params: { xTerm: line, yTerm: line } });
    const polar = generate2D({ ...options, type: 'polar-separable',
      params: { rTerm: { type: 'constant' }, thetaTerm: line } });
    for (let row = 0; row < 4; row++) for (let col = 0; col < 7; col++) {
      const k = 7 * row + col;
      const x = zeroCentered ? col - 3 : col;
      const y = yAxisMode === 'math' ? (zeroCentered ? 2 : 3) - row : row - (zeroCentered ? 2 : 0);
      close(impulse.real[k], Number(x === 2 && y === 1));
      close(cartesian.real[k], x * y);
      close(polar.real[k], Math.atan2(y, x) * 180 / Math.PI);
    }
  }
});

test('an imaginary factor on each axis gives a negative real product', () => {
  const a = { type: 'constant', mode: 'imaginary', params: { amplitude: 2 } };
  const b = { type: 'constant', mode: 'imaginary', params: { amplitude: 3 } };
  for (const type of ['xy-separable', 'polar-separable']) {
    const params = type === 'xy-separable' ? { xTerm: a, yTerm: b } : { rTerm: a, thetaTerm: b };
    const result = generate2D({ type, params, rows: 5, cols: 8 });
    assert.ok(result.isRealOnly && !result.isImagOnly);
    assert.ok(result.real.every(v => v === -6) && result.imag.every(v => v === 0));
  }
  const z = generate2D({ type: 'complex-constant2d', rows: 2, cols: 3 });
  assert.ok(z.imag.every(v => v === 0) && !z.isRealOnly);
});

test('the pupil keeps partial transmission on its boundary and a phase tilt moves the point image', () => {
  const rows = 4, cols = 8;
  const rectangle = generate2D({ type: 'rect-aperture', rows, cols, params: { width: 4, height: 2 } });
  assert.deepEqual([...rectangle.real.slice(8, 16)], [0, 0, .25, .5, .5, .5, .25, 0]);
  const { real, imag } = generate2D({ type: 'fourier-basis', rows, cols, params: { width: 8 } });
  const response = pupilToPsfOtfMtf({ rows, cols, real, imag });
  assert.equal(response.peakIndex, 21);
  close(response.peak, 1);
  close(Math.atan2(response.otf.imag[21], response.otf.real[21]), -Math.PI / 4);
  assert.ok(response.mtf.every(v => Math.abs(v - 1) < 1e-12));
});

test('a tilted wave through two slits interferes destructively at the center of the image', () => {
  const grid = { rows: 4, cols: 8 };
  const slit = centerX => generate2D({ type: 'rect-aperture', ...grid, params: { centerX, width: 1, height: 3 } });
  const wave = generate2D({ type: 'fourier-basis', ...grid, params: { width: 8 } });
  const field = compose2D({ expression: [wave, '*', '(', slit(-2), '+', slit(2), ')'] });
  assert.equal(field.mode, 'complex');
  for (let i = 0; i < 32; i++) {
    const x = i % 8 - 4;
    close(field.real[i], 0);
    close(field.imag[i], i >= 8 && Math.abs(x) === 2 ? Math.sign(x) : 0);
  }
  const { psf } = pupilToPsfOtfMtf({ ...grid, real: field.real, imag: field.imag });
  // The six transmitted samples add in phase at odd columns of the central
  // row. Squaring their sum and dividing by 32 × 6 gives 3/16.
  for (let col = 0; col < 8; col++) close(psf[16 + col], col % 2 ? 3 / 16 : 0);
});

test('field arithmetic keeps the input grid and rejects samples at different locations', () => {
  const spatialGrid = { unit: 'm', dx: 1e-6, dy: 2e-6 };
  const input = { rows: 1, cols: 2, real: [2, 0], yAxisMode: 'image', spatialGrid };
  const result = compose2D({ expression: [input, '-', input, '/', input] });
  assert.equal(result.mode, 'real');
  assert.equal(result.yAxisMode, 'image');
  assert.equal(result.spatialGrid.dy, spatialGrid.dy);
  assert.deepEqual([...result.real], [1, 0]);
  result.real[0] = 8;
  assert.equal(input.real[0], 2);
  for (const overrides of [
    { rows: 2, cols: 1 }, { zeroCentered: false }, { yAxisMode: 'math' },
    { spatialGrid: { ...spatialGrid, x0: 1e-6 } }, { coordinateAxes: { x: { count: 2 }, y: { count: 1 } } },
    { real: [1, NaN] }, { isRealOnly: true, imag: [0, 1] },
  ]) assert.throws(() => compose2D({ expression: [input, '+', { ...input, ...overrides }] }));
});

test('thin lens and two coherent beams reproduce the predicted phase and fringe intensity', () => {
  const grid = { rows: 5, cols: 8 };
  const lens = generate2D({ type: 'thin-lens', ...grid,
    params: { wavelength: 5e-7, focalLength: .5, pixelPitch: 2.5e-4 } });
  const beams = generate2D({ type: 'two-beam', ...grid, params: { fringeFreqX: .25, fringeFreqY: .125 } });
  for (let row = 0; row < grid.rows; row++) for (let col = 0; col < grid.cols; col++) {
    const k = row * grid.cols + col, x = col - 4, y = 2 - row;
    const phase = -Math.PI / 4 * (x * x + y * y);
    close(lens.real[k], Math.cos(phase));
    close(lens.imag[k], Math.sin(phase));
    close(beams.real[k], 2 + 2 * Math.cos(2 * Math.PI * (x / 4 + y / 8)));
  }
});

test('changing a returned array cannot change the next realization with the same seed', () => {
  for (const type of ['poisson-noise', 'gaussian-noise', 'turbulence']) {
    const args = { type, rows: 8, cols: 16, params: { seed: 123 } };
    const first = generate2D(args);
    const saved = first.real.slice();
    first.real.fill(NaN);
    const second = generate2D({ ...args, mode: 'imaginary' });
    assert.deepEqual(second.imag, saved);
    assert.ok(second.isImagOnly && second.real.every(v => v === 0));
  }
});

test('invalid dimensions, choices and parameter names fail before sampling', () => {
  const input = { rows: 8, cols: 16, type: 'thin-lens' };
  const { choices } = describeGenerator2D({ type: 'somb' });
  assert.deepEqual(choices.convention, ['normalized', 'unnormalized']);
  for (const bad of [
    { rows: 0 }, { cols: 2.5 }, { yAxisMode: 'flipped' }, { zeroCentered: 1 }, { type: 'toString' },
    { mode: 'real' }, { params: { width: 1 } }, { params: { pixelPitch: Infinity } },
    { type: 'somb', params: { convention: 'other' } },
    { params: { focalLength: 0 } }, { type: 'turbulence', cols: 15 },
    { type: 'xy-separable', params: { yTerm: { type: 'unknown' } } },
  ]) assert.throws(() => generate2D({ ...input, ...bad }));
});

test('image fitting uses pixel centers and composites transparent pixels on white', () => {
  const pixels = Uint8ClampedArray.of(255, 0, 0, 255, 0, 0, 0, 0);
  const input = { pixels, rows: 1, cols: 2 };
  const image = prepareImage2D(input);
  assert.ok(image.meta.hasAlpha && image.meta.hasColor);
  assert.deepEqual(image.data, Float32Array.of(.2126, 1));
  const resized = prepareImage2D({ ...input, grayscaleMode: 'blue', resize: { rows: 4, cols: 4 } });
  const row = [0, .25, .75, 1], pad = [0, 0, 0, 0];
  assert.deepEqual([...resized.data], [...pad, ...row, ...row, ...pad]);
  assert.equal(resized.fit.padY, 2);
  const stretched = resizeImage2D({ data: [-2, 2], rows: 1, cols: 2,
    targetRows: 1, targetCols: 4, fitMode: 'stretch' });
  assert.deepEqual([...stretched.data], [-2, -1, 1, 2]);
  assert.throws(() => prepareImage2D({ ...input, rows: 2 }), /RGBA/);
  assert.throws(() => prepareImage2D({ ...input, resize: { rows: 1, cols: 2, fitMode: 'fill' } }), /cover/);
});

test('sampled channels preserve missing values, require a common acquisition grid and own their arrays', () => {
  const channel = values => ({ dimensionX: 2, dimensionY: 1,
    float32: Buffer.from(Float32Array.from(values).buffer).toString('base64'),
    spatialGrid: { unit: 'm', dx: 1e-5, dy: -1e-5 } });
  const real = channel([1, NaN]), imag = channel([0, 0]);
  const field = readSampledField2D({ real, imag });
  assert.ok(!field.isRealOnly && Number.isNaN(field.real[1]));
  field.real.fill(7);
  field.spatialGrid.dx = 8;
  const copy = readSampledField2D({ real });
  assert.ok(copy.isRealOnly && copy.real[0] === 1 && copy.spatialGrid.dx === 1e-5);
  assert.throws(() => readSampledField2D({ real, imag: { ...imag, dimensionY: 2 } }), /dimensions/);
  imag.spatialGrid.dx *= 2;
  assert.throws(() => readSampledField2D({ real, imag }), /coordinate grids/);
});
