// Read logical samples, excluding presentation padding in square storage.
// Default readback preserves framebuffer row order and returns independent arrays.
export function getSignalTextureRegion(accumulator) {
  const { dimX, dimY, width, height, zeroCentered } = accumulator;
  return {
    x: zeroCentered ? Math.floor((width - dimX) / 2) : 0,
    y: zeroCentered ? Math.floor((height - dimY) / 2) : 0,
    width: dimX,
    height: dimY,
  };
}

export function readSignalRegion(accumulator) {
  return accumulator.readback('all', getSignalTextureRegion(accumulator));
}

// The staged framebuffer already stores Float32. Matrix and worker inputs
// can keep that precision until they actually need double-precision arithmetic.
export function readRealInput(acc, ChannelArray = Float32Array) {
  if (!acc?.gl || acc.contextLost || acc.isSupported === false || acc.gl.isContextLost?.()) return null;
  const real = acc.readback('real', getSignalTextureRegion(acc), null, ChannelArray);
  return real && { real };
}

export function readComplexInput(acc, destination = null) {
  if (!acc?.gl || acc.contextLost || acc.isSupported === false || acc.gl.isContextLost?.()) return null;
  return acc.readback('all', getSignalTextureRegion(acc), destination, Float32Array);
}

// Default readback transfers ownership of both channels. Reorder those arrays
// before publishing them to screen-row consumers, preserving a held snapshot.
export function readScreenSignalRegion(accumulator) {
  const data = readSignalRegion(accumulator);
  if (!data) return null;
  const { dimX, dimY } = accumulator;
  for (let y = 0; y < Math.floor(dimY / 2); y++) {
    const top = y * dimX, bottom = (dimY - 1 - y) * dimX;
    for (let x = 0; x < dimX; x++) {
      const a = top + x, b = bottom + x;
      const re = data.real[a], im = data.imag[a];
      data.real[a] = data.real[b]; data.imag[a] = data.imag[b];
      data.real[b] = re; data.imag[b] = im;
    }
  }
  return data;
}

// Caller owns these buffers; consume/upload synchronously before reusing them.
export function readSignalRegionInto(accumulator, destination) {
  return accumulator.readback('all', getSignalTextureRegion(accumulator), destination);
}
