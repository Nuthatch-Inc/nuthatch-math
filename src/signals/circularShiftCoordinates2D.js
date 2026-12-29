import { originReadbackRow } from './coordinateOrder2D.js';

const wrap = (value, length) => ((value % length) + length) % length;

// Track the sample initially at (0, 0). Positive shiftY moves it upward
// in either convention, even when row zero starts at the top of the image.
export function circularShiftToCanvas2D(sx, sy, w, h, size, centered, yAxisMode = 'math') {
  const longestAxis = Math.max(w, h);
  const col = wrap((centered ? Math.floor(w / 2) : 0) + sx % w, w);
  const row = h - 1 - wrap(originReadbackRow(h, centered, yAxisMode) + sy % h, h);
  return { x: (col + 0.5) * size / longestAxis, y: (row + 0.5) * size / longestAxis };
}

// The visible line wraps, but the saved amount also applies to later grid sizes.
export function draggedCircularShift(initialShift, sampleDisplacement, length) {
  const steps = Math.max(-length, Math.min(length, Math.round(sampleDisplacement)));
  return Math.max(Number.MIN_SAFE_INTEGER, Math.min(Number.MAX_SAFE_INTEGER, initialShift + steps));
}
