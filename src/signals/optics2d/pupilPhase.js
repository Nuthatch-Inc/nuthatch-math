/** Optical path difference and wavelength use the same length unit. A full
 * wavelength adds one turn. Reduce before division/multiplication to avoid
 * overflowing otherwise finite OPDs. The caller validates finite inputs and
 * positive wavelength once per map. Sub-wavelength detail already lost in the
 * input's floating-point representation cannot be recovered here.
 */
export function pupilPhase(opd, wavelength) {
  return 2 * Math.PI * ((opd % wavelength) / wavelength);
}

export function pupilWavelengthError(wavelength) {
  return Number.isFinite(wavelength) && wavelength > 0 ? null : 'Pupil wavelength must be positive and finite';
}
