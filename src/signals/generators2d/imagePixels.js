// The editor and saved-file renderer use the same pixel arithmetic, including
// when a worker prepares a large image. Browser decoding and WebGL stay with
// their existing owners.
export const IMAGE_GRAYSCALE_MODES = {
  LUMINANCE: 'luminance',
  RED: 'red',
  GREEN: 'green',
  BLUE: 'blue',
  AVERAGE: 'average',
  MAX: 'max',
};

export const IMAGE_FIT_MODES = {
  CONTAIN: 'contain',
  COVER: 'cover',
  STRETCH: 'stretch',
};

// Guard an encoded source before allocating an image plane. These limits
// match the maximum input grid accepted by the Resize operation.
export const IMAGE_DIMENSION_ERROR = 'Image dimensions must be positive with at most 16,384 pixels per side and 16,777,216 pixels total.';

export function checkImageDimensions(width, height) {
  if (!Number.isSafeInteger(width) || !Number.isSafeInteger(height) ||
      width <= 0 || height <= 0 || width > 16384 || height > 16384 || width * height > 16777216) {
    throw new RangeError(IMAGE_DIMENSION_ERROR);
  }
  return width * height;
}

// Select the conversion once per image, outside the pixel loop.
export function grayscaleConverter(mode) {
  switch (mode) {
    case IMAGE_GRAYSCALE_MODES.RED:
      return r => r;
    case IMAGE_GRAYSCALE_MODES.GREEN:
      return (r, g) => g;
    case IMAGE_GRAYSCALE_MODES.BLUE:
      return (r, g, b) => b;
    case IMAGE_GRAYSCALE_MODES.AVERAGE:
      return (r, g, b) => (r + g + b) / 3;
    case IMAGE_GRAYSCALE_MODES.MAX:
      return (r, g, b) => Math.max(r, g, b);
    case IMAGE_GRAYSCALE_MODES.LUMINANCE:
      return (r, g, b) => 0.2126 * r + 0.7152 * g + 0.0722 * b;
    default:
      throw new RangeError('Unsupported image grayscale mode');
  }
}

export function prepareImagePixels({ pixels, width, height, grayscaleMode, resize }) {
  const convert = grayscaleConverter(grayscaleMode);
  const gray = new Float32Array(width * height);
  let hasColor = false;
  let hasAlpha = false;
  for (let i = 0; i < gray.length; i++) {
    const a = pixels[i * 4 + 3] / 255;
    const rRaw = pixels[i * 4] / 255;
    const gRaw = pixels[i * 4 + 1] / 255;
    const bRaw = pixels[i * 4 + 2] / 255;

    if (!hasColor && (Math.abs(rRaw - gRaw) > 1e-6 || Math.abs(gRaw - bRaw) > 1e-6)) {
      hasColor = true;
    }
    if (!hasAlpha && a < 0.999) {
      hasAlpha = true;
    }

    // Composite to white before grayscale conversion so transparent SVG backgrounds
    // preserve expected black-on-white chart appearance.
    const r = rRaw * a + (1 - a);
    const g = gRaw * a + (1 - a);
    const b = bRaw * a + (1 - a);
    gray[i] = convert(r, g, b);
  }
  return finishImagePixels({ data: gray, width, height, grayscaleMode, hasColor, hasAlpha, resize });
}

// Decoders supply normalized channels at their source precision. Apply the
// same fitting and metadata rules in the editor and the saved-file renderer.
export function finishImagePixels({ data, width, height, grayscaleMode, hasColor = false, hasAlpha = false, resize }) {
  const result = {
    data,
    width,
    height,
    meta: {
      grayscaleMode,
      hasColor,
      hasAlpha,
      sourceKind: hasColor ? 'color' : 'grayscale',
    },
  };
  if (resize) result.resized = resizeImageData(data, width, height, resize.width, resize.height, resize);
  return result;
}

// The limiting axis supplies the source-to-target ratio on both axes when
// preserving aspect. Combine the two center offsets before dividing so exact
// texel centers and half-pixel boundaries survive non-binary scale factors.
function imageAxis(source, target, sourceSpan = source, targetSpan = target) {
  const extent = source * targetSpan / sourceSpan;
  return {
    scale: targetSpan / sourceSpan,
    extent,
    offset: (target - extent) / 2,
    at(index) {
      const fromCenter = (2 * index + 1 - target) * sourceSpan;
      return (fromCenter + (source - 1) * targetSpan) / (2 * targetSpan);
    },
  };
}

/**
 * Map a grayscale image to the selected target rectangle. Contain and cover
 * preserve aspect ratio, stretch scales both axes independently.
 * Uses bilinear interpolation with clamped edge texels inside the image's
 * half-pixel boundary, including the top and left edges. Pixels outside the
 * centered image remain zero. fitW/fitH describe the continuous extent and
 * padX/padY count the columns and rows whose centers fall outside it.
 *
 * @param {Float32Array} srcData - Source grayscale pixel data
 * @param {number} srcW - Source width
 * @param {number} srcH - Source height
 * @param {number} dstW - Target width (signal dimensionX)
 * @param {number} dstH - Target height (signal dimensionY)
 * @param {{fitMode?: string}} [options]
 */
export function resizeImageData(srcData, srcW, srcH, dstW, dstH, options = {}) {
  const fitMode = options.fitMode ?? IMAGE_FIT_MODES.CONTAIN;
  if (![srcW, srcH, dstW, dstH].every(n => Number.isSafeInteger(n) && n > 0) ||
      !Number.isSafeInteger(srcW * srcH) || !Number.isSafeInteger(dstW * dstH) ||
      srcData?.length !== srcW * srcH || !Object.values(IMAGE_FIT_MODES).includes(fitMode)) {
    throw new RangeError('Image resizing requires positive whole dimensions, matching data and a supported fit mode.');
  }
  const dst = new Float32Array(dstW * dstH);

  const stretch = fitMode === IMAGE_FIT_MODES.STRETCH;
  const matchWidth = fitMode === IMAGE_FIT_MODES.CONTAIN
    ? dstW * srcH <= dstH * srcW
    : dstW * srcH >= dstH * srcW;
  const x = stretch || matchWidth ? imageAxis(srcW, dstW) : imageAxis(srcW, dstW, srcH, dstH);
  const y = stretch || !matchWidth ? imageAxis(srcH, dstH) : imageAxis(srcH, dstH, srcW, dstW);

  // Every row samples the same pair of source columns and their fractional
  // weight. Keep the fraction in Float64 until writing the final Float32 value.
  const columns = new Uint32Array(dstW);
  const fractions = new Float64Array(dstW);
  let first = dstW, end = 0;
  for (let dx = 0; dx < dstW; dx++) {
    const sourceX = x.at(dx);
    if (sourceX < -0.5 || sourceX >= srcW - 0.5) continue;
    const sx = Math.max(0, Math.min(srcW - 1, sourceX));
    columns[dx] = Math.floor(sx);
    fractions[dx] = sx - columns[dx];
    first = Math.min(first, dx);
    end = dx + 1;
  }

  let fittedRows = 0;
  for (let dy = 0; dy < dstH; dy++) {
    const sourceY = y.at(dy);
    if (sourceY < -0.5 || sourceY >= srcH - 0.5) continue;
    fittedRows++;
    const sy = Math.max(0, Math.min(srcH - 1, sourceY));
    const y0 = Math.floor(sy);
    const y1 = Math.min(y0 + 1, srcH - 1);
    const fy = sy - y0;
    for (let dx = first; dx < end; dx++) {
      const x0 = columns[dx];
      const x1 = Math.min(x0 + 1, srcW - 1);
      const fx = fractions[dx];

      const v00 = srcData[y0 * srcW + x0];
      const v10 = srcData[y0 * srcW + x1];
      const v01 = srcData[y1 * srcW + x0];
      const v11 = srcData[y1 * srcW + x1];

      const value = v00 * (1 - fx) * (1 - fy) +
        v10 * fx * (1 - fy) +
        v01 * (1 - fx) * fy +
        v11 * fx * fy;

      dst[dy * dstW + dx] = value;
    }
  }

  return {
    data: dst,
    width: dstW,
    height: dstH,
    fitMode,
    scaleX: x.scale,
    scaleY: y.scale,
    fitW: x.extent,
    fitH: y.extent,
    offsetX: x.offset,
    offsetY: y.offset,
    padX: dstW - Math.max(0, end - first),
    padY: dstH - fittedRows,
    cropX: Math.max(0, x.extent - dstW),
    cropY: Math.max(0, y.extent - dstH),
  };
}
