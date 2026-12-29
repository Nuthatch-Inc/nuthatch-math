export const DEFAULT_FOURIER_TYPE = 'csft';

export const FOURIER_TYPES = Object.freeze({
  csfs: Object.freeze({
    id: 'csfs',
    label: 'CSFS',
    name: 'Continuous Signal Fourier Series',
    input: Object.freeze({ continuity: 'continuous', periodicity: 'periodic' }),
    // A harmonic index runs over all integers. Only the sampled series
    // (DSFS) repeats its coefficients modulo a discrete period.
    spectrum: Object.freeze({ continuity: 'discrete', periodicity: 'aperiodic' }),
  }),
  csft: Object.freeze({
    id: 'csft',
    label: 'CSFT',
    name: 'Continuous Signal Fourier Transform',
    input: Object.freeze({ continuity: 'continuous', periodicity: 'aperiodic' }),
    spectrum: Object.freeze({ continuity: 'continuous', periodicity: 'aperiodic' }),
  }),
  dsfs: Object.freeze({
    id: 'dsfs',
    label: 'DSFS',
    name: 'Discrete Signal Fourier Series',
    input: Object.freeze({ continuity: 'discrete', periodicity: 'periodic' }),
    spectrum: Object.freeze({ continuity: 'discrete', periodicity: 'periodic' }),
  }),
  dsft: Object.freeze({
    id: 'dsft',
    label: 'DSFT',
    name: 'Discrete Signal Fourier Transform',
    input: Object.freeze({ continuity: 'discrete', periodicity: 'aperiodic' }),
    spectrum: Object.freeze({ continuity: 'continuous', periodicity: 'periodic' }),
  }),
});

export const FOURIER_TYPE_OPTIONS = Object.freeze(
  Object.values(FOURIER_TYPES).map(({ id, label, name }) => Object.freeze({
    value: id,
    label,
    name,
  })),
);

export function normalizeFourierType(type) {
  return typeof type === 'string' && Object.hasOwn(FOURIER_TYPES, type) ? type : DEFAULT_FOURIER_TYPE;
}

export function getFourierTypeDefinition(type) {
  return FOURIER_TYPES[normalizeFourierType(type)];
}

export function getFourierDomainDefinition(type, domain) {
  const definition = getFourierTypeDefinition(type);
  if (domain !== 'input' && domain !== 'spectrum') {
    throw new Error(`Unknown Fourier display domain: ${domain}`);
  }
  return definition[domain];
}

export function resolveFourierPlotStyle({
  type,
  domain,
  preferredContinuousStyle = 'line',
  isDelta = false,
}) {
  const definition = getFourierDomainDefinition(type, domain);
  if (definition.continuity === 'discrete') return 'stem';
  if (domain === 'input' && isDelta) return 'delta';
  return preferredContinuousStyle === 'area' ? 'area' : 'line';
}

export function getFourierPlotConstraint(type, domain) {
  return getFourierDomainDefinition(type, domain).continuity;
}

export function rememberContinuousPlotStyles(plotStyles = {}, previous = {}) {
  const next = { ...previous };
  for (const key of ['real', 'imag', 'mag', 'phase']) {
    const style = plotStyles[key];
    if (style === 'line' || style === 'area') next[key] = style;
    else if (!next[key]) next[key] = 'line';
  }
  return next;
}

export function applyFourierTypePlotPreset({
  type,
  domain,
  plotStyles = {},
  continuousPlotStyles = {},
}) {
  const continuity = getFourierPlotConstraint(type, domain);
  const next = { ...plotStyles };
  for (const key of ['real', 'imag', 'mag', 'phase']) {
    next[key] = continuity === 'discrete'
      ? 'stem'
      : continuousPlotStyles[key] || (plotStyles[key] === 'area' ? 'area' : 'line');
  }
  return next;
}
