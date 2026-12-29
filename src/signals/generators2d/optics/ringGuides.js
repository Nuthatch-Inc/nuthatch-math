import { getOpticsDefaults } from './opticsParameters.js';

const turn = 2 * Math.PI;

// At the center the zone plate transmits one. Find where cos²(πu/2)
// first reaches the selected threshold, u = r² Δx² / (λ |f|).
function zoneFraction(t) {
  if (t == null) return 1;
  if (!(t > 0 && t < 1)) return NaN; // No central disk with a finite, nonzero edge.
  return t < .5 ? 1 - 2 * Math.asin(Math.sqrt(t)) / Math.PI
    : 2 * Math.asin(Math.sqrt(1 - t)) / Math.PI;
}

// For either direction of the phase sweep, locate the first strictly
// positive radius at which φ₀ − βr² is a multiple of a full turn.
function resonance(p, rate) {
  if (p.reflectance === 0 || p.amplitude === 0 || rate === 0) return NaN;
  const offset = Math.sign(rate) * (p.phaseOffset ?? 0) % turn;
  return offset > 0 ? offset : offset + turn;
}

const rings = {
  'thin-lens': { name: 'focalLength', symbol: 'f', label: 'π phase shift' },
  'zone-plate': { name: 'focalLength', symbol: 'f',
    label: p => p.binaryThreshold == null ? 'First zero' : 'Central edge' },
  'newton-rings': { name: 'radiusOfCurvature', symbol: 'R', label: 'First ring zero' },
  'fabry-perot': { name: 'ringRate', symbol: 'β', label: 'First resonance' },
};

// Ring radius alone cannot determine the sign of a focal length. A
// pointer edit follows the current branch. A field can change branches.
export function opticalRingGuide(type, fields) {
  const ring = rings[type];
  if (!ring) return null;
  const defaults = getOpticsDefaults(type);
  const id = ring.name;
  const field = fields.find(f => f.name === id);
  const isEtalon = type === 'fabry-perot';
  function radiusPerRootMetre(p) {
    const pitch = p.pixelPitch ?? defaults.pixelPitch;
    const wavelength = p.wavelength ?? defaults.wavelength;
    let ratio = 1;
    if (type === 'zone-plate') ratio = zoneFraction(p.binaryThreshold);
    if (type === 'newton-rings') {
      if (p.amplitude === 0) return NaN;
      ratio = 1 / (p.filmIndex ?? defaults.filmIndex);
    }
    return Math.sqrt(wavelength) / pitch * Math.sqrt(ratio);
  }
  return {
    id, paramName: id, label: field.displayName, symbol: ring.symbol,
    radiusLabel: ring.label, orientation: 'width', showUnit: true,
    // Either tangent measures the same radius. Prefer the one in the
    // sampled rectangle when the right tangent falls in padding or beyond.
    symmetric: true, measureOnSignal: true,
    position(p) {
      const value = p[id] ?? field.default;
      return isEtalon ? Math.sqrt(resonance(p, value) / Math.abs(value))
        : radiusPerRootMetre(p) * Math.sqrt(Math.abs(value));
    },
    computeParam(radius, p) {
      // Dragging through the center cannot produce an infinite rate or
      // a zero-length lens. Keep the last accepted value until reentry.
      if (!(radius > 0)) return NaN;
      const value = p[id] ?? field.default;
      const magnitude = isEtalon ? resonance(p, value) / (radius * radius)
        : (radius / radiusPerRootMetre(p)) ** 2;
      return magnitude > 0 ? Math.sign(value) * magnitude : NaN;
    },
  };
}
