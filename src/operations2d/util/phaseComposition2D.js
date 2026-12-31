import { FUNCTION_TERM, ADD, SUBTRACT, MULTIPLY } from '../../signals/tokens.js';
import { parseTermRule2D } from '../../signals/validateSignalExpression.js';

const tau = 2 * Math.PI;

// Coefficients in the order 1, x, y, x², xy, y². Rebase at the middle of
// the sampled rectangle before taking differences or bounding variation.
const plus = (a, b) => a.map((v, i) => v + b[i]);
const minus = (a, b) => a.map((v, i) => v - b[i]);
function translate([a,b,c,d,e,f], x, y) {
  return [a + x*(b + d*x + e*y) + y*(c + f*y),
    b + 2*d*x + e*y, c + e*x + 2*f*y, d, e, f];
}
function spread(p, [x,y]) {
  return Math.abs(p[1])*x + Math.abs(p[2])*y + Math.abs(p[3])*x*x
    + Math.abs(p[4])*x*y + Math.abs(p[5])*y*y;
}

// A polynomial bound includes the space between pixels. For each axis
// take both endpoints and any interior vertex, then enclose the xy term.
function axisRange(linear, square, radius) {
  const end = square*radius*radius, width = Math.abs(linear)*radius;
  let lo = end-width, hi = end+width;
  if (square && Math.abs(linear) < 2*Math.abs(square)*radius) {
    const vertex = -.25*linear*(linear/square);
    lo = Math.min(lo, vertex);
    hi = Math.max(hi, vertex);
  }
  return [lo, hi];
}

function range(p, [x,y]) {
  const [lx,hx] = axisRange(p[1], p[3], x);
  const [ly,hy] = axisRange(p[2], p[5], y);
  const width = Math.abs(p[4])*x*y;
  return [p[0]+lx+ly-width, p[0]+hx+hy+width];
}

// Write delta = (delta - slope*r) + slope*r. Intersect bounds for the
// relative phase on |r| <= band. Each slope gives a valid enclosure.
// Returning a turn offset certifies that no opposite directions occur
// in this entire region, including at equality of the two amplitudes.
function turnOffset(delta, r, radius, band, clearance) {
  let lo = -Infinity, hi = Infinity;
  for (let i = 0; i < delta.length; i++) {
    if (i && Math.abs(r[i]) < Number.EPSILON) continue;
    const slope = i ? delta[i] / r[i] : 0;
    const residual = delta.map((v,j) => v - slope*r[j]);
    const [low, high] = range(residual, radius);
    const margin = Math.abs(slope)*band;
    lo = Math.max(lo, low - margin);
    hi = Math.min(hi, high + margin);
  }
  const offset = tau * Math.round((lo + hi) / (2*tau));
  return lo <= hi && Math.max(hi - offset, offset - lo) < Math.PI - clearance ? offset : null;
}

// A near cancellation matters more at a displayed pixel. For positive
// magnitudes A and B the gain in relative error is (A+B)/|a+b|. If either
// |log(A/B)| or the angular distance from opposition exceeds 2^-10, the
// gain is below 2050. Only subdivide ambiguous boxes, at integer sample
// boundaries. This check alone cannot rule out zeros between samples.
const sampleMargin = 2 ** -10;
const boxLimit = 128; // bound work during a parameter drag, regardless of image size
function safeSamples(balance, delta, radius) {
  let remaining = boxLimit;
  function check(r, d, span) {
    if (--remaining < 0) return false;
    const [low,high] = range(r, span);
    if (low > sampleMargin || high < -sampleMargin ||
        turnOffset(d, r, span, sampleMargin, sampleMargin) !== null) return true;
    // A horizontal phase ramp can have identical values in thousands
    // of rows. Split where the two polynomials actually vary.
    const [x,y] = span;
    const change = (i,j,t) => t*(Math.abs(r[i])+Math.abs(d[i])
      + t*(Math.abs(r[j])+Math.abs(d[j])));
    const alongX = change(1,3,x), alongY = change(2,5,y);
    const axis = Number(alongX === alongY ? y > x : alongY > alongX);
    if (!span[axis]) return false;
    const n = 2*span[axis]+1;
    const left = Math.floor(n/2);
    function child(count, sign) {
      const size = span.slice(), at = [0,0];
      size[axis] = (count-1)/2;
      at[axis] = sign*(span[axis]-size[axis]);
      return check(translate(r, ...at), translate(d, ...at), size);
    }
    return child(left, -1) && child(n-left, 1);
  }
  return check(balance, delta, radius);
}

// Express a quadratic in coordinates u=c*x+s*y, v=-s*x+c*y.
// Rotate its coefficients only. The samples and shader stay on the
// original grid, so a tilted dividing line requires no interpolation.
function rotate([a,b,l,d,e,f], c, s) {
  return [a, b*c+l*s, l*c-b*s, d*c*c+e*c*s+f*s*s,
    2*(f-d)*c*s+e*(c*c-s*s), d*s*s-e*c*s+f*c*c];
}

// Enclose just the part of a tilted strip that meets the image.
// A rotated bounding rectangle alone can include cancellations
// outside the image. Intersect bounds from |x|<=X and |y|<=Y.
function stripBounds([x,y], c, s, u, halfWidth) {
  const pad = 64*Number.EPSILON*(1+x+y);
  let hi = Math.abs(s)*x+Math.abs(c)*y+pad, lo = -hi;
  if (s) {
    const mid = c*u/s, width = (x+Math.abs(c)*halfWidth+pad)/Math.abs(s);
    lo = Math.max(lo, mid-width);
    hi = Math.min(hi, mid+width);
  }
  if (c) {
    const mid = -s*u/c, width = (y+Math.abs(s)*halfWidth+pad)/Math.abs(c);
    lo = Math.max(lo, mid-width);
    hi = Math.min(hi, mid+width);
  }
  if (hi < lo) return null;
  return { v: (lo+hi)/2, span: [halfWidth+pad,(hi-lo)/2+pad] };
}

// The first wave must stay stronger across the entire dividing line.
// Its phase connects the two halves. The second wave may need different
// numbers of turns on opposite sides of that line.
function separatedCrossings(first, second, radius, band, clearance) {
  const balance = minus(first.log, second.log);
  const delta = minus(second.phase, first.phase);
  if (!balance.slice(3).some(Boolean)) return null;
  const normals = [[1,0],[0,1]];
  if (balance[4]) {
    // The direction of most negative curvature of the log ratio.
    const angle = .5*Math.atan2(-balance[4],balance[5]-balance[3]);
    normals.push([Math.cos(angle),Math.sin(angle)]);
  }
  for (const [c,s] of normals) {
    const extent = Math.abs(c)*radius[0]+Math.abs(s)*radius[1];
    if (!extent) continue;
    const r = rotate(balance,c,s), d = rotate(delta,c,s);
    // A floating-point dot product can choose either side near zero.
    // Prove that the second wave's offset is immaterial throughout it.
    const seam = stripBounds(radius,c,s,0,16*2**-23*(1+extent));
    if (!seam || !(range(r,seam.span)[0] > band)) continue;

    function half(sign) {
      let offset, remaining = boxLimit;
      function check(start, end, depth = 0) {
        if (--remaining < 0) return false;
        const mid = (start+end)/2, u = sign*mid;
        const strip = stripBounds(radius,c,s,u,(end-start)/2);
        if (!strip) return true;
        const { v, span } = strip;
        const local = translate(r,u,v);
        const [low,high] = range(local,span);
        if (low > band || high < -band) return true;
        const value = turnOffset(translate(d,u,v),local,span,band,clearance);
        // Both children include the midpoint. An unresolved strip
        // after 24 bisections cannot justify a comparison.
        // A different offset may belong only to an empty corner of
        // the enclosing box. Refine before declaring a conflict.
        if (value === null || (offset !== undefined && value !== offset)) {
          return depth < 24 && check(start,mid,depth+1) && check(mid,end,depth+1);
        }
        offset = value;
        return true;
      }
      return check(0,extent) ? offset ?? 0 : null;
    }
    const low = half(-1);
    if (low === null) continue;
    const high = half(1);
    if (high === null) continue;
    delta[0] -= low;
    return { phase: first.phase, sum: true, exchange: { balance, delta, divider: [c,s,low-high] } };
  }
  return null;
}

function resolvePair(a, b, radius) {
  const balance = minus(a.log, b.log);
  const delta = minus(b.phase, a.phase);
  // The shader decides which wave is stronger from a six-term float
  // polynomial. Ensure the two guides agree where rounding can change
  // that decision. The turn offset itself is computed in double precision.
  const band = 16 * 2**-23 * (1 + Math.abs(balance[0]) + spread(balance, radius));
  const clearance = 2**-16;
  const [lo, hi] = range(balance, radius);
  if (lo > band || hi < -band) {
    if (lo <= sampleMargin && hi >= -sampleMargin && !safeSamples(balance, delta, radius)) return null;
    return { phase: lo > 0 ? a.phase : b.phase, sum: true };
  }
  const offset = turnOffset(delta, balance, radius, band, clearance);
  if (offset === null) {
    const result = balance[0] >= 0 ? separatedCrossings(a, b, radius, band, clearance)
      : separatedCrossings(b, a, radius, band, clearance);
    return result && safeSamples(balance, delta, radius) ? result : null;
  }
  if (!safeSamples(balance, delta, radius)) return null;
  delta[0] -= offset;
  return { phase: a.phase, sum: true, exchange: { balance, delta } };
}

// Look at the sum in a frame that turns with one of its waves. If its
// projection on a ray at 0 or ±π/4 is positive, its angle relative to the
// guide lies in (-3π/4,3π/4). The ray can vary between boxes because all
// three half planes avoid the same branch cut. Subtract a margin relative
// to total amplitude. Negative contributions need an upper amplitude bound.
function positiveProjection(terms, span, direction) {
  let sum = 0;
  for (const { log, phase } of terms) {
    const [lo, hi] = range(phase, span);
    const middle = (lo+hi)/2 - direction;
    const far = Math.abs(middle - tau*Math.round(middle/tau)) + (hi-lo)/2;
    const factor = (far >= Math.PI ? -1 : Math.cos(far)) - sampleMargin;
    const [low, high] = range(log, span);
    sum += factor * Math.exp(factor < 0 ? high : low);
  }
  if (Number.isFinite(sum) && sum > 0) return true;
  return jointProjection(terms, span, direction);
}

// For a displacement in this box let z be the change in log amplitude
// and h the change in phase. Expand exp(z) (cos(angle+h) - margin).
// The first derivatives add with their signs. Along the segment the
// second derivative has magnitude at most exp(|z|)(h² + (1+margin)z²).
function jointProjection(terms, span, direction) {
  let lower = 0;
  const change = [0,0,0,0,0,0];
  for (const { log, phase } of terms) {
    const weight = Math.exp(log[0]);
    const angle = phase[0] - direction;
    const radius = spread(phase, span);
    const gain = spread(log, span);
    const height = weight*(Math.cos(angle)-sampleMargin);
    const slope = -weight*Math.sin(angle);
    const error = radius*radius + (1+sampleMargin)*gain*gain;
    lower += height - .5*weight*Math.exp(gain)*error;
    for (let i=1; i<6; i++) change[i] += slope*phase[i] + height*log[i];
  }
  return Number.isFinite(lower) && lower > spread(change, span);
}

// In a three-wave sum the other two terms can almost cancel even as
// their common phase turns rapidly. Bound their squared length by
// (A-B)² + 4AB cos²((p-q)/2), relative to the chosen wave of length 1.
// A disk of this radius about 1 must stay in the right half-plane.
function boundedPair(a, b, span) {
  const [aLow,aHigh] = range(a.log, span);
  const [bLow,bHigh] = range(b.log, span);
  const maxA = Math.exp(aHigh), maxB = Math.exp(bHigh);
  const room = 1 - sampleMargin*(1+maxA+maxB);
  const gap = Math.max(maxA-Math.exp(bLow), maxB-Math.exp(aLow));
  if (!(gap < room)) return false;

  const [lo,hi] = range(minus(a.phase,b.phase), span);
  const middle = (hi+lo)/2;
  const near = Math.max(0, Math.abs(middle-tau*Math.round(middle/tau))-(hi-lo)/2);
  const product = Math.exp(range(plus(a.log,b.log), span)[1]);
  return gap*gap + 4*product*Math.cos(near/2)**2 < room*room;
}

function inSector(real, imag, total) {
  const margin = total*sampleMargin;
  return real > margin || real + Math.abs(imag) > Math.SQRT2*margin;
}

// A rejected center rules out the whole box for this guide. At a
// single point the two oblique projections are (real ± imag)/sqrt(2).
// Evaluate the phasors once instead of computing three interval bounds.
function centerInSector(terms) {
  let real = 0, imag = 0, total = 0;
  for (const { log, phase } of terms) {
    const weight = Math.exp(log[0]);
    total += weight;
    real += weight*Math.cos(phase[0]);
    imag += weight*Math.sin(phase[0]);
  }
  return inSector(real,imag,total);
}

function valueAt(p, x, y) {
  return p[0]+p[1]*x+p[2]*y+p[3]*x*x+p[4]*x*y+p[5]*y*y;
}

function sumAt(items, x, y, angles) {
  let real = 0, imag = 0, total = 0;
  for (let i=0; i<items.length; i++) {
    const amplitude = Math.exp(valueAt(items[i].log, x, y));
    const angle = valueAt(items[i].phase, x, y);
    if (angles) angles[i] = angle;
    real += amplitude*Math.cos(angle);
    imag += amplitude*Math.sin(angle);
    total += amplitude;
  }
  return [real, imag, total];
}

// A single corner can rule out a guide. Evaluate the same sum for all
// candidates at that corner, then rotate the result by each guide's angle.
// Passing the four checks is never enough to accept a guide.
function screenCorners(items, candidates, [x,y]) {
  for (const u of [-x,x]) for (const v of [-y,y]) {
    const [re,im,total] = sumAt(items,u,v);
    candidates = candidates.filter(({phase}) => {
      const angle = valueAt(phase,u,v), c = Math.cos(angle), s = Math.sin(angle);
      return inSector(re*c + im*s, im*c - re*s, total);
    });
    if (!candidates.length) return candidates;
  }
  return candidates;
}

// Suggest one constant rotation of a reference wave. A correction below
// 3π/4 leaves a gap wider than a quarter turn in the difference angles.
// Such a gap crosses a quadrant boundary, so its endpoints occur among
// the first and last samples of the four quadrants. No sorting is needed.
// The samples only propose a rotation. The continuous proof must pass.
function rotatedGuide(items, [x,y]) {
  const low = new Float64Array(4*items.length).fill(Infinity);
  const high = new Float64Array(4*items.length).fill(-Infinity);
  const angles = [];
  function sample(u,v) {
    const [re,im,total] = sumAt(items,u,v,angles);
    if (!(re*re + im*im > (total*sampleMargin)**2)) return false;
    const argument = Math.atan2(im,re);
    for (let i=0; i<angles.length; i++) {
      const a = (argument - angles[i])/tau;
      const turn = a - Math.floor(a);
      const slot = 4*i + Math.min(3, Math.floor(4*turn));
      low[slot] = Math.min(low[slot], turn);
      high[slot] = Math.max(high[slot], turn);
    }
    return true;
  }
  if (!sample(0,0)) return null;
  // Bisect the edges, checking only new points. Once every quarter-turn
  // gap has closed, adding more points cannot open one again.
  let best;
  for (let intervals=1; intervals<=64; intervals*=2) {
    for (let j=intervals === 1 ? 0 : 1; j<intervals; j+=2) {
      const t = 2*j/intervals-1;
      if (!sample(x*t,y) || !sample(-x*t,-y) || !sample(x,-y*t) || !sample(-x,y*t)) return null;
    }
    if (intervals < 8) continue;
    best = widestGap(low, high);
    if (!best) return null;
  }

  const phase = items[best.index].phase.slice();
  phase[0] += tau*(best.shift - Math.round(best.shift));
  return { phase, log: items[best.index].log };
}

function widestGap(low, high) {
  let gap = .25, index, shift;
  for (let start=0; start<low.length; start+=4) {
    let last = Math.max(high[start], high[start+1], high[start+2], high[start+3])-1;
    for (let j=start; j<start+4; j++) {
      if (!Number.isFinite(low[j])) continue;
      if (low[j]-last > gap) {
        gap = low[j]-last;
        index = start/4;
        // Put the branch cut in the gap. The reference faces the other way.
        shift = (last+low[j]+1)/2;
      }
      last = high[j];
    }
  }
  return index === undefined ? null : {index, shift};
}

function projectedSum(items, radius) {
  const initial = [...items].sort((a,b) => b.log[0] - a.log[0]).slice(0, 5);
  const candidates = screenCorners(items, initial, radius);
  const varying = items.some(({log}) => log.some((v,i) => i > 0 && v !== items[0].log[i]));
  let remaining = boxLimit * initial.length;

  function prove(guide, limit) {
    const terms = items.map(item => ({
      phase: minus(item.phase, guide.phase), log: minus(item.log, guide.log),
    }));
    // The disk bound assumes that the reference is an actual summand.
    // A rotated guide has no such index and uses projections throughout.
    const index = items.length === 3 && varying ? items.indexOf(guide) : -1;
    let wide = false;
    function certified(local, span) {
      if (positiveProjection(local, span, 0)) return true;
      if (index >= 0 && boundedPair(local[(index+1)%3], local[(index+2)%3], span)) return true;
      if (positiveProjection(local, span, Math.PI/4) || positiveProjection(local, span, -Math.PI/4)) {
        wide = true;
        return true;
      }
      return false;
    }
    if (!varying && certified(terms, radius)) return { phase: guide.phase, sum: true, wide };

    // Keep the original image boundary when amplitudes vary. A larger
    // rotated box can contain a cancellation just outside the image.
    // For constant relative amplitudes, align the boxes with the fastest
    // wave. Parallel waves then need subdivision along only one axis.
    let localTerms = terms, extent = radius;
    if (!varying) {
      const distance = t => Math.hypot(t.phase[1], t.phase[2]);
      const axis = terms.reduce((a,b) => distance(a) >= distance(b) ? a : b);
      const norm = distance(axis);
      if (norm) {
        const c = axis.phase[1]/norm, s = axis.phase[2]/norm;
        const [x,y] = radius;
        extent = [Math.abs(c)*x+Math.abs(s)*y, Math.abs(c)*y+Math.abs(s)*x];
        localTerms = terms.map(({phase,log}) => ({phase: rotate(phase,c,s), log}));
      }
    }
    const start = remaining;
    function check(local, span, depth) {
      if (start-remaining >= limit) return false;
      remaining--;
      if (certified(local, span)) return true;
      if (depth >= 24 || !centerInSector(local)) return false;
      const variation = i => local.reduce((total, term) => {
        const width = p => span[i]*(Math.abs(p[1+i]) + 2*span[i]*Math.abs(p[3+2*i]) + span[1-i]*Math.abs(p[4]));
        return total + width(term.phase) + width(term.log);
      }, 0);
      const alongX = variation(0) >= variation(1);
      const dx = alongX ? span[0]/2 : 0, dy = alongX ? 0 : span[1]/2;
      const child = sign => check(local.map(({ phase, log }) => ({
        phase: translate(phase, sign*dx, sign*dy), log: translate(log, sign*dx, sign*dy),
      })), [span[0]-dx, span[1]-dy], depth+1);
      return child(-1) && child(1);
    }
    if (check(localTerms, extent, 0)) return { phase: guide.phase, sum: true, wide };
    return null;
  }

  // Keep each surviving wave's original allowance. Only try a rotated
  // reference for three waves with varying relative amplitudes, and only
  // with boxes left over after trying the original references.
  const allowance = Math.floor(remaining / Math.max(1,candidates.length));
  for (const guide of candidates) {
    const result = prove(guide, allowance);
    if (result) return result;
  }
  if (!remaining || !varying || items.length !== 3) return null;
  const rotated = rotatedGuide(items, radius);
  return rotated && prove(rotated, remaining);
}

// Defer a chain of additions until all its summands are known. A strong
// third wave can keep the sum nonzero even if the first two cancel.
function resolveSum(items, radius) {
  if (items.length === 1) return items[0];
  if (items.some(item => !item.log)) return null;
  if (items.length === 2) return resolvePair(items[0], items[1], radius);
  const strongest = items.reduce((a,b) => a.log[0] >= b.log[0] ? a : b);
  let relative = 0;
  for (const item of items) {
    if (item === strongest) continue;
    const diff = minus(item.log, strongest.log);
    relative += Math.exp(range(diff, radius)[1]);
  }
  if (relative < Math.exp(-.02)) return { phase: strongest.phase, sum: true };

  // Another sufficient condition: every term has a positive projection
  // along the first wave, with room for rounding near a right angle.
  const phase = items[0].phase;
  for (const item of items) {
    const d = minus(item.phase, phase);
    const angle = Math.abs(d[0] - tau*Math.round(d[0]/tau));
    if (!(angle + spread(d, radius) < Math.PI/2 - .1)) return projectedSum(items, radius);
  }
  return { phase, sum: true };
}

function product(a, b) {
  // One correction from a sum can be read from the final angle. Two
  // corrections together can approach π, beyond the checked margin.
  if (a.sum && b.sum) return null;
  if (a.lens && b.lens && (a.lens.pitch !== b.lens.pitch || a.lens.hex !== b.lens.hex)) return null;
  const lens = a.lens && b.lens ? { ...a.lens, scale: a.lens.scale + b.lens.scale } : a.lens ?? b.lens;
  return {
    phase: plus(a.phase, b.phase), log: a.log && b.log && plus(a.log, b.log),
    sum: a.sum || b.sum, wide: a.wide || b.wide, exchange: a.exchange ?? b.exchange, lens,
  };
}

// Compile only metadata. Neither a pixel scan nor a second evaluation of
// the complex signal is needed. Decline expressions we cannot justify.
export function composePhase2D(terms, rule, center, radius, termFormula) {
  const stack = [];
  let index = 0;
  for (const token of parseTermRule2D(rule, terms.length)) {
    let item;
    if (token === FUNCTION_TERM) {
      const term = terms[index++];
      if (term.coordinateSystem !== 'analytic') return null;
      const law = termFormula(term);
      if (!law) return null;
      const x = center[0] - law.center[0], y = center[1] - law.center[1];
      const base = [law.constant, ...law.linear, ...law.quadratic];
      // Check before translation. Huge opposite terms can cancel down
      // to a small but inaccurate result even at the center.
      const extent = [Math.abs(x) + radius[0], Math.abs(y) + radius[1]];
      if (!(Math.abs(base[0]) + spread(base, extent) < 2 ** 21)) return null;
      item = { phase: translate(base, x, y), lens: law.lens,
        log: law.log && translate(law.log, x, y) };
    } else {
      const right = stack.pop(), left = stack.pop();
      if (token === ADD || token === SUBTRACT) {
        for (const summand of right) {
          if (token === SUBTRACT) summand.phase[0] += Math.PI;
          left.push(summand);
        }
        stack.push(left);
        continue;
      }
      if (token !== MULTIPLY) return null;
      const a = resolveSum(left, radius), b = resolveSum(right, radius);
      if (!a || !b) return null;
      item = product(a, b);
      if (!item) return null;
    }
    // Preserve a product's own phase outside the reliable magnitude
    // range, but never use it to decide which summand is stronger.
    if (item.log && !(Math.abs(item.log[0]) + spread(item.log, radius) < 75)) item.log = null;
    stack.push([item]);
  }
  const result = resolveSum(stack[0], radius);
  if (!result) return null;
  const { phase, sum: usesAngle, exchange, lens } = result;
  return { center, constant: phase[0], linear: phase.slice(1,3), quadratic: phase.slice(3),
    usesAngle, wide: result.wide, exchange, lens };
}
