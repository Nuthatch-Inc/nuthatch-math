import { getSignalTextureRegion } from '../../gpuRuntime/readSignalRegion.js';
import { coherenceInputError } from '../../signals/phaseUnwrapMethod.js';
import { matchingSampleSites2D } from '../../signals/spatialGrid2D.js';
import { matchingCoordinateAxes2D } from '../../signals/coordinateAxes2D.js';
import { OperationInputError } from '../OperationInputError.js';
import { Phase2DOp } from '../unary/Phase2DOp.js';

// A coherence image is a measurement, not a field to pad, stretch or
// normalize. Preserve logical extent and the same row order as the phase.
export function readCoherencePlane(acc) {
  if (acc.isRealOnly !== true) throw new OperationInputError('Choose a real coherence image on the right.');
  const data = acc.readback('real', getSignalTextureRegion(acc), null, Float32Array);
  if (!data) throw new Error('Could not read the coherence image.');
  const error = coherenceInputError(data, acc.dimY, acc.dimX);
  if (error) throw new OperationInputError(error);
  return data;
}

export class UnwrapCoherence2DOp {
  constructor(params = {}) {
    this.phase = new Phase2DOp({ ...params, unwrap: true });
  }
  getParams() {
    const { unwrapMethod, unwrapCost } = this.phase.getParams();
    return { unwrapMethod, unwrapCost };
  }
  setParams(update) { this.phase.setParams({ ...update, unwrap: true }); }
  getUnwrapOptions() { return this.phase.getUnwrapOptions(); }

  static getDomain() { return 'gpu'; }
  static getOutputIsRealOnly() { return true; }
  static getOutputDimensions(_params, a, b) {
    const dimensionX = a.dimensionX ?? a.dimX;
    const dimensionY = a.dimensionY ?? a.dimY;
    if (!Number.isInteger(dimensionX) || !Number.isInteger(dimensionY) || dimensionX < 2 || dimensionY < 2) {
      throw new OperationInputError('Coherence needs at least 2 rows and 2 columns.');
    }
    if (!b || (b.dimensionX ?? b.dimX) !== dimensionX || (b.dimensionY ?? b.dimY) !== dimensionY) {
      throw new OperationInputError('Choose a coherence image with the same width and height as the field.');
    }
    return { dimensionX, dimensionY };
  }

  static validateInputs(a, b) {
    const { dimensionX, dimensionY } = this.getOutputDimensions(null, a, b);
    if (b.isRealOnly !== true) throw new OperationInputError('Choose a real coherence image on the right.');
    if (!b.partAAccumulator && b.real && !(b.real instanceof Float32Array)) {
      const error = coherenceInputError(b.real, dimensionY, dimensionX);
      if (error) throw new OperationInputError(error);
    }
    if ((a.zeroCentered ?? true) !== (b.zeroCentered ?? true) ||
        a.spatialGrid?.unavailable || b.spatialGrid?.unavailable ||
        !matchingSampleSites2D(a.spatialGrid, b.spatialGrid, dimensionX, dimensionY) ||
        !matchingCoordinateAxes2D(a.coordinateAxes, b.coordinateAxes)) {
      throw new OperationInputError('Use the same sample grid for the field and its coherence image.');
    }
  }

  execute(a, b, output) {
    return this.phase.executePhase(a, output, true, readCoherencePlane(b));
  }

  static getMetadata() {
    return {
      id: 'unwrap-coherence', name: 'Unwrap with Coherence',
      symbol: '\\mathrm{UW}', category: 'Complex',
      description: 'Unwrap the phase of the left field using the coherence image on the right.',
      mathDefinition: '\\phi=\\operatorname{UW}(\\arg f,g)',
      complexNote: 'Use the field on the left and real coherence from 0 to 1 on the right.',
      parameters: Phase2DOp.getMetadata().parameters
        .filter(p => p.name !== 'unwrap')
        .map(({ visibleWhen, ...parameter }) => parameter),
    };
  }
}
