/** Physical Gabor parameters shared by the model and native GPU upload. */
export function gabor2DParameters(params = {}) {
  const result = {amplitude:params.amplitude??1, centerX:params.centerX??0, centerY:params.centerY??0,
    sigmaX:params.sigmaX??20, sigmaY:params.sigmaY??20, wavelength:params.wavelength??15,
    rotation:params.rotation??0, phase:params.phase??0};
  if(!Object.values(result).every(Number.isFinite) || result.sigmaX<=0 || result.sigmaY<=0 ||
    result.wavelength<=0 || !Number.isFinite(2*Math.PI/result.wavelength)) {
    throw new RangeError('Gabor parameters must be finite, with positive envelope scales and wavelength.');
  }
  return result;
}
