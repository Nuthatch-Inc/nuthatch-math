export const HOLOGRAM_CELL_SIZE = 8;
export const DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE = 1024;
export const HOLOGRAM_MAX_OUTPUT_OPTIONS = [256, 512, 1024];

export function hologramParameters(params = {}, phaseDetour = false) {
  // The shipped Max Output select stored these three literal strings. Resolve
  // them once into the canonical numeric model; do not coerce arbitrary text.
  const rawSize = params.maxOutputSize ?? DEFAULT_HOLOGRAM_MAX_OUTPUT_SIZE;
  const maxOutputSize = HOLOGRAM_MAX_OUTPUT_OPTIONS.find(size => size === rawSize || String(size) === rawSize);
  const p = {
    errorDiffusion: params.errorDiffusion ?? false,
    widerApertures: params.widerApertures ?? false,
    maxOutputSize,
    ...(phaseDetour ? { randomPhase: params.randomPhase ?? false } : {}),
  };
  for (const key of ['errorDiffusion','widerApertures',...(phaseDetour ? ['randomPhase'] : [])]) {
    if (typeof p[key] !== 'boolean') throw new RangeError(`${key} must be a boolean`);
  }
  if (!HOLOGRAM_MAX_OUTPUT_OPTIONS.includes(p.maxOutputSize)) {
    throw new RangeError('Max Output must be 256, 512, or 1024');
  }
  return p;
}

export function validateHologramDimensions(cols, rows) {
  if (!Number.isSafeInteger(cols) || !Number.isSafeInteger(rows) || cols < 1 || rows < 1 || cols * rows > 2 ** 24) {
    throw new RangeError('Hologram input requires positive integer dimensions and at most 16,777,216 samples');
  }
}

export function hologramEquation(operand, params = {}, phaseDetour = false, latex = true, randomPhaseSymbol = '\\phi') {
  const p = hologramParameters(params, phaseDetour), width = p.widerApertures ? 3 : 1;
  if (!latex) {
    const resized = `ResizeStrongest(${phaseDetour ? `Re(${operand})` : operand}; maxInput=${p.maxOutputSize / 8})`;
    const input = phaseDetour ? `FFT(${resized}${p.randomPhase ? ' exp({{imaginaryUnit}} randomPhase)' : ''})` : resized;
    return `Holo(${input}; diffusion=${p.errorDiffusion ? 'on' : 'off'}, width=${width})`;
  }
  const resized = `R_{${p.maxOutputSize}}\\!\\left[${phaseDetour ? `\\operatorname{Re}\\!\\left(${operand}\\right)` : operand}\\right]`;
  const input = phaseDetour ? `\\mathcal{F}\\!\\left\\{${resized}${p.randomPhase ? `e^{\\imagunit ${randomPhaseSymbol}}` : ''}\\right\\}` : resized;
  return `H_{d=${Number(p.errorDiffusion)},\\,w=${width}}\\!\\left[${input}\\right]${p.randomPhase ? `,\\quad ${randomPhaseSymbol}\\sim\\mathcal{U}[0,2\\pi)` : ''}`;
}
