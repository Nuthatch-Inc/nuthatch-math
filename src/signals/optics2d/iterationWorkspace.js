// A warm worker keeps at most one iteration checkpoint. On larger grids
// the editor retires that worker as soon as the result is delivered.
export const MAX_REUSABLE_OPTICS_PIXELS = 512 ** 2;

// A fresh message has fresh buffers. Compare actual operands, including
// signed zeros, before continuing from a previous estimate.
export function sameSamples(a, b) {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (!Object.is(a[i], b[i])) return false;
  return true;
}
