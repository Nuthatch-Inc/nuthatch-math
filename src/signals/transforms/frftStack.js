// Describe a fractional Fourier image and convert its samples for export.
// Readers of a published image do not need the graphics implementation.
import { copyReadbackToScreenRegion } from '../coordinateOrder2D.js';
import { binary64Units, binary64UnitDivider } from '../../math/binaryParts.js';

export const FRFT_RESULT_KIND = 'stack2d';
export const FRFT_OPERATION_ID = 'frft';
export const FRFT_MAX_SIGNAL_LENGTH = 2048;
export const FRFT_MAX_DIRECT_ACCUMULATIONS = 200_000_000;

export function normalizeFrFTParams(params = {}) {
  const { angleCount = 41, alphaMin = 0, alphaMax = Math.PI } = params;
  if (!Number.isInteger(angleCount) || angleCount < 2 || angleCount > 361) {
    throw new Error('Fractional Fourier Transform requires 2–361 integer angle samples.');
  }
  if (!Number.isFinite(alphaMin) || !Number.isFinite(alphaMax)) {
    throw new Error('Fractional Fourier Transform requires finite angles in radians.');
  }
  return { angleCount, alphaMin, alphaMax };
}

export function validateFrFTWorkload(signalLength, angleCount) {
  if (!Number.isInteger(signalLength) || signalLength < 1) {
    throw new Error('Fractional Fourier Transform requires a positive integer input length.');
  }
  if (signalLength > FRFT_MAX_SIGNAL_LENGTH) {
    throw new Error(`Fractional Fourier Transform supports input lengths up to ${FRFT_MAX_SIGNAL_LENGTH}.`);
  }
  normalizeFrFTParams({ angleCount });
  const accumulations = signalLength * signalLength * angleCount;
  if (accumulations > FRFT_MAX_DIRECT_ACCUMULATIONS) {
    const maximumAngles = Math.max(2, Math.floor(FRFT_MAX_DIRECT_ACCUMULATIONS / (signalLength * signalLength)));
    throw new Error(
      `Fractional Fourier Transform supports at most ${maximumAngles} angles for input length ${signalLength}.`,
    );
  }
  return accumulations;
}

export function createFrFTAlphaCoordinates(params = {}) {
  const { angleCount, alphaMin, alphaMax } = normalizeFrFTParams(params);
  const alphas = new Float64Array(angleCount);
  if (alphaMin === alphaMax) return alphas.fill(alphaMin);
  // Round each inclusive angle once. A one-ulp change at a large angle
  // can change the entire row. The exact integer step is also safe when
  // subtracting opposite-sign finite endpoints would overflow a double.
  const intervals = angleCount - 1;
  const first = binary64Units(alphaMin);
  const step = binary64Units(alphaMax) - first;
  const divide = binary64UnitDivider(intervals);
  let sum = first * BigInt(intervals);
  alphas[0] = alphaMin;
  for (let row = 1; row < intervals; row++) {
    sum += step;
    alphas[row] = divide(sum);
  }
  alphas[intervals] = alphaMax;
  return alphas;
}

export function createFrFTCoordinateAxes(result) {
  return {
    x: {
      id: 'position',
      label: 'Sample coordinate',
      zeroCentered: true,
      count: result.dimX,
    },
    y: {
      id: 'alpha',
      label: 'Fractional angle',
      zeroCentered: false,
      count: result.dimY,
      min: result.alphaMin,
      max: result.alphaMax,
      units: 'radians',
    },
  };
}

export function createFrFTSignal2DPublication(result, symbolFormula) {
  if (!isFrFTStackResult(result) || !result.accumulator) {
    throw new Error('A canonical GPU FrFT result is required for live 2D publication.');
  }
  return {
    accumulator: result.accumulator,
    dataVersion: result.dataVersion,
    dimensionX: result.dimX,
    dimensionY: result.dimY,
    zeroCentered: result.zeroCentered,
    representation: 'complex',
    symbolFormula,
    minVal: result.range?.minVal,
    maxVal: result.range?.maxVal,
    isRealOnly: false,
    colorMode: 'complex-realImag',
    renderOptions: { presentMode: 'magnitude' },
    partAAccumulatorRef: result.accumulator,
    coordinateAxes: createFrFTCoordinateAxes(result),
    retain: result.retain,
  };
}

export function createFrFTExportSignal(result, readback, symbolFormula) {
  if (!isFrFTStackResult(result)) {
    throw new Error('A canonical GPU FrFT result is required for export.');
  }
  if (!readback?.real?.length || !readback?.imag?.length) {
    throw new Error('GPU FrFT output readback is unavailable.');
  }
  const real = copyReadbackToScreenRegion(
    readback.real,
    result.dimX,
    result.dimX,
    result.dimY,
  );
  const imag = copyReadbackToScreenRegion(
    readback.imag,
    result.dimX,
    result.dimX,
    result.dimY,
  );
  if (!real || !imag) throw new Error('GPU FrFT output row-order conversion failed.');
  return {
    real,
    imag,
    dimensionX: result.dimX,
    dimensionY: result.dimY,
    zeroCentered: result.zeroCentered,
    isRealOnly: false,
    minVal: result.range?.minVal,
    maxVal: result.range?.maxVal,
    symbolFormula,
    coordinateAxes: createFrFTCoordinateAxes(result),
  };
}

export class FrFTFramePressure extends Error {
  constructor(pool) {
    super('Fractional Fourier result is waiting for retained GPU readers.');
    this.pool = pool;
  }
}

export function isFrFTStackResult(result) {
  return result?.kind === FRFT_RESULT_KIND && result?.operationId === FRFT_OPERATION_ID;
}
