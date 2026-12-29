export const MICROPHONE_ALIGNMENT_EXPERIMENTS = Object.freeze({
  baseline: Object.freeze({ acquire: 0.70, retain: 0.50 }),
  relaxed: Object.freeze({ acquire: 0.55, retain: 0.35 }),
});

export const MICROPHONE_FILTER_DEFAULTS = Object.freeze({
  averagingMode: 'off', alignment: true, alignmentMs: 100, horizontalDrift: false,
  alignmentExperiment: 'relaxed',
  smoothAlignmentTransitions: true,
  adaptiveStrength: 50, adaptationMode: 'automatic',
  energy: true, energyMs: 60, energyFastAttack: true, persistence: false, persistenceMs: 300,
  slew: false, riseMs: 500, fallMs: 500, contrast: false, contrastPercent: 75,
});
// Validate only when configuration changes, before values cross into the audio
// worker. Capture owns an immutable copy; the per-frame path allocates none.
export function microphoneFilterSettings(settings = {}) {
  const result = Object.fromEntries(Object.entries(MICROPHONE_FILTER_DEFAULTS)
    .map(([key, value]) => [key, settings[key] === undefined ? value : settings[key]]));
  for (const key of ['alignment', 'horizontalDrift', 'smoothAlignmentTransitions',
    'energy', 'energyFastAttack', 'persistence', 'slew', 'contrast']) {
    if (typeof result[key] !== 'boolean') throw new RangeError(`${key} must be a boolean`);
  }
  for (const [key, max] of [['alignmentMs', 100], ['adaptiveStrength', 100],
    ['energyMs', 2000], ['persistenceMs', 2000], ['riseMs', 2000],
    ['fallMs', 2000], ['contrastPercent', 100]]) {
    if (!Number.isFinite(result[key]) || result[key] < 0 || result[key] > max) throw new RangeError(`${key} must be a finite number from 0 through ${max}`);
  }
  if (!['off', 'exponential', 'adaptive'].includes(result.averagingMode)) throw new RangeError('Unknown microphone averaging mode');
  if (!['off', 'manual', 'automatic'].includes(result.adaptationMode)) throw new RangeError('Unknown microphone adaptation mode');
  if (!Object.hasOwn(MICROPHONE_ALIGNMENT_EXPERIMENTS, result.alignmentExperiment)) throw new RangeError('Unknown microphone alignment experiment');
  return Object.freeze(result);
}

export function validateMicrophoneSmoothing(smoothingMs) {
  if (!Number.isFinite(smoothingMs) || smoothingMs < 0 || smoothingMs > 2000) throw new RangeError('Microphone smoothing must be 0-2000 ms.');
  return smoothingMs;
}

export function microphoneEnergyAttackMs(settings) {
  return settings.energyFastAttack ? Math.min(20, settings.energyMs) : settings.energyMs;
}
export function hasLightFilters(settings) {
  return !!settings && (settings.persistence || settings.slew || settings.contrast);
}
