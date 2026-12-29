// A native complex generator always owns both channels. Some noise
// generators also have a two-channel mode in a complex expression.
export function generatorChannelMode(Term, isImaginary) {
  const complex = Term?.isComplex?.() === true ||
    (isImaginary == null && !Term?.preservesScalarPlacement &&
      typeof Term?.prototype.generateComplex === 'function');
  return complex ? 'complex' : isImaginary === true ? 'imaginary' : 'real';
}

// The caller supplies zeroed, separate channels and the sample coordinates.
export function writeTermChannels(term, mode, indices, real, imag, samplingDomain) {
  if (mode === 'complex') {
    term.generateComplexInto(indices, real, imag, samplingDomain);
  } else if (mode === 'imaginary' && typeof term.generateImaginaryContributionInto === 'function') {
    term.generateImaginaryContributionInto(indices, imag, samplingDomain);
  } else {
    term.generateInto(indices, mode === 'imaginary' ? imag : real, samplingDomain);
  }
}
