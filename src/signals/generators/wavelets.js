import { compactWaveletParameters } from './compactWaveletParameters.js';
import { shannonParameters } from './shannonParameters.js';
import { createChirpCarrier } from './chirpCarrier.js';
import { haarBoundaries, haarParameters } from './haarParameters.js';
import { mexicanHatParameters } from './mexicanHatParameters.js';
import { scaledExponential } from './scaledArithmetic.js';
import { generatorWidth } from './generatorWidth.js';
import { centeredNormalizedSinc, normalizedSinc, scaledTurns, translatedNodeOffset } from '../sincKernel.js';
import { fmt, fmtCompactLatex, fmtWithOffset } from '../equationFormatting.js';
/**
 * Wavelet function generators
 *
 * Wavelets are localized oscillatory functions used for time-frequency analysis.
 * They form the basis for continuous and discrete wavelet transforms.
 */

import { compactWaveletOrder, compactWaveletSamples } from './compactWaveletSamples.js';
import { FunctionTerm1D } from '../FunctionTerm.js';
import { GAUSSIAN_DERIVATIVE_NORMALIZATION, GAUSSIAN_DERIVATIVE_MAGNITUDE_BOUNDS, gaussianDerivativeOrder } from './gaussianDerivativeConstants.js';
import { gaussianDerivativeParameters } from './gaussianDerivativeParameters.js';
import { gaussianCarrierParameters } from './gaussianCarrierParameters.js';

// Each call owns its control objects. Haar uses W for its support width.
function waveletShapeControls(widthLabel = '\\sigma') {
  return [
    {
      name: 'amplitude',
      label: 'A_0',
      type: 'number',
      default: 1.0,
      min: -1000,
      max: 1000,
      step: 0.1,
      unit: ''
    },
    {
      name: 'center',
      label: 'x_0',
      type: 'number',
      default: 0.0,
      min: -1000,
      max: 1000,
      step: 1.0,
      unit: ''
    },
    {
      name: 'width',
      label: widthLabel,
      type: 'number',
      default: 1.0,
      min: 0.01,
      max: 1000,
      step: 0.1,
      unit: ''
    }
  ];
}

/**
 * Morlet Wavelet function term (complex)
 * Formula: A₀ × exp(-(x-x₀)²/(2σ²)) × exp(iω₀(x-x₀))
 *
 * Simplified Morlet: no zero-mean correction or scale-dependent normalization.
 * Width and angular carrier frequency are independent coordinate parameters.
 */
export class MorletWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('morlet-wavelet', gaussianCarrierParameters(params, 'morlet-wavelet'));
  }

  static isBipolar() {
    return true;
  }

  static isComplex() {
    return true;
  }

  /**
   * Conservative component display bounds, not attained sample extrema.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  static isFullWidthSymmetric() {
    return true;
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'frequency',
        label: '\\omega_0',
        type: 'number',
        default: 5.0,
        min: 0.1,
        max: 100,
        step: 0.1,
        unit: 'rad'
      }
    ];
  }

  /**
   * Generate the REAL part of the Morlet wavelet (Gaussian × cosine)
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generate(indices) {
    const { amplitude, center, width, frequency } = this.params;
    const sigma = width;

    return indices.map(x => {
      const t = x - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      return gaussian === 0 ? 0 : gaussian * Math.cos(frequency * t);
    });
  }

  /**
   * Generate the REAL part into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, frequency } = this.params;
    const sigma = width;

    for (let i = 0; i < indices.length; i++) {
      const t = indices[i] - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      outputBuffer[i] = gaussian === 0 ? 0 : gaussian * Math.cos(frequency * t);
    }
    return outputBuffer;
  }

  /**
   * Generate both real and imaginary parts of the Morlet wavelet
   * @param {number[]} indices - Array of x-values
   * @returns {{real: number[], imag: number[]}}
   */
  generateComplex(indices) {
    const real = new Array(indices.length);
    const imag = new Array(indices.length);
    this.generateComplexInto(indices, real, imag);
    return { real, imag };
  }

  generateComplexInto(indices, real, imag) {
    const { amplitude, center, width, frequency } = this.params;
    const sigma = width;

    for (let i = 0; i < indices.length; i++) {
      const t = indices[i] - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      real[i] = gaussian === 0 ? 0 : gaussian * Math.cos(frequency * t);
      imag[i] = gaussian === 0 ? 0 : gaussian * Math.sin(frequency * t);
    }

    return { real, imag };
  }

  /**
   * Generate the IMAGINARY part of the Morlet wavelet (Gaussian × sine)
   * @param {number[]} indices - Array of x-values
   * @returns {number[]} - Array of y-values
   */
  generateImaginary(indices) {
    const { amplitude, center, width, frequency } = this.params;
    const sigma = width;

    return indices.map(x => {
      const t = x - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      return gaussian === 0 ? 0 : gaussian * Math.sin(frequency * t);
    });
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, frequency } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += `exp(-(${x}`;
    if (center !== 0) {
      eq += ` ${fmtWithOffset('', center, fmt)}`;
    }
    eq += `)² / (2 × (${fmt(width)})²)) × exp({{imaginaryUnit}} × ${fmt(frequency)} × (${x}`;
    if (center !== 0) {
      eq += ` ${fmtWithOffset('', center, fmt)}`;
    }
    eq += '))';

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, frequency } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    // Gaussian envelope
    let arg = x;
    if (center !== 0) {
      arg = `(${fmtWithOffset(x, center, fmt)})`;
    }

    latex += `e^{-\\frac{${arg}^2}{2 \\cdot \\left(${fmt(width)}\\right)^2}}`;
    latex += ` \\cdot e^{\\imagunit \\cdot ${fmt(frequency)} \\cdot ${arg}}`;

    return latex;
  }

  getDisplayName() {
    return 'Morlet Wavelet';
  }

  static fromJSON(json) {
    return new MorletWaveletFunctionTerm1D(json.params);
  }
}

/**
 * Gabor Wavelet function term (real-valued)
 * Formula: A₀ × exp(-(x-x₀)²/(2σ²)) × cos(ω₀(x-x₀) + φ₀)
 *
 * Real Gaussian-windowed cosine. Unlike a complex modulated Gaussian, its
 * two-lobed spectrum does not generally attain the minimum uncertainty product.
 */
export class GaborWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('gabor-wavelet', gaussianCarrierParameters(params, 'gabor-wavelet'));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Conservative envelope bounds; phase/sampling may not attain either endpoint.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  static isFullWidthSymmetric() {
    return true;
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'frequency',
        label: '\\omega_0',
        type: 'number',
        default: 5.0,
        min: 0.1,
        max: 100,
        step: 0.1,
        unit: 'rad'
      },
      {
        name: 'phase',
        label: '\\phi_0',
        type: 'number',
        default: 0.0,
        min: -2 * Math.PI,
        max: 2 * Math.PI,
        step: Math.PI / 180,
        unit: '°'
      }
    ];
  }

  generate(indices) {
    const { amplitude, center, width, frequency, phase } = this.params;
    const sigma = width;

    return indices.map(x => {
      const t = x - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      return gaussian === 0 ? 0 : gaussian * Math.cos(frequency * t + phase);
    });
  }

  /**
   * Generate the REAL part into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, frequency, phase } = this.params;
    const sigma = width;

    for (let i = 0; i < indices.length; i++) {
      const t = indices[i] - center;
      const gaussian = scaledExponential(amplitude, -0.5 * (t / sigma) ** 2);
      outputBuffer[i] = gaussian === 0 ? 0 : gaussian * Math.cos(frequency * t + phase);
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, frequency, phase } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    eq += `exp(-(${x}`;
    if (center !== 0) {
      eq += ` ${fmtWithOffset('', center, fmt)}`;
    }
    eq += `)² / (2 × (${fmt(width)})²)) × cos(${fmt(frequency)} × (${x}`;
    if (center !== 0) {
      eq += ` ${fmtWithOffset('', center, fmt)}`;
    }
    eq += ')';
    if (phase !== 0) {
      eq += phase > 0 ? ` + ${fmt(phase)}` : ` - ${fmt(Math.abs(phase))}`;
    }
    eq += ')';

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, frequency, phase } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    let arg = x;
    if (center !== 0) {
      arg = `(${fmtWithOffset(x, center, fmt)})`;
    }

    latex += `e^{-\\frac{${arg}^2}{2 \\cdot \\left(${fmt(width)}\\right)^2}}`;
    latex += ` \\cdot \\cos\\left(${fmt(frequency)} \\cdot ${arg}`;

    if (phase !== 0) {
      const phaseSign = phase >= 0 ? '+' : '-';
      latex += ` ${phaseSign} ${fmt(Math.abs(phase))}`;
    }
    latex += '\\right)';

    return latex;
  }

  getDisplayName() {
    return 'Gabor Wavelet';
  }

  static fromJSON(json) {
    return new GaborWaveletFunctionTerm1D(json.params);
  }
}

/**
 * Mexican Hat Wavelet function term (Ricker wavelet)
 * Formula: A₀ × (2/(√3 π^(1/4))) × (1 - (x-x₀)²/σ²) × exp(-(x-x₀)²/(2σ²))
 *
 * The Mexican Hat wavelet is the negative normalized second derivative
 * of a Gaussian, commonly used for edge detection and multi-scale analysis.
 */
export class MexicanHatWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('mexican-hat-wavelet', mexicanHatParameters(params));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Mexican Hat (Ricker wavelet): A × norm × (1 - t²) × exp(-t²/2)
   * where norm = 2/(√3 × π^(1/4)) ≈ 0.8673
   * Peak at t=0: value = A × norm
   * Trough at t=±√3: value = A × norm × (-2 exp(-3/2))
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude } = this.params;
    const NORM = 2 / (Math.sqrt(3) * Math.pow(Math.PI, 0.25)); // ≈ 0.8673
    const TROUGH_FACTOR = -2 * Math.exp(-1.5); // ≈ -0.4463
    const peak = amplitude * NORM;
    const trough = amplitude * NORM * TROUGH_FACTOR;
    return {
      min: Math.min(peak, trough),
      max: Math.max(peak, trough)
    };
  }

  static isFullWidthSymmetric() {
    return true;
  }

  static getParameterMetadata() {
    return waveletShapeControls();
  }

  generate(indices) {
    const { amplitude, center, width } = this.params;
    const sigma = width;
    // Normalization constant for unit L² norm: 2 / (√3 × π^(1/4))
    const norm = 2 / (Math.sqrt(3) * Math.pow(Math.PI, 0.25));

    return indices.map(x => {
      const t = (x - center) / sigma;
      const t2 = t * t;
      return Number.isFinite(t2) ? scaledExponential(amplitude, -t2 / 2, norm * (1 - t2)) : 0;
    });
  }

  /**
   * Generate into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width } = this.params;
    const sigma = width;
    // Normalization constant for unit L² norm: 2 / (√3 × π^(1/4))
    const norm = 2 / (Math.sqrt(3) * Math.pow(Math.PI, 0.25));

    for (let i = 0; i < indices.length; i++) {
      const t = (indices[i] - center) / sigma;
      const t2 = t * t;
      outputBuffer[i] = Number.isFinite(t2) ? scaledExponential(amplitude, -t2 / 2, norm * (1 - t2)) : 0;
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    let arg = x;
    if (center !== 0) {
      arg = `(${fmtWithOffset(x, center, fmt)})`;
    }

    eq += `2/(√3 × π^(1/4)) × (1 - (${arg})²/${fmt(Math.abs(width))}²) × exp(-(${arg})²/(2 × ${fmt(Math.abs(width))}²))`;

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    latex += '\\frac{2}{\\sqrt{3}\\pi^{1/4}}';

    let arg = x;
    if (center !== 0) {
      arg = `(${fmtWithOffset(x, center, fmt)})`;
    }

    latex += `\\left(1 - \\frac{${arg}^2}{${fmt(Math.abs(width))}^2}\\right)`;
    latex += `e^{-\\frac{${arg}^2}{2 \\cdot ${fmt(Math.abs(width))}^2}}`;

    return latex;
  }

  getDisplayName() {
    return 'Mexican Hat Wavelet';
  }

  static fromJSON(json) {
    return new MexicanHatWaveletFunctionTerm1D(json.params);
  }
}

function haarSampleAt({ amplitude, center, width }) {
  const bounds = haarBoundaries(center, width);
  return x => {
    if (x < bounds.start) return 0;
    if (x < bounds.midpoint) return amplitude;
    if (x < bounds.end) return -amplitude;
    return 0;
  };
}

/**
 * Haar Wavelet function term
 * Formula: A₀ × { +1 for x₀ ≤ x < x₀+σ/2, -1 for x₀+σ/2 ≤ x < x₀+σ, 0 otherwise }
 *
 * The Haar wavelet is the simplest wavelet—a piecewise constant step function.
 * It's the foundation of multi-resolution analysis and the first orthogonal wavelet.
 */
export class HaarWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('haar-wavelet', haarParameters(params));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Haar is a step function: +amplitude for half, -amplitude for half.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Returns true for asymmetric functions where the width handle should be positioned
   * at center+width (not center+width/2) and overlay extends from center to center+width
   * @returns {boolean}
   */
  static isAsymmetricWidth() {
    return true;  // Haar has support [center, center+width], not symmetric about center
  }

  static getParameterMetadata() {
    return waveletShapeControls('W');
  }

  generate(indices) {
    return indices.map(haarSampleAt(this.params));
  }

  generateInto(indices, outputBuffer) {
    const sampleAt = haarSampleAt(this.params);
    for (let i = 0; i < indices.length; i++) outputBuffer[i] = sampleAt(indices[i]);
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }
    eq += `HAAR[${x}, ${fmt(center)}, ${fmt(width)}]`;

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    // Keep boundaries symbolic instead of adding a tiny width to a large
    // center in the readout, which can print an apparently empty interval.
    const normalized = `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
    latex += '\\begin{cases}';
    latex += `1 & 0 \\leq ${normalized} < \\tfrac{1}{2} \\\\`;
    latex += `-1 & \\tfrac{1}{2} \\leq ${normalized} < 1 \\\\`;
    latex += '0 & \\text{otherwise}';
    latex += '\\end{cases}';

    return latex;
  }

  getDisplayName() {
    return 'Haar Wavelet';
  }

  static fromJSON(json) {
    return new HaarWaveletFunctionTerm1D(json.params);
  }
}

/**
 * Daubechies Wavelet function term (approximation)
 *
 * Daubechies wavelets are orthogonal wavelets with compact support and
 * maximum vanishing moments. This implementation uses the cascade algorithm
 * to approximate wavelet values at arbitrary points.
 *
 * For exact DWT, use the filter coefficients directly in a filter bank.
 */
export class DaubechiesWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('daubechies-wavelet', compactWaveletParameters(params, 'daubechies-wavelet'));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Daubechies wavelets are normalized to [-1, 1] in precomputed samples.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  /**
   * Returns true for asymmetric functions where the width handle should be positioned
   * at center+width (not center+width/2) and overlay extends from center to center+width
   * @returns {boolean}
   */
  static isAsymmetricWidth() {
    return true;  // Daubechies wavelets have compact asymmetric support
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'order',
        label: 'N',
        type: 'integer',
        default: 2,
        min: 1,
        max: 10,
        step: 1,
        unit: ''
      }
    ];
  }

  /**
   * Get the low-pass filter coefficients for Daubechies wavelet of given order.
   * These are the reconstruction (synthesis) filter coefficients for the cascade algorithm.
   * Based on the PyWavelets rec_lo coefficients. Chirplet retains the
   * rounded values below so existing signals keep their original samples.
   * @param {number} order - Wavelet order (N in dbN), 1-10
   * @returns {number[]} - Filter coefficients (low-pass reconstruction filter)
   */
  static getFilterCoefficients(order) {
    const coefficients = {
      // db1 = Haar (2 coefficients)
      1: [0.7071067811865476, 0.7071067811865476],
      // db2 (4 coefficients)
      2: [0.4829629131445342, 0.8365163037378079, 0.2241438680420134, -0.1294095225512604],
      // db3 (6 coefficients)
      3: [0.3326705529500826, 0.8068915093110925, 0.4598775021184915, -0.1350110200102546, -0.0854412738820267, 0.0352262918857095],
      // db4 (8 coefficients)
      4: [0.2303778133088965, 0.7148465705529157, 0.6308807679298589, -0.0279837694168599, -0.1870348117190931, 0.0308413818355608, 0.0328830116668852, -0.0105974017850690],
      // db5 (10 coefficients)
      5: [0.1601023979741929, 0.6038292697971896, 0.7243085284377729, 0.1384281459013207, -0.2422948870663820, -0.0322448695846384, 0.0775714938400457, -0.0062414902127983, -0.0125807519990820, 0.0033357252854738],
      // db6 (12 coefficients)
      6: [0.1115407433501095, 0.4946238903984531, 0.7511339080210954, 0.3152503517091976, -0.2262646939654398, -0.1297668675672619, 0.0975016055873230, 0.0275228655303057, -0.0315820393174860, 0.0005538422011615, 0.0047772575109455, -0.0010773010853085],
      // db7 (14 coefficients)
      7: [0.0778520540850092, 0.3965393194819173, 0.7291320908462351, 0.4697822874051931, -0.1439060039285650, -0.2240361849938750, 0.0713092192668303, 0.0806126091510831, -0.0380299369350144, -0.0165745416306669, 0.0125509985560998, 0.0004295779729214, -0.0018016407040475, 0.0003537137999745],
      // db8 (16 coefficients)
      8: [0.0544158422431040, 0.3128715909142999, 0.6756307362972898, 0.5853546836542067, -0.0158291052563493, -0.2840155429615469, 0.0004724845739133, 0.1287474266204785, -0.0173693010018075, -0.0440882539307948, 0.0139810279173983, 0.0087460940474058, -0.0048703529934516, -0.0003917403733769, 0.0006754494064506, -0.0001174767841248],
      // db9 (18 coefficients)
      9: [0.0380779473638783, 0.2438346746125903, 0.6048231236901112, 0.6572880780513005, 0.1331973858250076, -0.2932737832791749, -0.0968407832229765, 0.1485407493381064, 0.0307256814793334, -0.0676328290613300, 0.0002509471148315, 0.0223616621236791, -0.0047232047577514, -0.0042815036824634, 0.0018476468830562, 0.0002303857635232, -0.0002519631889427, 0.0000393473203163],
      // db10 (20 coefficients)
      10: [0.0266700579005556, 0.1881768000776915, 0.5272011889317256, 0.6884590394536035, 0.2811723436605775, -0.2498464243273154, -0.1959462743773770, 0.1273693403357933, 0.0930573646035723, -0.0713941471663971, -0.0294575368218758, 0.0332126740593410, 0.0036065535669562, -0.0107331754833306, 0.0013953517470529, 0.0019924052951851, -0.0006858566949597, -0.0001164668551293, 0.0000935886703201, -0.0000132642028945]
    };

    return coefficients[compactWaveletOrder(order, 1)];
  }

  // Cache for computed wavelet samples to avoid repeated cascade computations
  static _waveletCache = new Map();

  /**
   * Compute wavelet samples dynamically for any order using cascade algorithm.
   * Results are cached for efficiency.
   * Support for dbN is [0, 2N-1].
   * @param {number} order - Wavelet order (1-10)
   * @returns {{samples: Float64Array, support: number[]}} - Wavelet samples and support range
   */
  static getWaveletSamples(order) {
    // Validate order before choosing filters and support
    const validatedOrder = compactWaveletOrder(order, 1);

    // Check cache first
    if (DaubechiesWaveletFunctionTerm1D._waveletCache.has(validatedOrder)) {
      return DaubechiesWaveletFunctionTerm1D._waveletCache.get(validatedOrder);
    }

    // Support for dbN is [0, 2N-1]
    const supportLen = 2 * validatedOrder - 1;
    const samplesPerUnit = 256;
    const n = samplesPerUnit * supportLen;

    // Special case for Haar (db1) - exact values
    if (validatedOrder === 1) {
      const samples = new Float64Array(n + 1);
      for (let i = 0; i <= n; i++) {
        const t = i / n;
        if (t < 0.5) samples[i] = 1;
        else if (t < 1) samples[i] = -1;
        else samples[i] = 0;
      }
      const result = { samples, support: [0, 1] };
      DaubechiesWaveletFunctionTerm1D._waveletCache.set(validatedOrder, result);
      return result;
    }

    const result = compactWaveletSamples(DaubechiesWaveletFunctionTerm1D.getFilterCoefficients(validatedOrder));
    DaubechiesWaveletFunctionTerm1D._waveletCache.set(validatedOrder, result);
    return result;
  }

  generate(indices) {
    const { amplitude, center, width, order } = this.params;
    const validatedOrder = compactWaveletOrder(order, 1);

    const { samples, support } = DaubechiesWaveletFunctionTerm1D.getWaveletSamples(validatedOrder);
    const supportLength = support[1] - support[0];
    const numSamples = samples.length - 1;

    return indices.map(x => {
      // Transform to wavelet's natural coordinates
      const t = (x - center) / width;
      if (validatedOrder === 1) return t >= -.5 && t < 0 ? amplitude : t >= 0 && t < .5 ? -amplitude : 0;

      // Map to support range, centered
      const normalizedT = t + supportLength / 2;

      if (normalizedT < 0 || normalizedT > supportLength) {
        return 0;
      }

      // Linear interpolation from precomputed samples
      const sampleIdx = (normalizedT / supportLength) * numSamples;
      const idx0 = Math.floor(sampleIdx);
      const idx1 = Math.min(idx0 + 1, numSamples);

      if (idx0 < 0 || idx1 > numSamples) {
        return 0;
      }

      const frac = sampleIdx - idx0;
      const value = samples[idx0] * (1 - frac) + samples[idx1] * frac;

      return amplitude * value;
    });
  }

  /**
   * Generate into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, order } = this.params;
    const validatedOrder = compactWaveletOrder(order, 1);

    const { samples, support } = DaubechiesWaveletFunctionTerm1D.getWaveletSamples(validatedOrder);
    const supportLength = support[1] - support[0];
    const numSamples = samples.length - 1;
    const halfSupport = supportLength / 2;
    const scale = numSamples / supportLength;

    for (let i = 0; i < indices.length; i++) {
      // Transform to wavelet's natural coordinates
      const t = (indices[i] - center) / width;
      if (validatedOrder === 1) {
        outputBuffer[i] = t >= -.5 && t < 0 ? amplitude : t >= 0 && t < .5 ? -amplitude : 0;
        continue;
      }

      // Map to support range, centered
      const normalizedT = t + halfSupport;

      if (normalizedT < 0 || normalizedT > supportLength) {
        outputBuffer[i] = 0;
        continue;
      }

      // Linear interpolation from precomputed samples
      const sampleIdx = normalizedT * scale;
      const idx0 = Math.floor(sampleIdx);
      const idx1 = Math.min(idx0 + 1, numSamples);

      if (idx0 < 0 || idx1 > numSamples) {
        outputBuffer[i] = 0;
        continue;
      }

      const frac = sampleIdx - idx0;
      const value = samples[idx0] * (1 - frac) + samples[idx1] * frac;

      outputBuffer[i] = amplitude * value;
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }
    eq += `db${compactWaveletOrder(order, 1)}[`;

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmt(width)}`;
    } else if (width === 1) {
      eq += `${fmtWithOffset(x, center, fmt)}`;
    } else {
      eq += `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }
    eq += ']';

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    latex += `\\psi_{\\text{db}${compactWaveletOrder(order, 1)}}\\left(`;

    if (center === 0 && width === 1) {
      latex += x;
    } else if (center === 0) {
      latex += `\\frac{${x}}{${fmt(width)}}`;
    } else if (width === 1) {
      latex += `${fmtWithOffset(x, center, fmt)}`;
    } else {
      latex += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
    }
    latex += '\\right)';

    return latex;
  }

  getDisplayName() {
    const order = this.params.order ?? 2;
    return `Daubechies db${compactWaveletOrder(order, 1)} Wavelet`;
  }

  static fromJSON(json) {
    return new DaubechiesWaveletFunctionTerm1D(json.params);
  }
}

// The carrier works in half turns and keeps quarter turns on their axes.
// Consume both components before asking for the next sample.
function shannonSampler({ amplitude, center, width, bandwidth, frequency }) {
  const scale = amplitude * Math.sqrt(bandwidth);
  const carrier = createChirpCarrier(0);
  const zero = { real: 0, imag: 0 };
  return x => {
    const envelope = scale * centeredNormalizedSinc(x, center, width, bandwidth);
    if (envelope === 0) return zero;
    const cycles = scaledTurns(x - center, frequency, width, 4);
    const quarters = 4 * cycles;
    const correction = center !== 0 && quarters !== 0 && Number.isSafeInteger(quarters)
      ? 2 * translatedNodeOffset(x, center, width, frequency, cycles) : 0;
    const wave = carrier(2 * cycles, correction);
    wave.real *= envelope;
    wave.imag *= envelope;
    return wave;
  };
}

/**
 * Shannon Wavelet: A sqrt(B) sinc(Bt) exp(i 2π f_c t), t=(x-center)/width.
 * The real channel uses the cosine component; the complex mode retains both.
 * It has rectangular frequency support and infinite time support, in contrast
 * to Haar. It is not the Fourier transform of the Haar wavelet.
 */
export class ShannonWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('shannon-wavelet', shannonParameters(params));
  }

  static isComplex() {
    return true;
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Shannon wavelet is √B × sinc(Bt) × cos(2πft).
   * At t=0 the value is A₀√B. Conservative component bounds are ±|A₀√B|.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const { amplitude, bandwidth } = this.params;
    const maxVal = Math.abs(amplitude) * Math.sqrt(bandwidth);
    return { min: -maxVal, max: maxVal };
  }

  static isFullWidthSymmetric() {
    return true;
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'bandwidth',
        label: 'B',
        type: 'number',
        default: 1.0,
        min: 0.1,
        max: 10,
        step: 0.1,
        unit: ''
      },
      {
        name: 'frequency',
        label: 'f_c',
        type: 'number',
        default: 1.0,
        min: 0.1,
        max: 10,
        step: 0.1,
        unit: ''
      }
    ];
  }

  /**
   * Normalized sinc function: sinc(x) = sin(πx)/(πx)
   */
  static sinc(x) {
    return normalizedSinc(x);
  }

  generate(indices) {
    if (this.params.amplitude === 0) return indices.map(() => 0);
    const sample = shannonSampler(this.params);
    return indices.map(x => sample(x).real);
  }

  /**
   * Generate into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    if (this.params.amplitude === 0) {
      outputBuffer.fill(0, 0, indices.length);
      return outputBuffer;
    }
    const sample = shannonSampler(this.params);
    for (let i = 0; i < indices.length; i++) outputBuffer[i] = sample(indices[i]).real;
    return outputBuffer;
  }

  /**
   * Generate complex Shannon wavelet
   */
  generateComplex(indices) {
    const real = new Array(indices.length);
    const imag = new Array(indices.length);
    this.generateComplexInto(indices, real, imag);
    return { real, imag };
  }

  generateComplexInto(indices, real, imag) {
    if (this.params.amplitude === 0) {
      real.fill(0, 0, indices.length); imag.fill(0, 0, indices.length);
      return { real, imag };
    }
    const sample = shannonSampler(this.params);
    for (let i = 0; i < indices.length; i++) {
      const wave = sample(indices[i]);
      real[i] = wave.real;
      imag[i] = wave.imag;
    }

    return { real, imag };
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, bandwidth, frequency } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    let arg = x;
    if (center !== 0 || width !== 1) {
      arg = `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }

    eq += `√${fmt(bandwidth)} × sinc(${fmt(bandwidth)} × ${arg}) × exp({{imaginaryUnit}} × 2π × ${fmt(frequency)} × ${arg})`;

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, bandwidth, frequency } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    let arg = x;
    if (center !== 0 || width !== 1) {
      arg = `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
    }

    latex += `\\sqrt{${fmt(bandwidth)}} \\cdot \\text{sinc}(${fmt(bandwidth)} \\cdot ${arg})`;
    latex += ` \\cdot e^{\\imagunit 2\\pi \\cdot ${fmt(frequency)} \\cdot ${arg}}`;

    return latex;
  }

  getDisplayName() {
    return 'Shannon Wavelet';
  }

  static fromJSON(json) {
    return new ShannonWaveletFunctionTerm1D(json.params);
  }
}

/**
 * Gaussian Derivative Wavelet function term
 * Formula: ψ_n(t) = C_n × d^n/dt^n[exp(-t²)]
 *
 * The Gaussian derivatives form a family of wavelets where each order n
 * corresponds to the nth derivative of the Gaussian function. These are
 * important for edge detection (1st derivative), zero-crossing detection
 * (2nd derivative = Laplacian of Gaussian / LoG), and multi-scale analysis.
 */
export class GaussianDerivativeWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('gaussian-derivative-wavelet', gaussianDerivativeParameters(params));
  }

  static isBipolar() {
    return true;
  }

  /** Conservative Fourier-inversion bound, independent of scale/translation. */
  getRange() {
    const { amplitude, order } = this.params;
    const magnitude = Math.abs(amplitude) * GAUSSIAN_DERIVATIVE_MAGNITUDE_BOUNDS[gaussianDerivativeOrder(order)];
    return { min: -magnitude, max: magnitude };
  }

  static isFullWidthSymmetric() {
    return true;
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'order',
        label: 'n',
        type: 'integer',
        default: 1,
        min: 1,
        max: 8,
        step: 1,
        unit: ''
      }
    ];
  }

  /**
   * Compute the nth derivative of exp(-t²) using physicist's Hermite polynomials.
   * d^n/dt^n[exp(-t²)] = (-1)^n × H_n(t) × exp(-t²)
   */
  static hermitePolynomial(n, t) {
    // Physicist's Hermite polynomials via recurrence: H_{n+1}(t) = 2t×H_n(t) - 2n×H_{n-1}(t)
    if (n === 0) return 1;
    if (n === 1) return 2 * t;

    let h_prev = 1;      // H_0
    let h_curr = 2 * t;  // H_1

    for (let k = 2; k <= n; k++) {
      const h_next = 2 * t * h_curr - 2 * (k - 1) * h_prev;
      h_prev = h_curr;
      h_curr = h_next;
    }

    return h_curr;
  }

  /** Natural-coordinate unit energy; stretching width preserves peak height. */
  static getNormalization(n) {
    return GAUSSIAN_DERIVATIVE_NORMALIZATION[gaussianDerivativeOrder(n)];
  }

  generate(indices) {
    const { amplitude, center, width, order } = this.params;
    const n = gaussianDerivativeOrder(order);
    const norm = GaussianDerivativeWaveletFunctionTerm1D.getNormalization(n);
    const sign = Math.pow(-1, n);

    return indices.map(x => {
      const t = (x - center) / width;
      const hermite = Math.abs(t) < 40 ? GaussianDerivativeWaveletFunctionTerm1D.hermitePolynomial(n, t) : 0;
      return scaledExponential(amplitude, -t * t, norm * sign * hermite);
    });
  }

  /**
   * Generate into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, order } = this.params;
    const n = gaussianDerivativeOrder(order);
    const norm = GaussianDerivativeWaveletFunctionTerm1D.getNormalization(n);
    const sign = Math.pow(-1, n);

    for (let i = 0; i < indices.length; i++) {
      const t = (indices[i] - center) / width;
      const hermite = Math.abs(t) < 40 ? GaussianDerivativeWaveletFunctionTerm1D.hermitePolynomial(n, t) : 0;
      outputBuffer[i] = scaledExponential(amplitude, -t * t, norm * sign * hermite);
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }

    let arg = x;
    if (center !== 0 || width !== 1) {
      arg = `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }

    eq += `gaus${gaussianDerivativeOrder(order)}(${arg})`;

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    let arg = x;
    if (center !== 0 || width !== 1) {
      arg = `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
    }

    const n = gaussianDerivativeOrder(order);
    latex += `C_{${n}} \\cdot (-1)^{${n}} \\cdot H_{${n}}\\left(${arg}\\right) \\cdot e^{-\\left(${arg}\\right)^2}`;

    return latex;
  }

  getDisplayName() {
    const order = this.params.order ?? 1;
    return `Gaussian Derivative (gaus${gaussianDerivativeOrder(order)})`;
  }

  static fromJSON(json) {
    return new GaussianDerivativeWaveletFunctionTerm1D(json.params);
  }
}

/**
 * Symlet Wavelet function term
 *
 * Symlets are nearly symmetric orthogonal wavelets proposed by Daubechies as
 * modifications to the db family. They have the same number of vanishing moments
 * as Daubechies wavelets but are more symmetric, which reduces phase distortion
 * in signal analysis.
 *
 * Uses cascade algorithm for wavelet shape approximation.
 */
export class SymletWaveletFunctionTerm1D extends FunctionTerm1D {
  constructor(params = {}) {
    super('symlet-wavelet', compactWaveletParameters(params, 'symlet-wavelet'));
  }

  static isBipolar() {
    return true;
  }

  /**
   * Get the analytical min/max range of this function.
   * Symlet wavelets are normalized to [-1, 1] in precomputed samples.
   * @returns {{min: number, max: number}}
   */
  getRange() {
    const absAmp = Math.abs(this.params.amplitude);
    return { min: -absAmp, max: absAmp };
  }

  static isAsymmetricWidth() {
    return true;  // Symlets have compact asymmetric support
  }

  static getParameterMetadata() {
    return [
      ...waveletShapeControls(),
      {
        name: 'order',
        label: 'N',
        type: 'integer',
        default: 2,
        min: 2,
        max: 10,
        step: 1,
        unit: ''
      }
    ];
  }

  /**
   * Get the low-pass filter coefficients for Symlet wavelet of given order.
   * Based on the PyWavelets reconstruction low-pass coefficients (rec_lo).
   * @param {number} order - Wavelet order (N in symN), 2-10
   * @returns {number[]} - Filter coefficients
   */
  static getFilterCoefficients(order) {
    const coefficients = {
      // These sym2 values agree with db2 to rounding precision. They differ
      // from the PyWavelets 1.8.0 sym2 table by less than 3.4 × 10⁻¹³.
      2: [0.4829629131445341, 0.8365163037378079, 0.2241438680420134, -0.12940952255126034],
      // sym3 (6 coefficients)
      3: [0.3326705529509569, 0.8068915093133388, 0.4598775021193313, -0.13501102001039084, -0.08544127388224149, 0.035226291882100656],
      // sym4 (8 coefficients)
      4: [0.0322231006040427, -0.012603967262037833, -0.09921954357684722, 0.29785779560527736, 0.8037387518059161, 0.49761866763201545, -0.02963552764599851, -0.07576571478927333],
      // sym5 (10 coefficients)
      5: [0.019538882735286728, -0.021101834024758855, -0.17532808990845047, 0.01660210576452232, 0.6339789634582119, 0.7234076904024206, 0.1993975339773936, -0.039134249302383094, 0.029519490925774643, 0.027333068345077982],
      // sym6 (12 coefficients)
      6: [-0.007800708325034148, 0.0017677118642428036, 0.04472490177066578, -0.021060292512300564, -0.07263752278646252, 0.3379294217276218, 0.787641141030194, 0.4910559419267466, -0.048311742585633, -0.11799011114819057, 0.0034907120842174702, 0.015404109327027373],
      // sym7 (14 coefficients)
      7: [0.010268176708511255, 0.004010244871533663, -0.10780823770381774, -0.14004724044296152, 0.2886296317515146, 0.767764317003164, 0.5361019170917628, 0.017441255086855827, -0.049552834937127255, 0.0678926935013727, 0.03051551316596357, -0.01263630340325193, -0.0010473848886829163, 0.002681814568257878],
      // sym8 (16 coefficients)
      8: [0.0018899503327594609, -0.0003029205147213668, -0.01495225833704823, 0.003808752013890615, 0.049137179673607506, -0.027219029917056003, -0.05194583810770904, 0.3644418948353314, 0.7771857517005235, 0.4813596512583722, -0.061273359067658524, -0.1432942383508097, 0.007607487324917605, 0.03169508781149298, -0.0005421323317911481, -0.0033824159510061256],
      // sym9 (18 coefficients)
      9: [0.0010694900329086053, -0.0004731544986800831, -0.010264064027633142, 0.008859267493400484, 0.06207778930288603, -0.018233770779395985, -0.19155083129728512, 0.035272488035271894, 0.6173384491409358, 0.717897082764412, 0.238760914607303, -0.05456895843083407, 0.0005834627461258068, 0.03022487885827568, -0.01152821020767923, -0.013271967781817119, 0.0006197808889855868, 0.0014009155259146807],
      // sym10 (20 coefficients)
      10: [-0.0004593294210046588, 5.7036083618494284e-05, 0.004593173585311828, -0.0008043589320165449, -0.02035493981231129, 0.005764912033581909, 0.04999497207737669, -0.0319900568824278, -0.03553674047381755, 0.38382676106708546, 0.7695100370211071, 0.47169066693843925, -0.07088053578324385, -0.15949427888491757, 0.011609893903711381, 0.0459272392310922, -0.0014653825813050513, -0.008641299277022422, 9.563267072289475e-05, 0.0007701598091144901]
    };

    return coefficients[compactWaveletOrder(order, 2)];
  }

  // Cache for computed wavelet samples
  static _waveletCache = new Map();

  /**
   * Compute wavelet samples using cascade algorithm (same approach as Daubechies).
   * @param {number} order - Wavelet order (2-10)
   * @returns {{samples: Float64Array, support: number[]}}
   */
  static getWaveletSamples(order) {
    const validatedOrder = compactWaveletOrder(order, 2);

    if (SymletWaveletFunctionTerm1D._waveletCache.has(validatedOrder)) {
      return SymletWaveletFunctionTerm1D._waveletCache.get(validatedOrder);
    }

    const result = compactWaveletSamples(SymletWaveletFunctionTerm1D.getFilterCoefficients(validatedOrder));
    SymletWaveletFunctionTerm1D._waveletCache.set(validatedOrder, result);
    return result;
  }

  generate(indices) {
    const { amplitude, center, width, order } = this.params;
    const validatedOrder = compactWaveletOrder(order, 2);

    const { samples, support } = SymletWaveletFunctionTerm1D.getWaveletSamples(validatedOrder);
    const supportLength = support[1] - support[0];
    const numSamples = samples.length - 1;

    return indices.map(x => {
      const t = (x - center) / width;
      const normalizedT = t + supportLength / 2;

      if (normalizedT < 0 || normalizedT > supportLength) {
        return 0;
      }

      const sampleIdx = (normalizedT / supportLength) * numSamples;
      const idx0 = Math.floor(sampleIdx);
      const idx1 = Math.min(idx0 + 1, numSamples);

      if (idx0 < 0 || idx1 > numSamples) {
        return 0;
      }

      const frac = sampleIdx - idx0;
      const value = samples[idx0] * (1 - frac) + samples[idx1] * frac;

      return amplitude * value;
    });
  }

  /**
   * Generate into a pre-allocated buffer
   * @param {number[]} indices - Array of x-values
   * @param {Float64Array} outputBuffer - Pre-allocated output buffer
   * @returns {Float64Array} - The filled output buffer
   */
  generateInto(indices, outputBuffer) {
    const { amplitude, center, width, order } = this.params;
    const validatedOrder = compactWaveletOrder(order, 2);

    const { samples, support } = SymletWaveletFunctionTerm1D.getWaveletSamples(validatedOrder);
    const supportLength = support[1] - support[0];
    const numSamples = samples.length - 1;
    const halfSupport = supportLength / 2;
    const scale = numSamples / supportLength;

    for (let i = 0; i < indices.length; i++) {
      const t = (indices[i] - center) / width;
      const normalizedT = t + halfSupport;

      if (normalizedT < 0 || normalizedT > supportLength) {
        outputBuffer[i] = 0;
        continue;
      }

      const sampleIdx = normalizedT * scale;
      const idx0 = Math.floor(sampleIdx);
      const idx1 = Math.min(idx0 + 1, numSamples);

      if (idx0 < 0 || idx1 > numSamples) {
        outputBuffer[i] = 0;
        continue;
      }

      const frac = sampleIdx - idx0;
      const value = samples[idx0] * (1 - frac) + samples[idx1] * frac;

      outputBuffer[i] = amplitude * value;
    }
    return outputBuffer;
  }

  getEquation(variables = ['x']) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];

    let eq = '';
    if (amplitude !== 1.0) {
      eq += `${fmt(amplitude)} × `;
    }
    eq += `sym${compactWaveletOrder(order, 2)}[`;

    if (center === 0 && width === 1) {
      eq += x;
    } else if (center === 0) {
      eq += `${x} / ${fmt(width)}`;
    } else if (width === 1) {
      eq += `${fmtWithOffset(x, center, fmt)}`;
    } else {
      eq += `(${fmtWithOffset(x, center, fmt)}) / ${fmt(width)}`;
    }
    eq += ']';

    return eq;
  }

  getLatexEquation(variables = ['x'], { formatNumber = fmtCompactLatex } = {}) {
    const { amplitude, center, width, order } = this.params;
    const x = variables[0];
    const fmt = formatNumber;

    let latex = '';
    if (amplitude !== 1.0) {
      latex += amplitude === -1.0 ? '-' : `${fmt(amplitude)} \\cdot `;
    }

    latex += `\\psi_{\\text{sym}${compactWaveletOrder(order, 2)}}\\left(`;

    if (center === 0 && width === 1) {
      latex += x;
    } else if (center === 0) {
      latex += `\\frac{${x}}{${fmt(width)}}`;
    } else if (width === 1) {
      latex += `${fmtWithOffset(x, center, fmt)}`;
    } else {
      latex += `\\frac{${fmtWithOffset(x, center, fmt)}}{${fmt(width)}}`;
    }
    latex += '\\right)';

    return latex;
  }

  getDisplayName() {
    const order = this.params.order ?? 2;
    return `Symlet sym${compactWaveletOrder(order, 2)} Wavelet`;
  }

  static fromJSON(json) {
    return new SymletWaveletFunctionTerm1D(json.params);
  }
}
