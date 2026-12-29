// These expressions keep the imaginary unit symbolic until display.
export function formatComplexRectangularLatex(realLatex, imagLatex, options = {}) {
  const { imagIsNegative = false } = options;
  return `${realLatex} ${imagIsNegative ? '-' : '+'} \\imagunit\\,${imagLatex}`;
}

export function formatComplexPolarLatex(magnitudeLatex, phaseLatex) {
  return `${magnitudeLatex}e^{\\imagunit ${phaseLatex}}`;
}
