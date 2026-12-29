export function coherenceEquation(operand, latex = true) {
  return latex
    ? `\\frac{\\mathcal{F}\\!\\left[\\operatorname{Re}\\!\\left[${operand}\\right]\\right]}{\\sum\\operatorname{Re}\\!\\left[${operand}\\right]}`
    : `Coherence(Re(${operand}))`;
}
