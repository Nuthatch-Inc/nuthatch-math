import assert from 'node:assert/strict'
import { diagonalize } from './tridiagonal.mjs'

function check(label, d, e) {
  const n = d.length
  const before = [d.slice(), e.slice()]
  const start = performance.now()
  const { values, vectors } = diagonalize(d, e)
  const ms = performance.now() - start
  assert.deepEqual([d, e], before)
  assert.ok(values instanceof Float64Array && values.length === n)
  assert.ok(vectors instanceof Float64Array && vectors.length === n * n)

  // Normalize before squaring to accommodate very large and very small inputs.
  const scale = Math.max(...d.map(Math.abs), ...e.map(Math.abs), 0) || 1
  let residual = 0
  let orthogonality = 0
  for (let j = 0; j < n; j++) {
    const column = vectors.subarray(j * n, (j + 1) * n)
    let sum = 0
    for (let i = 0; i < n; i++) {
      let error = (d[i] / scale - values[j] / scale) * column[i]
      if (i > 0) error += e[i - 1] / scale * column[i - 1]
      if (i + 1 < n) error += e[i] / scale * column[i + 1]
      sum += error * error
    }
    residual = Math.max(residual, Math.sqrt(sum))
    for (let k = 0; k <= j; k++) {
      let dot = 0
      for (let i = 0; i < n; i++) dot += column[i] * vectors[k * n + i]
      orthogonality = Math.max(orthogonality, Math.abs(dot - Number(j === k)))
    }
  }
  const tolerance = 16 * n * Number.EPSILON
  assert.ok(residual <= tolerance, `${label} residual ${residual}`)
  assert.ok(orthogonality <= tolerance, `${label} orthogonality ${orthogonality}`)
  console.log(label, n, ms.toFixed(2), residual.toExponential(3), orthogonality.toExponential(3))
  return { values, vectors }
}

function harper(period, odd) {
  const first = odd ? 1 : 0
  const n = odd ? Math.floor((period - 1) / 2) : Math.floor(period / 2) + 1
  const d = Float64Array.from({ length: n }, (_, i) => 2 * Math.cos(2 * Math.PI * (i + first) / period))
  const e = new Float64Array(n - 1).fill(1)
  if (!odd) e[0] = Math.SQRT2
  if (period % 2) d[n - 1] += odd ? -1 : 1
  else if (!odd) e[n - 2] = Math.SQRT2
  check(`Harper-${period}-${odd ? 'odd' : 'even'}`, d, e)
}

console.log('Case  Size  Solve_ms  Residual  Orthogonality')
assert.throws(() => diagonalize([1, 2], []), RangeError)
assert.throws(() => diagonalize([1, NaN], [2]), TypeError)
assert.throws(() => diagonalize([1, 2], [Infinity]), TypeError)
assert.throws(() => diagonalize([Number.MAX_VALUE, Number.MAX_VALUE], [Number.MAX_VALUE]), RangeError)
check('empty', [], [])
check('scalar', [-7], [])
check('zeros', [0, 0, 0], [0, 0])
check('repeated', [2, 2, 2, 2], [-1, 0, 1])
check('clustered', Array.from({ length: 33 }, (_, i) => Math.abs(i - 16)), Array(32).fill(1))
check('signed', [4, 1, -3, -2, 3, 0, -5], [1, -3, -2, 5, -4, 1])
const split = check('mixed-scales', [0, 0, 0, 0], [2 ** -900, 0, 2 ** 900]).values.sort()
for (const [i, target] of [-(2 ** 900), -(2 ** -900), 2 ** -900, 2 ** 900].entries()) {
  assert.ok(Math.abs(split[i] / target - 1) < 8 * Number.EPSILON)
}

// For constant bands, the sine addition law gives both eigenvalues and vectors.
const n = 31
const { values, vectors } = check('sines', Array(n).fill(2), Array(n - 1).fill(-1))
const order = Array.from(values.keys()).sort((a, b) => values[a] - values[b])
for (const [mode, j] of order.entries()) {
  const angle = (mode + 1) * Math.PI / (n + 1)
  assert.ok(Math.abs(values[j] - (2 - 2 * Math.cos(angle))) <= 16 * n * Number.EPSILON)
  const amplitude = Math.sign(vectors[j * n]) * Math.sqrt(2 / (n + 1))
  for (let i = 0; i < n; i++) {
    const expected = amplitude * Math.sin(angle * (i + 1))
    assert.ok(Math.abs(vectors[j * n + i] - expected) <= n * n * Number.EPSILON)
  }
}

for (const period of [255, 2048]) {
  harper(period, true)
  harper(period, false)
}
