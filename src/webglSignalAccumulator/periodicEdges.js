// The input to a square wave or a sawtooth is a radius or angle. Reducing
// that coordinate modulo a Float32 period can put a whole ring or ray on
// the wrong side of a jump. Prepare one comparison per repeated boundary,
// using the original period. The shader chooses the side for each pixel.
import { binary64Units } from '../math/binaryParts.js';
import { angularBoundaryRay } from './polarGeneratorUniforms.js';

// Even at the editor minimum period of 0.1 this covers a 16,384² image
// measured from a corner. Do not let arbitrarily small imported periods
// allocate an unbounded table. The compensated shader still uses the low
// parts of the period and boundaries outside this range.
const maxPeriods = 262144;
const tail = x => x - Math.fround(x);
// WebGL 2 supports textures of at least 2048 by 2048. At most
// (2 * maxPeriods + 3) * 2 edges * 3 words must fit.
const tableWidth = 2048;

function makeBoundaryTable(acc, edges, width, angular, first, count, limit, anchors = null) {
  const name = angular ? '_angularJumps' : '_radialJumps';
  const previous = acc[name];
  if (previous && previous.width === width && previous.first === first &&
      previous.count === count && previous.limit === limit && previous.edges.length === edges.length &&
      previous.anchors?.length === anchors?.length &&
      (!anchors || anchors.every((value,i) => previous.anchors[i] === value)) &&
      edges.every(({ numerator, denominator }, i) => numerator === previous.edges[i].numerator &&
        denominator === previous.edges[i].denominator)) return previous.table;

  // Each entry contains a pair of integer coordinates and a sign for
  // the tie. R32F stores the small integers exactly.
  const rows = count * (anchors?.length ?? 1);
  const floats = rows * edges.length * 3 + (anchors?.length ?? 0);
  const stride = Math.min(floats, tableWidth);
  const length = Math.ceil(floats / stride) * stride;
  const data = previous?.table.data.length === length ? previous.table.data : new Float32Array(length);
  const direction = Math.sign(width);
  const period = Math.abs(width), step = binary64Units(period);
  if (anchors) data.set(anchors, floats - anchors.length);
  for (let i = 0; i < edges.length; i++) {
    const { coordinate, numerator, denominator } = edges[i];
    const advance = step * denominator;
    for (let j = 0; j < rows; j++) {
      const copy = anchors ? anchors[Math.floor(j / count)] + first + j % count : first + j;
      const at = 3 * (j * edges.length + i);
      // Find a neighboring grid coordinate. Exact equality is resolved
      // below, using the original boundary before any Float32 conversion.
      const edge = direction * (coordinate + copy * period);
      let nearby;
      if (angular) {
        const [x,y] = angularBoundaryRay(edge, limit);
        data[at] = x;
        data[at+1] = y;
        nearby = Math.atan2(y,x) * (180 / Math.PI);
      } else {
        const squared = Math.round(Math.max(0, Math.min(limit, edge)) ** 2);
        data[at] = squared >>> 16;
        data[at+1] = squared & 65535;
        nearby = Math.sqrt(squared);
      }
      // The base edge is within half a period of zero. The three
      // roundings above (base, multiple and sum) together cost less than
      // four double epsilons times (|k|+1)*period. Revisit close decisions
      // with the original rational edge, including shifts below one ulp.
      const error = 4 * Number.EPSILON * (Math.abs(copy) + 1) * period;
      if (Math.abs(nearby - edge) > error) {
        data[at+2] = direction * Math.sign(nearby - edge);
      } else {
        const difference = binary64Units(direction * nearby) * denominator - numerator - BigInt(copy) * advance;
        data[at+2] = difference < 0n ? -1 : difference > 0n ? 1 : 0;
      }
    }
  }
  const table = { data, width: stride };
  acc[name] = { width, edges, first, count, limit, table, anchors };
  return table;
}

export function preparePeriodicEdges(acc, spec, angular, location) {
  const edges = spec.edges;
  if (!edges) {
    if (spec.functionId === 18) acc.gl.uniform4f(location, 0, 0, 0, -1);
    return;
  }
  const width = spec.width, period = Math.abs(width);
  const limit = angular ? Math.max(acc.dimX, acc.dimY)
    : Math.hypot(...[acc.dimX, acc.dimY].map(n => acc.zeroCentered ? Math.floor(n / 2) : n - 1));
  const extent = angular ? 180 : limit;
  const turns = Math.ceil(extent / period);
  let offset = 0;
  if (turns <= maxPeriods) {
    // In increasing phase coordinates, copy k has boundary k*period+edge.
    // Include one spare period at each end for a rounded half-cycle.
    offset = angular || width < 0 ? turns + 1 : 1;
    const count = (angular ? 2 : 1) * turns + 3;
    spec.table = makeBoundaryTable(acc, edges, width, angular, -offset, count, limit);
  } else {
    // A ray through an integer point (x,y) has another integer ray
    // 45 degrees away, through (x-y,x+y). Preserve jumps near all
    // these rotations of the authored center, including both ends
    // of the angular range. A radial input only needs one block.
    const angle = spec.periodicCenter % 45;
    const origin = angle - 45 * Math.round(angle / 45);
    const anchors = Array.from({length: angular ? 9 : 1}, (_,i) => {
      const target = angular ? origin + (i-4)*45 : spec.periodicCenter;
      // The closest actual pixel can be many periods from the
      // control value. Locate its cycle before narrowing to Float32.
      let nearby;
      if (angular) {
        const [x,y] = angularBoundaryRay(target, limit);
        nearby = Math.atan2(y,x) * (180 / Math.PI);
      } else {
        nearby = Math.sqrt(Math.round(Math.max(0, Math.min(limit, target)) ** 2));
      }
      const k = Math.fround(Math.round(nearby / width));
      return Number.isSafeInteger(k) ? k : 0;
    });
    const half = 16;
    spec.table = makeBoundaryTable(acc, edges, width, angular, -half, 2*half+1, limit, anchors);
    spec.aux0 = tail(tail(period));
    spec.aux1 = angular ? origin : 0;
  }
  acc.gl.uniform4f(location, tail(period), tail(edges[0].coordinate),
    edges.length === 2 ? tail(edges[1].coordinate) : 0, offset);
}
