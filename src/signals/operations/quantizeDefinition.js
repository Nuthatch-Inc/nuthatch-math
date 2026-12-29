import { fmtExportLatex } from '../equationFormatting.js';

const modes = {
  nearest: {
    label: 'Nearest',
    description: 'Halfway values round away from zero. With a step of 1, −1.5 rounds to −2.',
  },
  floor: {
    label: 'Down (floor)',
    description: 'Choose the highest level at or below the value. With a step of 1, −1.2 rounds to −2.',
  },
  truncate: {
    label: 'Toward zero (truncate)',
    description: 'Round toward zero. With a step of 1, −1.2 rounds to −1.',
  },
  diffuse: {
    label: 'Error diffusion',
    description: 'Add the error from earlier samples. Halfway values round to the higher level. With a step of 1, an adjusted value of −1.5 rounds to −1.',
  },
};

const wordRanges = [
  { value: 'none', label: 'Unrestricted' },
  { value: 'saturate', label: 'Signed · saturate' },
  { value: 'wrap', label: 'Signed · wrap' },
];
const minBits = 2, maxBits = 24, defaultBits = 8;

// One sign bit and B−1 fractional bits. At 24 bits even the highest
// positive level below one is exactly representable on both backends.
// Feedback dithering keeps its independent, unrestricted level spacing.
export function signedQuantizer({ mode, overflow = 'none', wordLength: bits = defaultBits } = {}) {
  if (mode === 'diffuse' || overflow === 'none') return null;
  const stepSize = 2 ** (1 - bits);
  return { bits, stepSize, max: 1 - stepSize, overflow };
}

export const quantizeMetadata = {
  id: 'quantize', name: 'Quantize', symbol: 'Q', category: 'Nonlinear',
  description: 'Round each component to a grid of levels.',
  mathDefinition: String.raw`Q_b(x)=b\,R(x/b)`,
  getMathDefinition(params = {}) {
    const { mode } = params;
    const word = signedQuantizer(params);
    if (word) {
      const operation = word.overflow === 'saturate'
        ? String.raw`\operatorname{clip}_{[-1,1-b]}(y)`
        : String.raw`y-2\lfloor\tfrac{y+1}{2}\rfloor`;
      return String.raw`\begin{gathered}b=2^{1-${word.bits}}\\y=bR(x/b)\\Q=${operation}\end{gathered}`;
    }
    if (mode !== 'diffuse') return quantizeMetadata.mathDefinition;
    return String.raw`\begin{gathered}v=x+e_{\rm in}\\q=b\lfloor v/b+1/2\rfloor\\e=v-q\end{gathered}`;
  },
  complexNote: 'Real and imaginary components are rounded independently.',
  getComplexNote(params) {
    if (params?.mode === 'diffuse') return 'Each component passes rounding error to later samples.';
    const word = signedQuantizer(params);
    return word ? `${2 ** word.bits} levels per component from −1 to ${word.max} in steps of ${word.stepSize}.`
      : quantizeMetadata.complexNote;
  },
  parameters: [
    { name: 'mode', displayName: 'Rounding', type: 'select', default: 'nearest',
      options: Object.entries(modes).map(([value, option]) => ({ value, ...option })) },
    { name: 'overflow', displayName: 'Range', type: 'select', default: 'none',
      options: wordRanges, visibleWhen: p => p.mode !== 'diffuse' },
    { name: 'stepSize', displayName: 'Step Size', type: 'number', default: 1,
      min: Number.MIN_VALUE, step: .01, visibleWhen: p => !signedQuantizer(p), description: 'Spacing between levels in signal units.' },
    { name: 'wordLength', displayName: 'Word length (bits)', type: 'integer',
      min: minBits, max: maxBits, default: defaultBits, step: 1, visibleWhen: p => !!signedQuantizer(p),
      description: 'One sign bit. The rest are fractional.' },
  ],
};

export function quantizeParameterError({ stepSize = 1, mode = 'nearest', overflow = 'none', wordLength = defaultBits } = {}, gpu = false) {
  if (!Number.isFinite(stepSize) || stepSize <= 0) return 'Quantize requires a positive finite step size.';
  if (gpu && (!Number.isFinite(Math.fround(stepSize)) || Math.fround(stepSize) < 2 ** -126)) {
    return 'Quantize step size must fit the normal GPU floating-point range.';
  }
  if (typeof mode !== 'string' || !Object.hasOwn(modes, mode)) return 'Unknown Quantize rounding mode.';
  if (!wordRanges.some(option => option.value === overflow)) return 'Unknown Quantize range.';
  if (!Number.isInteger(wordLength) || wordLength < minBits || wordLength > maxBits) {
    return 'Word length must be an integer from 2 to 24 bits.';
  }
  return null;
}

export function quantizeParameters(params = {}, gpu = false) {
  const error = quantizeParameterError(params, gpu);
  if (error) throw new RangeError(error);
  const result = { stepSize: params.stepSize ?? 1, mode: params.mode ?? 'nearest' };
  if (params.overflow !== undefined) result.overflow = params.overflow;
  if (params.wordLength !== undefined) result.wordLength = params.wordLength;
  return result;
}

export function quantizeValue(x, step, mode) {
  if (!Number.isFinite(x) || x === 0) return x;
  const q = x / step;
  // A much smaller step cannot affect the representable value. Avoid overflow
  // in the quotient. At the opposite extreme a negative quotient can underflow.
  if (Math.abs(q) >= 2 ** 53) return x;
  // Use the upper level at ties in feedback mode. A half-step left over
  // from rounding a gray sample up cannot turn the next zero negative.
  // A negative carry in (−b/2, 0) produces an ordinary zero level.
  if (mode === 'diffuse') return step * (Math.round(q) + 0);
  // Division can put an emitted level just below its own integer code,
  // or put a neighboring input exactly on that code. Compare the stored
  // product to the input before choosing the direction. No tolerance.
  const magnitude = Math.abs(x);
  const k = Math.round(Math.abs(q));
  let level = k * step;
  // From 2^51 the quotient spacing reaches half a code. A stored
  // product can divide back to a half-integer and round to its neighbor.
  if (k >= 2 ** 51 && (level > magnitude ? k - 1 : k + 1) * step === magnitude) return x;
  if (mode === 'floor' && x < 0) {
    if (level < magnitude) level = (k + 1) * step;
  } else if ((mode === 'floor' || mode === 'truncate') && level > magnitude) {
    level = (k - 1) * step;
  }
  return x < 0 ? -level : level;
}

export function quantizeSymbol(mode = 'nearest', word) {
  if (mode === 'diffuse') return 'Q_{\\mathrm{ED}}';
  const symbol = mode === 'floor' ? 'Q_{\\downarrow}' : mode === 'truncate' ? 'Q_{\\to 0}' : 'Q';
  if (!word) return symbol;
  const rule = word.overflow === 'saturate' ? 'sat' : 'wrap';
  return `${symbol}^{\\mathrm{${rule}},${word.bits}}`;
}

export function quantizeEquation(input, params = {}, latex = true, formatNumber = fmtExportLatex) {
  const { stepSize = 1, mode = 'nearest' } = params;
  const word = signedQuantizer(params);
  if (word) {
    return latex ? `${quantizeSymbol(mode, word)}\\left(${input}\\right)`
      : `Quantize(${input}, ${word.bits}-bit signed fraction, ${mode}, ${word.overflow})`;
  }
  return latex ? `${quantizeSymbol(mode)}\\left(${input},\\,${formatNumber(stepSize)}\\right)`
    : `Quantize(${input}, ${stepSize}, ${mode})`;
}
