import { FunctionTerm2D } from './base.js';
import { matchingSampleSites2D, readSpatialGrid2D } from '../spatialGrid2D.js';
import { matchingCoordinateAxes2D } from '../coordinateAxes2D.js';
import { finitePlotRange } from '../complexPlotRanges.js';

// Imported fields are immutable authored assets, not a second signal evaluator.
// Weak ownership releases decoded samples when their document/term is discarded.
const decoded = new WeakMap();

function channelByteLength(dimensionX, dimensionY) {
  const length = dimensionX * dimensionY;
  if (![dimensionX, dimensionY, length].every(n => Number.isSafeInteger(n) && n > 0)) {
    throw new Error('Invalid sampled 2D dimensions or channel length.');
  }
  return length * Float32Array.BYTES_PER_ELEMENT;
}

function encodeBytes(bytes) {
  if (typeof bytes.toBase64 === 'function') return bytes.toBase64();
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) {
    binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  }
  return btoa(binary);
}

function decodeBytes(encoded, byteLength) {
  if (typeof Uint8Array.fromBase64 === 'function') {
    let bytes;
    try {
      bytes = Uint8Array.fromBase64(encoded);
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      // Keep the same error category as atob on older hosts.
      throw new DOMException('Invalid base64 in sampled 2D data.', 'InvalidCharacterError');
    }
    if (bytes.length === byteLength) return bytes;
  } else {
    const binary = atob(encoded);
    if (binary.length === byteLength) {
      const bytes = new Uint8Array(byteLength);
      for (let i = 0; i < byteLength; i++) bytes[i] = binary.charCodeAt(i);
      return bytes;
    }
  }
  throw new Error('Invalid sampled 2D channel length.');
}

function cacheChannel(asset, values) {
  // A missing reading leaves a gap without changing the scale of its neighbors.
  const { min, max, support } = finitePlotRange(values, { includeSupport: true }) ?? { min: Infinity, max: -Infinity };
  const result = { values, range: { min, max }, support, spatialGrid: readSpatialGrid2D(asset.spatialGrid),
    coordinateAxes: asset.coordinateAxes };
  decoded.set(asset, result);
  return result;
}

// Drawing a preview must never trigger decoding or a second scan.
export function cachedSampleSupport2D(asset) {
  return decoded.get(asset)?.support;
}

export function encodeSampledChannel2D(values, dimensionX, dimensionY, metadata = {}, { takeOwnership = false } = {}) {
  if (values.byteLength !== channelByteLength(dimensionX, dimensionY)) {
    throw new Error('Invalid sampled 2D channel length.');
  }
  // Imported tables retain their arrays. Only a private, whole channel can
  // become the live snapshot without a second copy or retaining nearby data.
  const view = new Uint8Array(values.buffer, values.byteOffset, values.byteLength);
  const bytes = takeOwnership && view.buffer instanceof ArrayBuffer && view.byteLength === view.buffer.byteLength
    ? view : view.slice();
  const asset = { dimensionX, dimensionY, float32: encodeBytes(bytes),
    spatialGrid: readSpatialGrid2D(metadata.spatialGrid),
    coordinateAxes: metadata.coordinateAxes == null ? undefined : structuredClone(metadata.coordinateAxes) };
  cacheChannel(asset, new Float32Array(bytes.buffer));
  return asset;
}

export function readSampledChannel2D(asset) {
  if (!asset || typeof asset !== 'object') throw new Error('Missing sampled 2D data.');
  const cached = decoded.get(asset);
  if (cached) return cached;
  const byteLength = channelByteLength(asset.dimensionX, asset.dimensionY);
  if (typeof asset.float32 !== 'string' || asset.float32.length !== 4 * Math.ceil(byteLength / 3)) {
    throw new Error('Invalid sampled 2D dimensions or channel length.');
  }
  const bytes = decodeBytes(asset.float32, byteLength);
  return cacheChannel(asset, new Float32Array(bytes.buffer));
}

export class SampledData2D extends FunctionTerm2D {
  static displayName = 'Sampled Data';
  static docKey = 'sampled-field-2d';
  constructor(params) {
    super('sampled-field-2d', params);
    readSampledChannel2D(params?.sampleData);
  }
  static isBipolar() { return true; }
  // Imported samples have a fixed acquisition grid, not editable analytic shape parameters.
  static getHandleMetadata() { return {}; }
  getDisplayName() { return 'Sampled Data'; }
  getEquation() { return 'Sampled data'; }
  getRange() { return readSampledChannel2D(this.params.sampleData).range; }
}

export function sampledTerms2D(definition) {
  return [definition.partA, definition.partB, definition.complexExpression]
    .flatMap(part => part?.terms || []).filter(term => term.functionType === 'sampled-field-2d');
}

export function activeSampledAssets2D(definition) {
  const terms = (definition.representation ?? definition.parameters?.representation) === 'complex'
    ? definition.complexExpression?.terms || []
    : [...definition.partA?.terms || [], ...definition.partB?.terms || []];
  return terms.filter(term => term?.functionType === 'sampled-field-2d').map(term => term.params?.sampleData);
}

// A sampled field retains its acquisition grid. Resampling is an operation,
// never an implicit consequence of opening a file or editing its dimension.
export function sampledGrid2D(definition, dimensionX, dimensionY, readAsset = readSampledChannel2D) {
  // Dormant representations also remain in saved documents and can be selected
  // later. Apply the same fixed-grid contract as the dimension controls.
  for (const term of sampledTerms2D(definition)) {
    const asset = term.params.sampleData;
    if (asset.dimensionX !== dimensionX || asset.dimensionY !== dimensionY) {
      throw new Error('Sampled 2D data must keep its original dimensions. To crop or pad, set the X and Y dimensions in Operator 2D.');
    }
  }
  return matchingSampledGrid2D(activeSampledAssets2D(definition), dimensionX, dimensionY, readAsset);
}

// The caller checks the dimensions of each channel first. Equal array sizes
// alone do not mean the samples occupy the same physical sites.
export function matchingSampledGrid2D(assets, dimensionX, dimensionY, readAsset = readSampledChannel2D) {
  if (!assets.length) return {};
  const first = readAsset(assets[0]);
  if (assets.some(asset => !matchingSampleSites2D(first.spatialGrid, readAsset(asset).spatialGrid, dimensionX, dimensionY)
      || !matchingCoordinateAxes2D(asset.coordinateAxes, first.coordinateAxes))) {
    throw new Error('Sampled 2D channels have different coordinate grids.');
  }
  return { spatialGrid: first.spatialGrid, coordinateAxes: first.coordinateAxes };
}
