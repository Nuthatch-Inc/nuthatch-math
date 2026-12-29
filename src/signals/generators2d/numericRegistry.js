import { Cylinder2D, Cassegrain2D, Rectangle2D, Gaussian2D, MultiArm2D, CassegrainMultiArm2D, EAperture2D, Gradient2D } from './apertures.js';
import { Zero2D, Delta2D, Constant2D, ComplexConstant2D } from './impulses.js';
import { XYSeparable2D, PolarSeparable2D } from './separable.js';
import { FourierBasis2D } from './waves.js';
import { Somb2D, J0Bessel2D, Ctri2D, RingDelta2D, Sector2D, RadialDelta2D, Spiral2D, AngularFunction2D, ExponentialDecay2D, Zernike2D } from './polar.js';
import { Gabor2D, Chirp2D, ChirpSine2D, ChirpCosine2D } from './complex.js';
import {
  GaussianNoise2D, UniformNoise2D, PoissonNoise2D, RayleighNoise2D,
  LorentzNoise2D, ExponentialNoise2D, SaltAndPepperNoise2D, BinomialNoise2D,
  RandomPhaseNoise2D, PoissonProcess2D
} from './noise.js';
import { LineDelta2D, Cross2D, Corral2D } from './delta.js';
import { Staircase2D, HexComb2D } from './sampling.js';
import { BarChart2D, StepWedge2D } from './test-patterns.js';
import {
  ThinLens2D, GaussianBeam2D, LensletArray2D, ZonePlate2D, NewtonRings2D, FabryPerot2D,
  TwoBeam2D, SiemensStar2D, SpokeTarget2D, SlantedEdge2D, UsafTarget2D, Turbulence2D,
} from './optics/opticsTerms.js';

// Only generators that evaluate without files, stored editor terms or a browser.
export const numericRegistry2D = Object.freeze({
  'zero2d': Zero2D,
  'cylinder': Cylinder2D,
  'cassegrain': Cassegrain2D,
  'rect-aperture': Rectangle2D,
  'gaussian2d': Gaussian2D,
  'multi-arm': MultiArm2D,
  'cassegrain-multi-arm': CassegrainMultiArm2D,
  'e-aperture': EAperture2D,
  'gradient2d': Gradient2D,
  'delta2d': Delta2D,
  'constant2d': Constant2D,
  'complex-constant2d': ComplexConstant2D,
  'xy-separable': XYSeparable2D,
  'polar-separable': PolarSeparable2D,
  'fourier-basis': FourierBasis2D,
  // Polar / Bessel functions
  'somb': Somb2D,
  'j0-bessel': J0Bessel2D,
  'ctri': Ctri2D,
  'ring-delta': RingDelta2D,
  'sector': Sector2D,
  'radial-delta': RadialDelta2D,
  'spiral': Spiral2D,
  'angular-functions': AngularFunction2D,
  'exponential-decay': ExponentialDecay2D,
  'zernike': Zernike2D,
  // Complex / Chirp functions
  'gabor2d': Gabor2D,
  'chirp2d': Chirp2D,
  'chirp-sine2d': ChirpSine2D,
  'chirp-cosine2d': ChirpCosine2D,
  // Noise functions (stochastic)
  'gaussian-noise': GaussianNoise2D,
  'uniform-noise': UniformNoise2D,
  'poisson-noise': PoissonNoise2D,
  'rayleigh-noise': RayleighNoise2D,
  'lorentz-noise': LorentzNoise2D,
  'exponential-noise': ExponentialNoise2D,
  'salt-and-pepper-noise': SaltAndPepperNoise2D,
  'binomial-noise': BinomialNoise2D,
  'random-phase': RandomPhaseNoise2D,
  'poisson-process': PoissonProcess2D,
  // Delta functions (thin-line impulse functions)
  'line-delta': LineDelta2D,
  'cross': Cross2D,
  'corral': Corral2D,
  // Sampling functions
  'staircase': Staircase2D,
  'hex-comb': HexComb2D,
  // Test pattern functions
  'bar-chart': BarChart2D,
  'step-wedge': StepWedge2D,
  // Optics generators
  'thin-lens': ThinLens2D,
  'gaussian-beam': GaussianBeam2D,
  'lenslet-array': LensletArray2D,
  'zone-plate': ZonePlate2D,
  'newton-rings': NewtonRings2D,
  'fabry-perot': FabryPerot2D,
  'two-beam': TwoBeam2D,
  'siemens-star': SiemensStar2D,
  'spoke-target': SpokeTarget2D,
  'slanted-edge': SlantedEdge2D,
  'usaf-target': UsafTarget2D,
  'turbulence': Turbulence2D,
});
