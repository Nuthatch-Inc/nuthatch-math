/** Circularly translate one real-valued plane by whole pixels along each
 * axis. An optional destination must be private and disjoint from the input.
 * Array chains and the optics FFT helpers both use this mapping. */
export function circularShiftPlane2D(arr, rows, cols, x, y, out = new Float64Array(rows * cols)) {
  if (!rows || !cols) return out;
  const sr = (y % rows + rows) % rows;
  const sc = (x % cols + cols) % cols;
  const split = cols - sc;
  const bulk = arr.subarray && cols >= 192;
  for (let r = 0, dest = sr * cols; r < rows; r++, dest += cols) {
    if (dest === out.length) dest = 0;
    const start = r * cols;
    // A circular shift divides each row into two contiguous spans.
    if (bulk) {
      out.set(arr.subarray(start, start + split), dest + sc);
      if (sc) out.set(arr.subarray(start + split, start + cols), dest);
    } else {
      let col = sc;
      for (let c = 0; c < cols; c++) {
        out[dest + col] = arr[start + c];
        if (++col === cols) col = 0;
      }
    }
  }
  return out;
}
