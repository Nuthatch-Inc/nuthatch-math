function channelExpression(operand, component, latex) {
  if (component === 'real' || component === 'imaginary') {
    const op = component === 'real' ? 'Re' : 'Im';
    return latex ? `\\operatorname{${op}}\\!\\left(${operand}\\right)` : `${op}(${operand})`;
  }
  const magnitude = latex ? `\\left|${operand}\\right|` : `|${operand}|`;
  return component === 'intensity' ? magnitude + '^2' : magnitude;
}

export function radialAverageEquation(operand, params = {}, latex = true) {
  const input = channelExpression(operand, params.component, latex);
  const indexed = params.about === 'origin';
  return latex
    ? `\\operatorname{AnnMean}_{w=1,\\,\\mathrm{${indexed ? 'periodic' : 'geom'}}}\\!\\left[${input}\\right]`
    : `AnnularMean(${input}; width=1 grid step, ${indexed ? 'indexed origin (circular)' : 'geometric center'})`;
}

export function radialAverageDefinition(params = {}) {
  const input = params.component === 'real' || params.component === 'imaginary'
    ? channelExpression('f(q)', params.component, true) : params.component === 'intensity' ? '|f(q)|^2' : '|f(q)|';
  const ring = params.about === 'origin' ? 'B^{\\mathrm{periodic}}_{b(x,y)}' : 'B^{\\mathrm{geom}}_{b(x,y)}';
  return `f_{\\mathrm{rad}}(x,y)=\\frac{1}{|${ring}|}\\sum_{q\\in ${ring}}${input}`;
}
