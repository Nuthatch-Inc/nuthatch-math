import { UNSET_CLIP_MIN, UNSET_CLIP_MAX } from './clipBounds.js';
import { clipHalfRange } from './softClip.js';
import { fmtExactLatex } from '../equationFormatting.js';

/** Handbook-defined componentwise transfer; actual finite defaults are explicit. */
export function clipEquation(operand, params = {}, latex = true, formatNumber = fmtExactLatex) {
  const a = params.a ?? UNSET_CLIP_MIN, b = params.b ?? UNSET_CLIP_MAX;
  const name = params.soft ? 'softclip' : 'clip';
  return latex
    ? `\\operatorname{${name}}\\left(${operand}; ${formatNumber(a)}, ${formatNumber(b)}\\right)`
    : `${name}(${operand}; ${a}, ${b})`;
}

/** The parameter panel shows the scalar transfer applied to each component. */
export const clipLessonDefinition = {
  mathDefinition: '\\text{clip}(f, a, b) = \\max(a, \\min(b, f))',
  complexNote: 'Apply T to the real and imaginary parts separately.',
  getComplexNote({ soft, a, b } = {}) {
    if (!soft || (a == null) === (b == null)) return null;
    const blank = a == null ? 'Minimum is −10³⁸' : 'Maximum is 10³⁸';
    return `Soft uses the midpoint of both bounds for each component. A blank ${blank}.`;
  },
  getMathDefinition(params = {}) {
    const a = params.a ?? UNSET_CLIP_MIN, b = params.b ?? UNSET_CLIP_MAX;
    if (a === b) return 'T(v)=a=b';
    if (!params.soft || clipHalfRange(a, b) === 0) return 'T(v)=\\max(a,\\min(b,v))';
    return String.raw`\begin{gathered}T(v)=c+r\tanh\!\left(\frac{v-c}{r}\right)\\c=\frac{a+b}{2},\quad r=\frac{b-a}{2}\end{gathered}`;
  },
};
