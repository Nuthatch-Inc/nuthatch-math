// Shared mathematical choice for SNAPHU callers; preferences belong at the UI
// boundary, so saved operations never depend on another window's display choice.
export const DEFAULT_PHASE_UNWRAP_METHOD = 'initialization';
export const PHASE_UNWRAP_METHODS = Object.freeze([
  { value: 'initialization', label: 'Quick unwrap' },
  { value: 'full', label: 'Full optimization' },
]);

// The WebAssembly adapter's numeric ABI stays separate from document
// strings. Changing a menu's order must never select a different model.
export const COST_SMOOTH = 0;
export const COST_DEFO = 1;
export const COST_TOPO = 2;
export const DEFAULT_PHASE_UNWRAP_COST = 'smooth';
export const PHASE_UNWRAP_COSTS = Object.freeze([
  { value: DEFAULT_PHASE_UNWRAP_COST, label: 'Smooth' },
  { value: 'deformation', label: 'Deformation' },
  { value: 'topography', label: 'Topography' },
]);

// A single row or column uses Itoh and never calls the spatial model.
export function topographyGridTooSmall(rows, cols) {
  return rows > 1 && cols > 1 && Math.min(rows, cols) < 6;
}

export function phaseUnwrapCostMode(value) {
  switch (value) {
    case 'smooth': return COST_SMOOTH;
    case 'deformation': return COST_DEFO;
    case 'topography': return COST_TOPO;
    default: throw new RangeError('Unknown phase-unwrapping cost model.');
  }
}

export function validatePhaseUnwrapMethod(method) {
  if (!PHASE_UNWRAP_METHODS.some(option => option.value === method)) {
    throw new RangeError('Unknown phase-unwrapping method.');
  }
  return method;
}

// Validate the original precision before texture or WASM staging. Even a
// small overshoot above 1 can become exactly 1 when converted to Float32.
export function coherenceInputError(coherence, rows, cols) {
  if (rows < 2 || cols < 2 || coherence?.length !== rows * cols) {
    return 'Coherence must match a phase grid of at least 2 rows and 2 columns.';
  }
  for (let i = 0; i < coherence.length; i++) {
    const rho = coherence[i];
    if (!Number.isFinite(rho) || rho < 0 || rho > 1) {
      return 'Coherence must contain only finite values from 0 to 1.';
    }
  }
  return null;
}
