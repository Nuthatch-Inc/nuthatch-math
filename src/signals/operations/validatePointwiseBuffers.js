function overlaps(a, b) {
  if (a === b) return a.length > 0;
  return ArrayBuffer.isView(a) && ArrayBuffer.isView(b)
    && a.buffer === b.buffer
    && a.byteLength > 0 && b.byteLength > 0
    && a.byteOffset < b.byteOffset + b.byteLength
    && b.byteOffset < a.byteOffset + a.byteLength;
}

// Check storage ownership and shape before writes; do not inspect sample values.
export function validatePointwiseBuffers(input, output, other) {
  const dimension = input.real?.length;
  if (!Number.isInteger(dimension) || input.imag?.length !== dimension
    || output.real?.length !== dimension || output.imag?.length !== dimension
    || (other && (other.real?.length !== dimension || other.imag?.length !== dimension))) {
    throw new Error('Pointwise operation channels and output must have the same dimension.');
  }
  if (overlaps(output.real, output.imag)
    || overlaps(output.real, input.real) || overlaps(output.real, input.imag)
    || overlaps(output.imag, input.real) || overlaps(output.imag, input.imag)
    || (other && (overlaps(output.real, other.real) || overlaps(output.real, other.imag)
      || overlaps(output.imag, other.real) || overlaps(output.imag, other.imag)))) {
    throw new Error('Operation destination must not overlap input storage or its other channel.');
  }
}
