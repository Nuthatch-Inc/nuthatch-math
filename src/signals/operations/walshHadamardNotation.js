// The two symmetric kernels are their own inverses only with matching order.
export function walshHadamardSymbol(params = {}) {
  const suffix = params.order === 'hadamard' ? 'h' : 's';
  return `\\mathrm{WHT}_{\\mathrm{${suffix}}}`;
}

export function walshHadamardEquation(operand, params = {}) {
  return `${walshHadamardSymbol(params)}\\!\\left(${operand}\\right)`;
}
