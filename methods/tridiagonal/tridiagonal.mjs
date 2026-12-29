// Shifted QR for each parity block of the discrete fractional Fourier basis. See README.md for the factorization and error checks.

function finite(value) {
  if (!Number.isFinite(value)) throw new TypeError('Expected finite real entries')
  return value
}

/** Return unsorted eigenvalues and the matching eigenvectors, one column at a time. */
export function diagonalize(diagonal, offDiagonal) {
  const n = diagonal.length
  if (offDiagonal.length !== Math.max(0, n - 1)) {
    throw new RangeError('Expected one link between each pair of adjacent rows')
  }
  const values = Float64Array.from(diagonal, finite)
  const links = Float64Array.from(offDiagonal, finite)
  const vectors = new Float64Array(n * n)
  for (let j = 0; j < n; j++) vectors[j * n + j] = 1

  // Exact zeros separate independent problems, including their numerical scales.
  for (let first = 0; first < n;) {
    let last = first
    let largest = Math.abs(values[first])
    while (last < n - 1 && links[last] !== 0) {
      largest = Math.max(largest, Math.abs(links[last]), Math.abs(values[last + 1]))
      last++
    }
    if (last > first) {
      const unit = 2 ** Math.min(1023, Math.floor(Math.log2(largest)))
      for (let i = first; i <= last; i++) values[i] /= unit
      for (let i = first; i < last; i++) links[i] /= unit
      solveBlock(values, links, vectors, first, last)
      for (let i = first; i <= last; i++) {
        values[i] *= unit
        if (!Number.isFinite(values[i])) throw new RangeError('Eigenvalue exceeds the finite range')
      }
    }
    first = last + 1
  }
  return { values, vectors }
}

function solveBlock(d, e, v, first, last) {
  const n = d.length
  let sweeps = 0
  let end = last
  while (end > first) {
    let start = end
    while (start > first) {
      const threshold = Number.EPSILON * (Math.abs(d[start - 1]) + Math.abs(d[start]))
      if (Math.abs(e[start - 1]) <= Math.max(2 ** -1022, threshold)) {
        e[start - 1] = 0
        break
      }
      start--
    }
    if (start === end) {
      end--
      continue
    }
    if (++sweeps > 64 * (last - first + 1)) throw new Error('QR failed to converge')

    // Keep the Wilkinson shift as two terms so nearly equal entries can cancel first.
    const corner = d[end]
    const halfGap = (d[end - 1] - corner) / 2
    const edge = e[end - 1]
    const offset = edge * (edge / (Math.abs(halfGap) + Math.hypot(halfGap, edge)))
    const correction = halfGap < 0 ? -offset : offset

    // Factor T - shift * I row by row. Each rotation finishes one row of R.
    let pivot = (d[start] - corner) + correction
    let prevCos = 1
    let prevSin = 0
    let transfer = 0
    for (let k = start; k < end; k++) {
      const radius = Math.hypot(pivot, e[k])
      const c = pivot / radius
      const s = e[k] / radius
      const upper = prevCos * e[k]
      const next = (d[k + 1] - corner) + correction
      const superDiagonal = c * upper + s * next
      pivot = c * next - s * upper

      // Recover the two needed bands of RQ + shift * I.
      if (k > start) e[k - 1] = prevSin * radius
      const change = s * superDiagonal
      d[k] += change - transfer
      transfer = change
      prevCos = c
      prevSin = s

      // The right factor mixes neighboring columns. Each sweep can extend the
      // row support of a column by at most one place beyond its original index.
      const stop = k * n + Math.min(last, k + sweeps)
      for (let p = k * n + first; p <= stop; p++) {
        const a = v[p]
        const b = v[p + n]
        v[p] = c * a + s * b
        v[p + n] = c * b - s * a
      }
    }
    d[end] -= transfer
    e[end - 1] = prevSin * pivot
  }
}
