"""Check the exported JavaScript against independent decimal reference values."""

import json
import math
import subprocess
import sys
from decimal import Decimal, localcontext
from pathlib import Path


def atan_inverse(n):
    term = Decimal(1) / n
    result = term
    k = 1
    while True:
        term /= -n * n
        k += 2
        updated = result + term / k
        if updated == result:
            return result
        result = updated


with localcontext() as context:
    # Machin's identity with enough digits to reduce even Number.MAX_VALUE.
    context.prec = 400
    PI = 16 * atan_inverse(5) - 4 * atan_inverse(239)

    # Repeated half angles give cos((j + 1/2) pi / 64). Keep one of each
    # opposite pair because both reference integrands are even in that cosine.
    nodes = [Decimal(0)]
    for _ in range(6):
        nodes = [sign * ((1 + c) / 2).sqrt() for c in nodes for sign in (1, -1)]
    NODES = tuple(c for c in nodes if c > 0)


def cos_sin(x):
    square = -x * x
    cosine = even = Decimal(1)
    sine = odd = x
    for k in range(2, 300, 2):
        even *= square / (k * (k - 1))
        odd *= square / (k * (k + 1))
        cosine += even
        sine += odd
        if abs(even) + abs(odd) < Decimal('1e-48'):
            return cosine, sine
    raise ArithmeticError(f'Trigonometric series did not converge at {x}')


def integral(x):
    # DLMF 10.9.2, second integral, at orders 0 and 1.
    j0 = j1 = Decimal(0)
    for c in NODES:
        cos, sin = cos_sin(x * c)
        j0 += cos
        j1 += sin * c
    return j0 / len(NODES), j1 / len(NODES)


def asymptotic(x, order):
    # DLMF 10.17.1-3. Evaluate 32 terms directly, independently of the
    # polynomial residual method in generate.py.
    with localcontext() as reduction:
        reduction.prec = 400
        phase = (x - (2 * order + 1) * PI / 4).remainder_near(2 * PI)
    cos, sin = cos_sin(+phase)
    total = cos
    term = Decimal(1)
    for k in range(1, 32):
        term *= (4 * order**2 - (2 * k - 1)**2) / (8 * k * x)
        total += term * (-sin if k % 2 else cos) * (-1)**(k // 2)
    return total * (2 / (PI * x)).sqrt()


def arguments():
    values = {i / 16 for i in range(513)}
    values.update(2.0**e for e in (-1074, -1073, -1022, -512, -64, -32, -28, -24))
    values.update((1e6, 1e12, 1e20, 1e100, sys.float_info.max))
    for e in range(5, 1024):
        values.add(math.ldexp(1 + (e * 127 % 1024) / 1024, e))

    # Locate the first two positive roots of each order by quadrature.
    # Probe adjacent representable values at those roots and every boundary.
    points = [2., 4., 6., 8., 32., 64.]
    for order, lo in ((0, 2.), (0, 5.), (1, 3.), (1, 7.)):
        hi = lo + 1
        negative = integral(Decimal(lo))[order] < 0
        while math.nextafter(lo, hi) < hi:
            mid = (lo + hi) / 2
            if (integral(Decimal(mid))[order] < 0) == negative:
                lo = mid
            else:
                hi = mid
        points.extend((lo, hi))
    for x in points:
        values.update((math.nextafter(x, 0), x, math.nextafter(x, math.inf)))
    return sorted(values)


def javascript(inputs):
    program = """
        import { readFileSync } from 'node:fs';
        import assert from 'node:assert/strict';
        import { besselJ0, besselJ1 } from './bessel.mjs';
        assert.equal(besselJ0(0), 1);
        assert.equal(besselJ1(0), 0);
        assert.equal(besselJ1(-0), -0);
        assert.equal(besselJ1(2 ** -30) / (2 ** -30), 0.5);
        for (const f of [besselJ0, besselJ1]) {
          assert(Number.isNaN(f(NaN)));
          assert.equal(f(Infinity), 0);
        }
        const pairs = JSON.parse(readFileSync(0, 'utf8')).map(x => {
          const j0 = besselJ0(x), j1 = besselJ1(x);
          assert(Number.isFinite(j0) && Number.isFinite(j1));
          assert.equal(besselJ0(-x), j0);
          assert.equal(besselJ1(-x), -j1);
          return [j0, j1];
        });
        console.log(JSON.stringify(pairs));
    """
    output = subprocess.check_output(
        ['node', '--input-type=module', '-e', program],
        cwd=Path(__file__).parent, input=json.dumps(inputs), text=True,
    )
    return json.loads(output, parse_float=float)


def verify():
    inputs = arguments()
    rows = javascript(inputs)
    assert len(inputs) == len(rows)
    print(f'{len(rows)} magnitudes, both signs, orders 0 and 1')
    maxima = [(0, 0)] * 4
    for value, row in zip(inputs, rows):
        x = Decimal(value)
        refs = integral(x) if x <= 32 else [asymptotic(x, n) for n in (0, 1)]
        for n in (0, 1):
            error = abs(Decimal(row[n]) - refs[n])
            if value < 2**-27:
                assert row[n] == float(refs[n]), (value, n, row[n], refs[n])
            if value >= 8:
                error /= (2 / (PI * x)).sqrt()
            index = n + (2 if value >= 8 else 0)
            maxima[index] = max(maxima[index], (error, value))
    for index, (error, value) in enumerate(maxima):
        metric = 'absolute below 8' if index < 2 else 'envelope-scaled from 8'
        print(f'J{index % 2} max {metric} = {error:.4e} at x = {value}')
        if error > Decimal('1e-15'):
            raise AssertionError('Numerical tolerance exceeded')


if __name__ == '__main__':
    with localcontext() as context:
        context.prec = 70
        verify()
