// Keep the two-channel interface for callers that request it. A real analysis
// can be displayed and saved without ever allocating its all-zero plane.
export function realStackField(field) {
  const length = field.real.length;
  let zeros;
  return {
    ...field,
    isRealOnly: true,
    get imag() { return zeros ??= new Float64Array(length); },
  };
}
