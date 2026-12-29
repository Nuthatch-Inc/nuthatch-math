export const derivativeStencils = [
  { value: 'central', label: 'Central first' },
  { value: 'forward', label: 'Forward first' },
  { value: 'backward', label: 'Backward first' },
  { value: 'second', label: 'Central second' },
];

// D₂ is a nearest-neighbor second difference. Squaring the central first
// difference would instead couple samples two places apart.
export function derivativeSymbol(stencil = 'central', boundary = '') {
  const mark = { central: '', forward: '+', backward: '-', second: '2' }[stencil];
  const script = [mark, boundary].filter(Boolean).join(',');
  return script ? `D_{${script}}` : 'D';
}

export function gradientSymbol(mode) {
  if (mode === 'x') return 'D_x';
  if (mode === 'y') return 'D_y';
  return 'D_{\\mathrm{mag}}';
}

export function calculusParameterError(id, params = {}, dimensions = 1) {
  if (id === 'derivative' && dimensions === 2) {
    return params.mode === undefined || ['magnitude', 'x', 'y'].includes(params.mode) ? null : 'Gradient mode must be magnitude, x or y';
  }
  if (id === 'derivative' && params.stencil !== undefined &&
      !derivativeStencils.some(option => option.value === params.stencil)) {
    return 'Choose a central, forward, backward or second difference.';
  }
  const key = id === 'derivative' || id === 'delta-of-function' ? 'circular' : id === 'integral' ? 'normalize' : 'analytic';
  return params[key] === undefined || typeof params[key] === 'boolean' ? null : `${key} must be a boolean`;
}

export function validateCalculusParameters(id, params, dimensions = 1) {
  const error = calculusParameterError(id, params, dimensions);
  if (error) throw new RangeError(error);
}

function integralFactor(normalize, dimensions, latex) {
  if (!normalize) return '';
  if (!latex) return dimensions === 2 ? '1/(Nx*Ny) × ' : '1/N × ';
  return `\\frac{1}{${dimensions === 2 ? 'N_x N_y' : 'N'}}`;
}

export function integralSymbol(normalize, dimensions = 1, latex = true) {
  const name = dimensions === 2 ? 'SAT' : 'cumsum';
  return integralFactor(normalize, dimensions, latex) + (latex ? `\\operatorname{${name}}` : name);
}

export function integralLessonDefinition(params = {}, dimensions = 1) {
  if (dimensions === 2) {
    // Display the two prefix scans separately so each complete sum fits
    // in the narrow operation panel, including the normalized result.
    const lines = [
      'R_{x,j}=\\sum\\limits_{i=0}^x f_{i,j}',
      (params.normalize ? 'S' : 'F') + '_{x,y}=\\sum\\limits_{j=0}^y R_{x,j}',
    ];
    if (params.normalize) lines.push('F_{x,y}=\\frac{S_{x,y}}{N_x N_y}');
    return '\\begin{gathered}' + lines.join('\\\\') + '\\end{gathered}';
  }
  return 'F[n] = ' + integralFactor(params.normalize, 1, true) + '\\sum_{k=0}^{n} f[k]';
}

export function hilbertLessonDefinition(params = {}, dimensions = 1) {
  if (params.analytic) {
    const transform = calculusEquation('hilbert', 'f', {}, dimensions);
    return `f_a = f + \\imagunit ${transform}`;
  }
  return dimensions === 2
    ? '\\hat H_2 f = \\mathcal F_2^{-1}\\{-\\imagunit s(u,v)\\mathcal F_2\\{f\\}\\}'
    : '\\mathcal F\\{\\hat H f\\}[k] = -\\imagunit s[k]F[k]';
}

/** Sampled operators, not claims of exact continuous differentiation/integration. */
export function calculusEquation(id, operand, params = {}, dimensions = 1, latex = true) {
  const grouped = latex ? `\\left\\{${operand}\\right\\}` : `(${operand})`;
  if (id === 'delta-of-function') {
    const boundary = params.circular ? 'circular' : 'open';
    if (!latex) return 'delta_' + boundary + grouped;
    return '\\delta_{\\mathrm{' + boundary + '}}\\left(' + operand + '\\right)';
  }
  if (id === 'fftshift') return (latex ? '\\operatorname{fftshift}' : 'fftshift') + grouped;
  if (id === 'derivative') {
    if (dimensions === 1) {
      const boundary = params.circular === false ? 'open' : 'circular';
      if (latex) return derivativeSymbol(params.stencil, `\\mathrm{${boundary}}`) + grouped;
      const prefix = params.stencil && params.stencil !== 'central' ? `D_${params.stencil}` : 'D';
      return `${prefix}_${boundary}${grouped}`;
    }
    const mode = params.mode ?? 'magnitude';
    if (mode !== 'magnitude') return `D_${mode}${grouped}`;
    return latex ? `\\sqrt{\\left|D_x${grouped}\\right|^2+\\left|D_y${grouped}\\right|^2}` : `sqrt(|D_x${grouped}|²+|D_y${grouped}|²)`;
  }
  if (id === 'integral') return integralSymbol(params.normalize, dimensions, latex) + grouped;
  if (id === 'hilbert') {
    const h = (latex ? '\\hat H' : 'H') + (dimensions === 2 ? '_2' : '') + grouped;
    return params.analytic ? (latex ? `\\left(${operand}\\right)+\\imagunit ${h}` : `(${operand})+{{imaginaryUnit}}×${h}`) : h;
  }
  return null;
}
