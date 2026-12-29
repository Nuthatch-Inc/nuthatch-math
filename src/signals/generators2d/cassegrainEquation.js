import { fmtExactLatex, fmtWithOffset } from '../equationFormatting.js';
export function cassegrainEquation(p, variables=['x','y'], latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const x=fmtWithOffset(variables[0]??'x',p.centerX,f), y=fmtWithOffset(variables[1]??'y',p.centerY,f);
  const a=f(p.amplitude), outer=f(p.width), inner=f(p.width2);
  if(!latex)return `${a} * (CYL(r / ${outer})${p.width2>0?` - CYL(r / ${inner})`:''}); r = hypot(${x}, ${y}); CYL(u) = 1 for u < 1/2, 1/2 at u = 1/2, 0 otherwise`;
  return `\\begin{gathered}${a}\\left[\\operatorname{CYL}\\left(\\frac{r}{${outer}}\\right)${p.width2>0?`-\\operatorname{CYL}\\left(\\frac{r}{${inner}}\\right)`:''}\\right]\\\\r=\\sqrt{(${x})^2+(${y})^2},\\quad\\operatorname{CYL}(u)=\\begin{cases}1&0\\le u<\\tfrac12\\\\\\tfrac12&u=\\tfrac12\\\\0&u>\\tfrac12\\end{cases}\\end{gathered}`;
}
