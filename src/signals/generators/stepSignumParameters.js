// Step and Signum depend on the sign of width, not its magnitude. Preserve the
// established positive-direction extension at zero; reject nonnumeric inputs.
export function stepSignumParameters(params = {}, defaultWidth = 1) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? defaultWidth,
  };
  if (!Object.values(result).every(Number.isFinite)) {
    throw new RangeError('Step and Signum amplitude, center and width must be finite numbers.');
  }
  return result;
}
