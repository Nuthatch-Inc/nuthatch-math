/** Bounds of the authored unit-spaced grid, without allocating sample indices. */
export function sampleDomain1D(dimension = 256, zeroCentered = true, descending = false) {
  const min = zeroCentered ? -Math.floor(dimension/2) : 0;
  const max = min + dimension - 1;
  return zeroCentered && descending ? { min: -max, max: -min } : { min, max };
}

/** Fresh, ascending unit-spaced coordinates for 1D signals and Cartesian component plots. */
export function generateIndices(dimension, zeroCentered) {
  const start = zeroCentered ? -Math.floor(dimension / 2) : 0;
  const indices = [];
  for (let index = start; index < start + dimension; index++) indices.push(index);
  return indices;
}

/** A fresh Float64 axis for operation results and horizontal 2D coordinates. */
export function generateFloat64Indices(dimension, zeroCentered) {
  return fillSampleIndices(new Float64Array(dimension), zeroCentered);
}

/** Populate a caller-owned axis with the same integer coordinates. */
export function fillSampleIndices(indices, zeroCentered) {
  const offset = zeroCentered ? Math.floor(indices.length / 2) : 0;
  for (let i = 0; i < indices.length; i++) indices[i] = i - offset;
  return indices;
}
