// Only generators that work on numeric arrays belong in the standalone
// library. The application adds file-backed, live and interaction-only terms.
import { LowpassFilterFunctionTerm1D, HighpassFilterFunctionTerm1D, BandpassFilterFunctionTerm1D } from './filterResponses.js';
import { FIRFilterFunctionTerm1D } from './firFilter.js';
// Import all function classes from category modules
import {
  SineFunctionTerm1D,
  CosineFunctionTerm1D,
  SquareWaveFunctionTerm1D,
  SawtoothWaveFunctionTerm1D,
  TriangleWaveFunctionTerm1D,
  ComplexExponentialFunctionTerm1D,
} from './waves.js';

import {
  CosineChirpFunctionTerm1D,
  SineChirpFunctionTerm1D,
  ComplexChirpFunctionTerm1D,
} from './chirps.js';

import {
  DeltaFunctionTerm1D,
  DeltaPairEvenFunctionTerm1D,
  DeltaPairOddFunctionTerm1D,
  CombFunctionTerm1D,
  PoissonProcessFunctionTerm1D,
} from './impulses.js';

import {
  GaussianFunctionTerm1D,
  SincFunctionTerm1D,
  SincSquaredFunctionTerm1D,
  BesselFunctionTerm1D,
  BesincFunctionTerm1D,
  LorentzianFunctionTerm1D,
  ConstantFunctionTerm1D,
  ComplexConstantFunctionTerm1D,
  ZeroFunctionTerm1D,
  LineFunctionTerm1D,
  MonomialFunctionTerm1D,
  AbsMonomialFunctionTerm1D,
} from './kernels.js';

import {
  RectangleFunctionTerm1D,
  TriangleFunctionTerm1D,
  StepFunctionTerm1D,
  StepExponentialFunctionTerm1D,
  SignumFunctionTerm1D,
  StairstepFunctionTerm1D,
  DoubleSlitFunctionTerm1D,
} from './piecewise.js';

import {
  GaussianNoiseFunctionTerm1D,
  UniformNoiseFunctionTerm1D,
  PoissonNoiseFunctionTerm1D,
  RayleighNoiseFunctionTerm1D,
  LorentzNoiseFunctionTerm1D,
  ExponentialNoiseFunctionTerm1D,
  SaltAndPepperNoiseFunctionTerm1D,
  BinomialNoiseFunctionTerm1D,
  RandomPhaseNoiseFunctionTerm1D,
} from './noise.js';

import {
  HammingWindowFunctionTerm1D,
  HannWindowFunctionTerm1D,
  BlackmanWindowFunctionTerm1D,
  ParzenWindowFunctionTerm1D,
  WelchWindowFunctionTerm1D,
} from './windows.js';

import {
  MorletWaveletFunctionTerm1D,
  GaborWaveletFunctionTerm1D,
  MexicanHatWaveletFunctionTerm1D,
  HaarWaveletFunctionTerm1D,
  DaubechiesWaveletFunctionTerm1D,
  ShannonWaveletFunctionTerm1D,
  GaussianDerivativeWaveletFunctionTerm1D,
  SymletWaveletFunctionTerm1D,
} from './wavelets.js';

// Re-export all function classes
export {
  // Waves
  SineFunctionTerm1D,
  CosineFunctionTerm1D,
  SquareWaveFunctionTerm1D,
  SawtoothWaveFunctionTerm1D,
  TriangleWaveFunctionTerm1D,
  ComplexExponentialFunctionTerm1D,
  // Chirps
  CosineChirpFunctionTerm1D,
  SineChirpFunctionTerm1D,
  ComplexChirpFunctionTerm1D,
  // Impulses
  DeltaFunctionTerm1D,
  DeltaPairEvenFunctionTerm1D,
  DeltaPairOddFunctionTerm1D,
  CombFunctionTerm1D,
  PoissonProcessFunctionTerm1D,
  // Kernels
  GaussianFunctionTerm1D,
  SincFunctionTerm1D,
  SincSquaredFunctionTerm1D,
  BesselFunctionTerm1D,
  BesincFunctionTerm1D,
  LorentzianFunctionTerm1D,
  ConstantFunctionTerm1D,
  ComplexConstantFunctionTerm1D,
  ZeroFunctionTerm1D,
  LineFunctionTerm1D,
  MonomialFunctionTerm1D,
  AbsMonomialFunctionTerm1D,
  // Piecewise
  RectangleFunctionTerm1D,
  TriangleFunctionTerm1D,
  StepFunctionTerm1D,
  StepExponentialFunctionTerm1D,
  SignumFunctionTerm1D,
  StairstepFunctionTerm1D,
  DoubleSlitFunctionTerm1D,
  // Noise
  GaussianNoiseFunctionTerm1D,
  UniformNoiseFunctionTerm1D,
  PoissonNoiseFunctionTerm1D,
  RayleighNoiseFunctionTerm1D,
  LorentzNoiseFunctionTerm1D,
  ExponentialNoiseFunctionTerm1D,
  SaltAndPepperNoiseFunctionTerm1D,
  BinomialNoiseFunctionTerm1D,
  RandomPhaseNoiseFunctionTerm1D,
  // Windows
  HammingWindowFunctionTerm1D,
  HannWindowFunctionTerm1D,
  BlackmanWindowFunctionTerm1D,
  ParzenWindowFunctionTerm1D,
  WelchWindowFunctionTerm1D,
  // Wavelets
  MorletWaveletFunctionTerm1D,
  GaborWaveletFunctionTerm1D,
  MexicanHatWaveletFunctionTerm1D,
  HaarWaveletFunctionTerm1D,
  DaubechiesWaveletFunctionTerm1D,
  ShannonWaveletFunctionTerm1D,
  GaussianDerivativeWaveletFunctionTerm1D,
  SymletWaveletFunctionTerm1D,
  LowpassFilterFunctionTerm1D,
  HighpassFilterFunctionTerm1D,
  BandpassFilterFunctionTerm1D,
  FIRFilterFunctionTerm1D,
};

export const numericalGenerators1D = Object.freeze({
  'bandpass-filter': BandpassFilterFunctionTerm1D,
  'highpass-filter': HighpassFilterFunctionTerm1D,
  'lowpass-filter': LowpassFilterFunctionTerm1D,
  'fir-filter': FIRFilterFunctionTerm1D,
  'abs-monomial': AbsMonomialFunctionTerm1D,
  besinc: BesincFunctionTerm1D,
  bessel: BesselFunctionTerm1D,
  'blackman-window': BlackmanWindowFunctionTerm1D,
  comb: CombFunctionTerm1D,
  'complex-chirp': ComplexChirpFunctionTerm1D,
  'complex-constant': ComplexConstantFunctionTerm1D,
  'complex-exponential': ComplexExponentialFunctionTerm1D,
  constant: ConstantFunctionTerm1D,
  cosine: CosineFunctionTerm1D,
  'cosine-chirp': CosineChirpFunctionTerm1D,
  delta: DeltaFunctionTerm1D,
  'delta-pair-even': DeltaPairEvenFunctionTerm1D,
  'delta-pair-odd': DeltaPairOddFunctionTerm1D,
  'double-slit': DoubleSlitFunctionTerm1D,
  gaussian: GaussianFunctionTerm1D,
  'gaussian-noise': GaussianNoiseFunctionTerm1D,
  'hamming-window': HammingWindowFunctionTerm1D,
  'hann-window': HannWindowFunctionTerm1D,
  line: LineFunctionTerm1D,
  'uniform-noise': UniformNoiseFunctionTerm1D,
  'poisson-noise': PoissonNoiseFunctionTerm1D,
  'binomial-noise': BinomialNoiseFunctionTerm1D,
  'rayleigh-noise': RayleighNoiseFunctionTerm1D,
  'lorentz-noise': LorentzNoiseFunctionTerm1D,
  'exponential-noise': ExponentialNoiseFunctionTerm1D,
  'salt-and-pepper-noise': SaltAndPepperNoiseFunctionTerm1D,
  'random-phase': RandomPhaseNoiseFunctionTerm1D,
  'poisson-process': PoissonProcessFunctionTerm1D,
  lorentzian: LorentzianFunctionTerm1D,
  monomial: MonomialFunctionTerm1D,
  'parzen-window': ParzenWindowFunctionTerm1D,
  rectangle: RectangleFunctionTerm1D,
  'sawtooth-wave': SawtoothWaveFunctionTerm1D,
  signum: SignumFunctionTerm1D,
  sinc: SincFunctionTerm1D,
  'sinc-squared': SincSquaredFunctionTerm1D,
  sine: SineFunctionTerm1D,
  'sine-chirp': SineChirpFunctionTerm1D,
  'square-wave': SquareWaveFunctionTerm1D,
  stairstep: StairstepFunctionTerm1D,
  step: StepFunctionTerm1D,
  stepExponential: StepExponentialFunctionTerm1D,
  triangle: TriangleFunctionTerm1D,
  'triangle-wave': TriangleWaveFunctionTerm1D,
  'welch-window': WelchWindowFunctionTerm1D,
  zero: ZeroFunctionTerm1D,
  // Wavelets
  'morlet-wavelet': MorletWaveletFunctionTerm1D,
  'gabor-wavelet': GaborWaveletFunctionTerm1D,
  'mexican-hat-wavelet': MexicanHatWaveletFunctionTerm1D,
  'haar-wavelet': HaarWaveletFunctionTerm1D,
  'daubechies-wavelet': DaubechiesWaveletFunctionTerm1D,
  'shannon-wavelet': ShannonWaveletFunctionTerm1D,
  'gaussian-derivative-wavelet': GaussianDerivativeWaveletFunctionTerm1D,
  'symlet-wavelet': SymletWaveletFunctionTerm1D,
});
