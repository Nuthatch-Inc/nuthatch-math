// Accumulate display extrema without copying samples or spreading arguments.
export function includeFiniteRange(range, data) {
  if (!data) return;
  for (let i = 0; i < data.length; i++) {
    const value = data[i];
    if (!Number.isFinite(value)) continue;
    if (value < range.min) range.min = value;
    if (value > range.max) range.max = value;
  }
}
