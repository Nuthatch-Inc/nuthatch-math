// A real gain preserves a known real field. Zero gain can only guarantee an
// empty imaginary channel if multiplying its samples by zero stays defined.
export function isRealOnlyAfterGain(input, gain) {
  if (input?.isRealOnly === true) return true;
  if (gain !== 0 || !input?.imag?.length) return false;
  // These sources can supersede a CPU backing plane, even one of the right size.
  if (input.frame || input.partAAccumulator || input.partBAccumulator ||
      input.deferredReadback || input.gpuSourceRepresentation === 'magPhase') return false;
  if (input.imag.length !== input.real?.length) return false;
  if ((input.dimensionX != null || input.dimensionY != null) &&
      input.imag.length !== input.dimensionX * input.dimensionY) return false;
  // A finite CPU sample may overflow when staged in a Float32 texture.
  for (const value of input.imag) {
    if (!Number.isFinite(Math.fround(value))) return false;
  }
  return true;
}

// Channel guarantees can depend on matrix order. Array-only callers
// pass the dimensions separately, while live sources usually include them.
export function channelInput2D(input, dimX, dimY) {
  return input.dimensionX === dimX && input.dimensionY === dimY
    ? input : { ...input, dimensionX: dimX, dimensionY: dimY };
}

export function getUnaryOutputIsRealOnly(Operation, input, params = {}) {
  const value = Operation.getOutputIsRealOnly(input, params);
  if (typeof value !== 'boolean') {
    throw new Error(`${Operation.name} must declare its output signal type.`);
  }
  return value;
}

// An undeclared guarantee is unknown, never inherited from recycled storage.
export function getUnaryOutputIsImagOnly(Operation, input, params = {}) {
  if (!Operation.getOutputIsImagOnly) return false;
  const value = Operation.getOutputIsImagOnly(input, params);
  if (typeof value !== 'boolean') {
    throw new Error(`${Operation.name} must declare a boolean imaginary-only guarantee.`);
  }
  return value;
}

export function getBinaryOutputIsImagOnly(Operation, inputA, inputB, params = {}) {
  if (!Operation.getOutputIsImagOnly) return false;
  const value = Operation.getOutputIsImagOnly(inputA, inputB, params);
  if (typeof value !== 'boolean') {
    throw new Error(`${Operation.name} must declare a boolean imaginary-only guarantee.`);
  }
  return value;
}
