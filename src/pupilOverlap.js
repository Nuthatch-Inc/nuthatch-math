import { binary64Units, binary64UnitDivider } from './precision.js';

// A pupil scaled to components in {−1, 0, 1} has integer correlation
// sums, even when thousands of open pixels break it into short runs.
// Test the stored amplitudes exactly. A single different level rules out
// rounding, including on an otherwise binary mask with one faint point.
export function unitPupilEnergy(planes, peak) {
  let count = 0;
  for (const plane of planes) {
    for (let i = 0; i < plane.length; i++) {
      if (plane[i] === 0) continue;
      if (Math.abs(plane[i]) !== peak) return 0;
      count++;
    }
  }
  return count;
}

// Count horizontal runs first. A vertical grating can have too many
// horizontal runs but only one or two runs per occupied column.
function scanRuns(planes, rows, cols, vertical) {
  const width = vertical ? rows : cols, height = vertical ? cols : rows;
  const stride = vertical ? cols : 1;
  const runs = [];
  const maxRuns = Math.max(64, Math.floor(Math.sqrt(2 * rows * cols)));
  let allDense = true, samples = 0;
  for (let part = 0; part < planes.length; part++) {
    const plane = planes[part];
    let occupied = 0;
    for (let y = 0; y < height; y++) {
      const base = vertical ? y : y * cols;
      for (let x = 0; x < width; x++) {
        if (plane[base + x * stride] === 0) continue;
        const first = x;
        while (x + 1 < width && plane[base + (x + 1) * stride] !== 0) x++;
        occupied += x - first + 1;
        runs.push({ part, y, first, last: x });
        if (runs.length > maxRuns) return null;
      }
    }
    samples += occupied;
    if (2 * occupied <= plane.length) allDense = false;
  }
  return { width, height, runs, samples, allDense, vertical };
}

// OTF[k] sums P[n] conj(P[n+k]). With P = a + ib, only like parts
// (aa, bb) contribute to the real channel and unlike parts (ba, ab)
// to the imaginary one. Where no pair overlaps the answer is exactly
// zero. A magnitude cutoff would also erase genuine faint baselines.
export function pupilOverlap(planes, rows, cols) {
  // A bounded run count keeps the pair work linear on larger images.
  const layout = scanRuns(planes, rows, cols, false) ?? scanRuns(planes, rows, cols, true);
  if (!layout) return null;
  const { width, height, runs, samples, allDense, vertical } = layout;
  // Any two sets covering more than half the grid intersect at every shift.
  if (allDense && samples > 64) return null;

  // Intervals [a,b] and [c,d] give all lags in [c-b,d-a]. Split wraps
  // at the edge, then sum the endpoints along each occupied line.
  const real = new Array(height), imag = new Array(height);
  for (const a of runs) for (const b of runs) {
    const support = a.part === b.part ? real : imag;
    const y = (b.y - a.y + height) % height;
    const line = (support[y] ??= new Int32Array(width));
    const start = (b.first - a.last + width) % width;
    const end = start + Math.min(width, a.last - a.first + b.last - b.first + 1);
    line[start]++;
    if (end < width) line[end]--;
    if (end > width) {
      line[0]++;
      line[end - width]--;
    }
  }

  const columns = new Uint8Array(cols);
  function collect(lines) {
    const result = vertical ? new Array(rows) : lines;
    for (let y = 0; y < height; y++) {
      const line = lines[y];
      if (!line) continue;
      let count = 0;
      for (let x = 0; x < width; x++) {
        count += line[x];
        if (!vertical) line[x] = count;
        if (!count) continue;
        if (vertical) (result[x] ??= new Uint8Array(cols))[y] = 1;
        columns[vertical ? y : x] = 1;
      }
    }
    return result;
  }

  // At most 64 samples and 4,096 possible pair products. Such a pupil
  // always fits the first scan, so its runs use the original coordinates.
  const refine = samples && samples <= 64 ? refineFaintLags(planes, runs, rows, cols) : null;
  return { real: collect(real), imag: collect(imag), columns, refine };
}

// A surviving lag can still be tiny or cancel exactly. Use the original
// samples at that lag to settle its sign and magnitude. Products and pupil
// energy share the same 2^-2148 unit, which cancels before rounding once.
function refineFaintLags(planes, runs, rows, cols) {
  let points, divide;
  return (dx, dy, imaginary) => {
    if (!points) {
      points = [];
      let energy = 0n;
      for (const { part, y, first, last } of runs) {
        for (let x = first; x <= last; x++) {
          const value = binary64Units(planes[part][y * cols + x]);
          energy += value * value;
          points.push({ x, y, part, value });
        }
      }
      divide = binary64UnitDivider(energy);
    }

    let sum = 0n;
    for (const { x, y, part, value } of points) {
      const other = planes[imaginary ? 1 - part : part];
      const sample = other[(y + dy) % rows * cols + (x + dx) % cols];
      if (sample !== 0) {
        const product = value * binary64Units(sample);
        // Im(P[n] conj(P[n+k])) = b[n]a[n+k] − a[n]b[n+k].
        sum += imaginary && part === 0 ? -product : product;
      }
    }
    return divide(sum << 1074n);
  };
}
