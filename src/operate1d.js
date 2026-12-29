import { checkOptions, requireBoolean } from './validation.js';
import { signal1D } from './signals/input1d.js';
import { operationResultAxis } from './signals/transformAxis.js';
import { BinaryOperation } from './signals/operations/BinaryOperation.js';
import { FourierTransformOp } from './signals/operations/unary/FourierTransformOp.js';
import { InverseFFTOp } from './signals/operations/unary/InverseFFTOp.js';
import { DCTOp } from './signals/operations/unary/DCTOp.js';
import { InverseDCTOp } from './signals/operations/unary/InverseDCTOp.js';
import { WalshHadamardOp } from './signals/operations/unary/WalshHadamardOp.js';
import { HankelTransformOp } from './signals/operations/unary/HankelTransformOp.js';
import { HartleyTransformOp } from './signals/operations/unary/HartleyTransformOp.js';
import { HilbertTransformOp } from './signals/operations/unary/HilbertTransformOp.js';
import { CepstrumOp } from './signals/operations/unary/CepstrumOp.js';
import { MagnitudeOp } from './signals/operations/unary/MagnitudeOp.js';
import { PhaseOp } from './signals/operations/unary/PhaseOp.js';
import { ConjugateOp } from './signals/operations/unary/ConjugateOp.js';
import { NegateOp } from './signals/operations/unary/NegateOp.js';
import { RealPartOp } from './signals/operations/unary/RealPartOp.js';
import { ImagPartOp } from './signals/operations/unary/ImagPartOp.js';
import { NormalizeOp } from './signals/operations/unary/NormalizeOp.js';
import { AbsoluteValueOp } from './signals/operations/unary/AbsoluteValueOp.js';
import { SquaredMagnitudeOp } from './signals/operations/unary/SquaredMagnitudeOp.js';
import { SquareRootOp } from './signals/operations/unary/SquareRootOp.js';
import { ReverseOp } from './signals/operations/unary/ReverseOp.js';
import { ShiftOp } from './signals/operations/unary/ShiftOp.js';
import { DerivativeOp } from './signals/operations/unary/DerivativeOp.js';
import { DeltaOfFunctionOp } from './signals/operations/unary/DeltaOfFunctionOp.js';
import { IntegralOp } from './signals/operations/unary/IntegralOp.js';
import { ScaleOp } from './signals/operations/unary/ScaleOp.js';
import { ClipOp } from './signals/operations/unary/ClipOp.js';
import { QuantizeOp } from './signals/operations/unary/QuantizeOp.js';
import { ThresholdOp } from './signals/operations/unary/ThresholdOp.js';
import { WaveletShrinkOp } from './signals/operations/unary/WaveletShrinkOp.js';
import { SignumOp } from './signals/operations/unary/SignumOp.js';
import { LogOp } from './signals/operations/unary/LogOp.js';
import { ExpOp } from './signals/operations/unary/ExpOp.js';
import { DigammaOp } from './signals/operations/unary/DigammaOp.js';
import { GammaOp } from './signals/operations/unary/GammaOp.js';
import { PowerOp } from './signals/operations/unary/PowerOp.js';
import { DecibelsOp } from './signals/operations/unary/DecibelsOp.js';
import { LowpassFilterOp } from './signals/operations/unary/LowpassFilterOp.js';
import { HighpassFilterOp } from './signals/operations/unary/HighpassFilterOp.js';
import { BandpassFilterOp } from './signals/operations/unary/BandpassFilterOp.js';
import { ComplementFilterOp } from './signals/operations/unary/ComplementFilterOp.js';
import { WaveletBandOp } from './signals/operations/unary/WaveletBandOp.js';
import { CausalFilterOp } from './signals/operations/unary/CausalFilterOp.js';
import { PowerSpectrumOp } from './signals/operations/unary/PowerSpectrumOp.js';
import { TransformOp } from './signals/operations/unary/TransformOp.js';
import { AutoCorrelateOp } from './signals/operations/unary/AutoCorrelateOp.js';
import { InvertOp } from './signals/operations/unary/InvertOp.js';
import { SquareOp } from './signals/operations/unary/SquareOp.js';
import { OffsetOp } from './signals/operations/unary/OffsetOp.js';
import { SubtractMeanOp } from './signals/operations/unary/SubtractMeanOp.js';
import { ConvolveOp } from './signals/operations/binary/ConvolveOp.js';
import { CorrelateOp } from './signals/operations/binary/CorrelateOp.js';
import { PlusOp } from './signals/operations/binary/PlusOp.js';
import { MinusOp } from './signals/operations/binary/MinusOp.js';
import { TimesOp } from './signals/operations/binary/TimesOp.js';
import { DivideOp } from './signals/operations/binary/DivideOp.js';

export { butterworthSection } from './signals/operations/causalFilterButterworth.js';
export { notchSection } from './signals/operations/causalFilterNotch.js';
export { predictionSection } from './signals/operations/causalFilterPrediction.js';
export { causalFilterRoots } from './signals/operations/causalFilterRoots.js';
export { causalFilterResponse } from './signals/operations/causalFilterResponse.js';
export { clearHankelWorkspaces } from './signals/transforms/hankel.js';

// Keep the operator classes in this opt-in entry point. The basic FFT and
// pupil imports need neither this registry nor the operation definitions.
const operations = new Map();
for (const Type of [
  FourierTransformOp, InverseFFTOp, DCTOp, InverseDCTOp, WalshHadamardOp,
  HartleyTransformOp, HankelTransformOp, HilbertTransformOp,
  CepstrumOp, MagnitudeOp, PhaseOp, ConjugateOp, NegateOp, RealPartOp, ImagPartOp, NormalizeOp,
  AbsoluteValueOp, SquaredMagnitudeOp, SquareRootOp, ReverseOp, ShiftOp, DerivativeOp,
  DeltaOfFunctionOp, IntegralOp, ScaleOp, ClipOp, QuantizeOp, ThresholdOp, WaveletShrinkOp,
  SignumOp, LogOp, ExpOp, DigammaOp, GammaOp, PowerOp, DecibelsOp, LowpassFilterOp,
  HighpassFilterOp, BandpassFilterOp, ComplementFilterOp, WaveletBandOp, CausalFilterOp,
  PowerSpectrumOp, TransformOp, AutoCorrelateOp, InvertOp, SquareOp, OffsetOp, SubtractMeanOp,
  ConvolveOp, CorrelateOp, PlusOp, MinusOp, TimesOp, DivideOp,
]) {
  const { id, parameters } = Type.getMetadata();
  const fields = parameters.filter(field => !field.presentationOnly).map(field => ({
    name: field.name, type: field.type, nullable: field.default === null,
    choices: field.options?.map(option => option.value ?? option),
  }));
  operations.set(id, {
    Type, inputs: Type.prototype instanceof BinaryOperation ? 2 : 1,
    fields, keys: fields.map(field => field.name),
  });
}

export const operationTypes1D = Object.freeze([...operations.keys()].sort());

function configure({ operation, params = {} }) {
  const definition = operations.get(operation);
  if (!definition) throw new RangeError('Choose an operation from operationTypes1D.');
  const { Type, keys, fields, inputs } = definition;
  checkOptions(params, keys);
  // The original classes validate the mathematical constraints. Reject
  // ambiguous input types before a constructor can substitute a default.
  for (const field of fields) {
    const value = params[field.name];
    if (value === undefined || (value === null && field.nullable)) continue;
    if (field.type === 'boolean') requireBoolean(field.name, value);
    if (field.choices && !field.choices.includes(value)) {
      throw new RangeError('Unknown choice for ' + field.name + '.');
    }
    if ((field.type === 'number' || field.type === 'integer') && !Number.isFinite(value)) {
      throw new TypeError(field.name + ' must be a finite number.');
    }
  }
  const operator = new Type(params);
  const resolved = operator.getParams();
  // Only return settings that affect the samples. A display preset, for
  // example, belongs to the editor even when the class stores it.
  const settings = {};
  for (const key of keys) if (resolved[key] !== undefined) settings[key] = resolved[key];
  return { operation, operator, params: settings, inputs, fields };
}

export function describeOperation1D(options) {
  checkOptions(options, ['operation', 'params']);
  const { operation, params, inputs, fields } = configure(options);
  const choices = {};
  for (const field of fields) {
    if (field.choices) choices[field.name] = field.choices.slice();
  }
  return { operation, inputs, params, choices };
}

/** Return independently owned channels using the same executors as Operator 1D. */
export function operate1D(options) {
  checkOptions(options, ['operation', 'params', 'input', 'secondInput']);
  const { operation, operator, params, inputs } = configure(options);
  if (inputs === 2 && options.secondInput === undefined) {
    throw new TypeError(operation + ' requires a secondInput.');
  }
  if (inputs === 1 && options.secondInput !== undefined) {
    throw new TypeError(operation + ' takes only one input.');
  }
  const a = signal1D(options.input);
  const b = inputs === 2 ? signal1D(options.secondInput) : undefined;
  if (b && (a.dimension !== b.dimension || a.zeroCentered !== b.zeroCentered)) {
    throw new RangeError('Both signals must have the same length and zeroCentered setting.');
  }
  if (operator instanceof WalshHadamardOp && !WalshHadamardOp.backendReady()) {
    throw new Error('Import prepareWalsh from @nuthatch/math/walsh and await prepareWalsh() before the Walsh–Hadamard transform.');
  }
  if (operator instanceof HankelTransformOp && !HankelTransformOp.backendReady()) {
    throw new Error('Call setOpenCV(cv) from @nuthatch/math/opencv with an initialized OpenCV module that provides gemm.');
  }
  const result = b ? operator.execute(a, b) : operator.execute(a);
  const transformAxis = operationResultAxis(operation, a.transformAxis, b?.transformAxis, params);
  return {
    operation, params, real: result.real, imag: result.imag, dimension: result.dimension,
    zeroCentered: result.zeroCentered, isRealOnly: result.isRealOnly, isImagOnly: result.isImagOnly,
    transformAxis,
  };
}
