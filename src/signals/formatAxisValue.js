/** Compact labels with enough precision to distinguish values in this view. */
export function formatAxisValue(value, range = null, unit = 1) {
  if (!Number.isFinite(value)) return '';
  const magnitude = Math.abs(value), span = Math.abs(range);
  const finiteSpan = span > 0 && Number.isFinite(span);
  // Suppress only roundoff near zero, relative to the displayed interval.
  if (magnitude === 0 || (finiteSpan && magnitude / span < 1e-12)) return '0';
  const digits = finiteSpan
    ? Math.min(17, Math.max(3, 3 + Math.ceil(Math.log10(magnitude) - Math.log10(span))))
    : 3;
  if (unit !== 1) {
    // A padded tick may exceed Number.MAX_VALUE or lie between two subnormals.
    // Keep its decimal exponent separate instead of rounding the product first.
    const [coefficient, exponent] = unit.toExponential(16).split('e');
    const [mantissa, shift] = (value * Number(coefficient)).toExponential(digits - 1).split('e');
    const power = Number(exponent) + Number(shift);
    return `${Number(mantissa)}e${power >= 0 ? '+' : ''}${power}`;
  }
  const rounded = Number(value.toPrecision(digits));
  // Rounding the largest finite doubles to a few digits can overflow.
  const displayed = Number.isFinite(rounded) ? rounded : value;
  return magnitude < 1e-3 || magnitude >= 1e5 ? displayed.toExponential() : String(displayed);
}
