"""Generate exact rational approximations, then round the constants for JS and GLSL."""

import argparse
import math
import struct
from fractions import Fraction
from pathlib import Path


def chebyshev(degree):
    """Coefficients of T_degree in ascending powers."""
    previous, current = [1], [0, 1]
    for _ in range(1, degree):
        following = [0] + [2 * c for c in current]
        for k, value in enumerate(previous):
            following[k] -= value
        previous, current = current, following
    return current


def interior(order, center, degree):
    """Interpolate the defining series at the roots of T_(degree+1)."""
    series = [Fraction(0)] * 88
    for k in range(44):
        power = 2 * k + order
        term = Fraction((-1) ** k, 2**power * math.factorial(k) * math.factorial(k + order))
        if center == 0:
            # Remove x^order and the leading constant. Divide by x^2.
            # The new variable u has x^2 = 2 + 2u.
            if k == 0:
                continue
            for j in range(k):
                series[j] += term * 2**(k - 1) * math.comb(k - 1, j)
        else:
            # Here x = center + u.
            for j in range(power + 1):
                series[j] += term * center**(power - j) * math.comb(power, j)

    divisor = chebyshev(degree + 1)
    while len(series) > degree + 1:
        offset = len(series) - len(divisor)
        factor = series.pop() / divisor[-1]
        for j, value in enumerate(divisor[:-1]):
            series[offset + j] -= factor * value
    if center == 0:
        return [c / 2**k for k, c in enumerate(series)]  # Evaluate at x^2 - 2.
    return series


def amplitude(order, degree):
    """Solve the scaled Hankel equation with a residual proportional to T_degree."""
    residual = chebyshev(degree)
    c = [Fraction(0)] * (degree + 2)
    for k in range(degree, -1, -1):
        diagonal = Fraction((2 * k + 1)**2 - 4 * order**2, 4)
        rhs = residual[k] * (-1)**(k // 2)
        c[k] = (rhs - 16 * (k + 1) * c[k + 1]) / diagonal
    # Normalize F(0) = 1 and convert powers of the imaginary unit to signs.
    terms = [v * (-1)**(k // 2) / c[0] for k, v in enumerate(c[:-1])]
    return terms[::2], terms[1::2]


def table(order, shader=False):
    near, middle, outer = (5, 8, 8) if shader else (10, 15, 26)
    real, imag = amplitude(order, outer)
    return {
        'near': interior(order, 0, near),
        'at3': interior(order, 3, middle),
        'at5': interior(order, 5, middle),
        'at7': interior(order, 7, middle),
        'real': real,
        'imag': imag,
    }


def javascript(order):
    lines = [f'const J{order} = {{']
    coefficients = table(order)
    # At |x| >= 64, t = 8/|x| is in [0, 1/8]. The absolute sum at
    # t = 1/8 bounds the omitted terms everywhere on that interval.
    # Use the actual binary64 table entries as exact rational numbers.
    omitted = sum(abs(Fraction(float(v))) / 8**(2*k + parity)
                  for parity, name in enumerate(('real', 'imag'))
                  for k, v in enumerate(coefficients[name]) if k >= 6)
    if omitted >= Fraction(8, 10**19):
        raise ValueError('Review the short tail in bessel.mjs before regenerating.')
    for name, terms in coefficients.items():
        lines.append(f'  {name}: [')
        for k in range(0, len(terms), 3):
            values = ', '.join(str(float(v)) for v in terms[k:k + 3])
            lines.append(f'    {values},')
        lines.append('  ],')
    lines.append('};')
    return '\n'.join(lines)


def literal(term):
    # Nine significant digits round-trip binary32.
    value, = struct.unpack('f', struct.pack('f', float(term)))
    text = format(value, '.9g')
    return text if '.' in text or 'e' in text else text + '.0'


def horner(terms, name='p', indent='    '):
    lines = [f'{indent}float {name} = {literal(terms[-1])};']
    for term in terms[-2::-1]:
        op = '+' if term >= 0 else '-'
        lines.append(f'{indent}{name} = {name} * u {op} {literal(abs(term))};')
    return '\n'.join(lines)


def shader(order):
    terms = table(order, shader=True)
    near = 'x * (0.5 + y * p)' if order else '1.0 + y * p'
    sign = 'x < 0.0 ? -p : p' if order else 'p'
    lines = [f"""export const BESSEL_J{order}_GLSL = `
float besselJ{order}(float x, vec2 wave) {{
  float a = abs(x);
  if (a < 2.0) {{
    float y = x * x;
    float u = y - 2.0;
{horner(terms['near'])}
    return {near};
  }}"""]
    for center in (3, 5, 7):
        lines.append(f"""  if (a < {center + 1}.0) {{
    float u = a - {center}.0;
{horner(terms[f'at{center}'])}
    return {sign};
  }}""")
    lines.append(f"""  float t = 8.0 / a;
  float u = t * t;
{horner(terms['real'], 'p', '  ')}
{horner(terms['imag'], 'q', '  ')}
  p = 0.797884561 * inversesqrt(a) * (wave.x * p - wave.y * (t * q));
  return {sign};
}}
`;""")
    return '\n'.join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--check', action='store_true', help='check without writing')
    args = parser.parse_args()
    path = Path(__file__).with_name('bessel.mjs')
    source = path.read_text()
    header, marker, _ = source.partition('// Generated by generate.py. Edit the generator to change the tables or GLSL.')
    if not marker:
        raise SystemExit('Missing generation marker in bessel.mjs')
    sections = [header + marker, javascript(0), javascript(1), shader(0), shader(1)]
    generated = '\n\n'.join(sections) + '\n'
    if args.check:
        if source != generated:
            raise SystemExit('Generated coefficients or shaders differ. Run generate.py.')
    else:
        path.write_text(generated)


if __name__ == '__main__':
    main()
