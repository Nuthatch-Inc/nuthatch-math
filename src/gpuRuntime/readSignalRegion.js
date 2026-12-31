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

export function readAccumulatorPixelGpu(acc, x, y) {
  if (!acc?.gl || acc.contextLost || !acc.fbo) return null;

  const gl = acc.gl;
  const dimX = acc.dimX || acc.width;
  const dimY = acc.dimY || acc.height;
  const px = Math.max(0, Math.min(dimX - 1, Math.round(x)));
  const displayRow = Math.max(0, Math.min(dimY - 1, Math.round(y)));
  const coordinateMode = acc._op2dSliceCoordinateMode || 'display';
  const py = coordinateMode === 'readback' ? displayRow : dimY - 1 - displayRow;
  gl.bindFramebuffer(gl.FRAMEBUFFER, acc.fbo);
  if (!readAccumulatorPixelGpu._pixel) {
    readAccumulatorPixelGpu._pixel = new Float32Array(4);
  }
  const region = getSignalTextureRegion(acc);
  gl.readPixels(region.x + px, region.y + py, 1, 1, gl.RGBA, gl.FLOAT, readAccumulatorPixelGpu._pixel);
  const r = readAccumulatorPixelGpu._pixel[0];
  const g = readAccumulatorPixelGpu._pixel[1];
  if (!Number.isFinite(r) || !Number.isFinite(g)) return null;
  return { real: r, imag: g };
}

// A render and the imperative redraw can request the same slice. Keep just
// the last GPU region per accumulator, in framebuffer order. Plots receive
// independent channels, so rescaling a curve cannot change the next read.
const lastCrossSection = new WeakMap();

export function readAccumulatorCrossSectionGpu(acc, slicePos, orientation = 'horizontal', coordinateMode = acc?._op2dSliceCoordinateMode || 'display') {
  if (!acc?.gl || !acc.fbo || acc.contextLost || acc.gl.isContextLost?.() ||
      acc.isSupported === false || acc.dataVersion === 0) {
    lastCrossSection.delete(acc);
    return null;
  }

  const { gl, fbo, accumTexture: texture, dataVersion: version, _contextGeneration: generation } = acc;
  const dimX = acc.dimX || acc.width;
  const dimY = acc.dimY || acc.height;
  if (!Number.isInteger(dimX) || !Number.isInteger(dimY) || dimX <= 0 || dimY <= 0 || !Number.isFinite(slicePos)) return null;

  const horizontal = orientation === 'horizontal';
  const display = coordinateMode !== 'readback';
  const position = Math.max(0, Math.min((horizontal ? dimY : dimX) - 1, Math.round(slicePos)));
  const row = display ? dimY - 1 - position : position;
  const width = horizontal ? dimX : 1;
  const height = horizontal ? 1 : dimY;
  const x = (acc.zeroCentered ? Math.floor((acc.width - dimX) / 2) : 0) + (horizontal ? 0 : position);
  const y = (acc.zeroCentered ? Math.floor((acc.height - dimY) / 2) : 0) + (horizontal ? row : 0);

  const last = lastCrossSection.get(acc);
  let data = last?.data;
  if (!last || last.version !== version || last.texture !== texture || last.fbo !== fbo ||
      last.gl !== gl || last.generation !== generation ||
      last.x !== x || last.y !== y || last.width !== width || last.height !== height) {
    lastCrossSection.delete(acc);
    // The accumulator checks WebGL errors and restores the read framebuffer.
    // Only reuse these private buffers, never a previous plot's channels.
    const scratch = data?.real.length === width * height ? data : null;
    data = acc.readback('all', { x, y, width, height }, scratch);
    if (!data) return null;
    if (texture && Number.isSafeInteger(version) && version > 0) {
      lastCrossSection.set(acc, { gl, fbo, texture, version, generation, x, y, width, height, data });
    }
  }

  const real = data.real.slice();
  const imag = data.imag.slice();
  if (!horizontal && display) {
    real.reverse();
    imag.reverse();
  }
  return { real, imag };
}
