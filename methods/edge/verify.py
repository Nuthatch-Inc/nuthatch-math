"""Compare the installed JavaScript edge with Python's independent erf and erfc."""
import json
import math
from pathlib import Path
import subprocess

# Pass signed distances, including the representable neighbors of the join.
join = math.sqrt(0.5)
points = [i/128 for i in range(38*128+1)]
points.extend([1e-200, math.nextafter(join, 0), join, math.nextafter(join, 1)])
points += [-d for d in points if d > 0]
program = """
import { readFileSync } from 'node:fs';
import { erfApprox, slantedEdgeSample } from './src/signals/generators2d/optics/slantedEdge.js';
const points = JSON.parse(readFileSync(0, 'utf8'));
const rows = points.map(d => {
  const sample = contrast => slantedEdgeSample(d, 0, {contrast, edgePosition: 0, sigma: 1}, [1, 0]);
  return [erfApprox(d), sample(1), sample(-1), sample(0.25)];
});
console.log(JSON.stringify(rows));
"""
rows = json.loads(subprocess.check_output(
    ['node', '--input-type=module', '-e', program],
    input=json.dumps(points), text=True, cwd=Path(__file__).resolve().parents[2]))
if len(rows) != len(points):
    raise ValueError('Missing comparison results')

absolute, relative = 0.0, 0.0
for d, (erf, high, low, partial) in zip(points, rows):
    expected = 0.5*math.erfc(-d/math.sqrt(2))
    reverse = 0.5*math.erfc(d/math.sqrt(2))
    absolute = max(absolute, abs(math.erf(d)-erf), abs(expected-high),
                   abs(reverse-low), abs(0.375+0.25*expected-partial))
    if 0 <= d <= 37:
        relative = max(relative, abs(low/reverse-1))
    if d > 0 and low == 0:
        raise ValueError(f'Lost a positive sample at distance {d}')

print(f'{len(points)} distances, max absolute difference {absolute:.3g}, '
      f'max relative difference on the dark side through 37 sigma {relative:.3g}')
if absolute > 5e-16 or relative > 5e-13:
    raise ValueError('Error exceeds the tested limits')
