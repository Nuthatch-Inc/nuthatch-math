// Shared by the 1D generator and the polar GPU uniform packer. Older documents
// omit convention and retain the normalized definition they were authored with.
export function sincParameters(params = {}, defaultWidth = 16) {
  const result = {
    amplitude: params.amplitude ?? 1,
    center: params.center ?? 0,
    width: params.width ?? defaultWidth,
    convention: params.convention ?? 'normalized',
  };
  if (!Number.isFinite(result.amplitude) || !Number.isFinite(result.center)) {
    throw new RangeError('Sinc-family amplitude and center must be finite numbers.');
  }
  if (!Number.isFinite(result.width) || result.width === 0) {
    throw new RangeError('Sinc-family width must be finite and nonzero.');
  }
  if (result.convention !== 'normalized' && result.convention !== 'unnormalized') {
    throw new RangeError('Sinc convention must be normalized or unnormalized.');
  }
  return result;
}

// The shared preference changes the argument scale, never the peak amplitude.
// Keep this marker on metadata so both editors and new-term creation agree.
export function sincFormMetadata(kind = 'sinc') {
  const bessel = kind === 'besinc';
  const squared = kind === 'sinc-squared';
  const formula = argument => bessel ? `2J₁(${argument})/(${argument})`
    : squared ? `[sin(${argument})/(${argument})]²` : `sin(${argument})/(${argument})`;
  return {
    name: 'convention', displayName: 'Form', label: '\\text{Form}',
    type: 'enum', default: 'normalized', stickyPreference: 'sinc-convention',
    options: [
      { value: 'normalized', label: `Normalized — ${formula('πu')}` },
      { value: 'unnormalized', label: `Unnormalized — ${formula('u')}` },
    ],
    description: 'Choose whether the argument includes π. Both forms have unit value at the origin before amplitude scaling. Remembered for newly created sinc-family functions.',
  };
}
