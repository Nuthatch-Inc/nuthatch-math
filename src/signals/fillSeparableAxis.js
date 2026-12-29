import { getTermChannelMode } from './termChannelSemantics.js';

// A model instance and a serialized editor component have the same channel
// semantics. Scalar placement belongs to the definition, not its parameters.
export function fillSeparableAxis(term, isImaginary, indices, complex, real, imag, domain) {
  const mode = getTermChannelMode(term.constructor, term.params, isImaginary);
  const both = complex && mode === 'complex';
  if (both) {
    if (typeof term.generateComplexInto === 'function') term.generateComplexInto(indices, real, imag, domain);
    else {
      const data = term.generateComplex(indices, domain);
      real.set(data.real);
      imag.set(data.imag);
    }
  } else {
    const imaginary = complex && mode === 'imaginary';
    if (imaginary && typeof term.generateImaginaryContributionInto === 'function') {
      term.generateImaginaryContributionInto(indices, imag, domain);
    } else term.generateInto(indices, imaginary ? imag : real, domain);
    if (complex) (imaginary ? real : imag).fill(0);
  }
  return both || (complex && mode === 'imaginary');
}
