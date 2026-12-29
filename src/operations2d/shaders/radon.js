import { PRODUCT_HIGH_GLSL } from '../../gpuRuntime/integerPhaseGLSL.js';
import { COMPENSATED_ADD_GLSL } from '../../gpuRuntime/compensatedAddGLSL.js';
import { PROJECTION_NORMAL_GLSL } from '../util/projectionNormals.js';

// Each fragment integrates one detector line. The texture stores detectors
// in columns and normal angles in rows, with 0° at the bottom. Coordinates
// and lengths are in pixels relative to the geometric center of the image.
export const FS_RADON_2D = `#version 300 es
precision highp float;
precision highp int;
uniform highp sampler2D u_source;
uniform highp sampler2D u_previous;
uniform int u_previousAngles;
uniform ivec2 u_inputOrigin;
uniform ivec2 u_outputOrigin;
uniform ivec2 u_inputSize;
uniform ivec2 u_outputSize;
uniform int u_circularMask;
uniform int u_linear;
out vec4 outColor;
${COMPENSATED_ADD_GLSL}
${PRODUCT_HIGH_GLSL}
${PROJECTION_NORMAL_GLSL}

vec2 readCell(ivec2 p) {
    return texelFetch(u_source, clamp(p, ivec2(0), u_inputSize - 1) + u_inputOrigin, 0).rg;
}
// For detector column d, 2Dt = (2d+1-D) times the diagonal. Evaluate
// (b/2)^2 - t^2 before rounding: a Float32 t can land exactly on the
// neighboring cell boundary. The squared factors fit in one word at
// WebGL texture sizes. Their products need two, low word first.
uvec2 fullProduct(uint a, uint b) {
    return uvec2(a * b, productHigh(a, b));
}
float squaredGap(int b, int detector) {
    uint d = uint(u_outputSize.x);
    uint k = uint(abs(2 * detector + 1 - u_outputSize.x));
    uint x = uint(u_inputSize.x), y = uint(u_inputSize.y);
    uint m = uint(abs(b));
    uvec2 left = fullProduct(m * m, d * d);
    uvec2 right = fullProduct(k * k, x * x + y * y);
    bool negative = left.y < right.y || (left.y == right.y && left.x < right.x);
    uvec2 large = negative ? right : left, small = negative ? left : right;
    uvec2 diff = large - small;
    diff.y -= uint(large.x < small.x);
    float magnitude = float(diff.y) * 4294967296.0 + float(diff.x);
    return (negative ? -magnitude : magnitude) / (4.0 * float(d * d));
}

// Integral of max(0, 1 - |x|) from the left end of its support to x.
float tentArea(float x) {
    float r = max(0.0, 1.0 - abs(x));
    return x < 0.0 ? 0.5 * r * r : 1.0 - 0.5 * r * r;
}

// At 0° and 90° the ray crosses each row or column exactly once.
// Integrate each sample's basis function over the part inside the mask.
vec2 axisIntegral(bool vertical, float t, int detector) {
    int count = vertical ? u_inputSize.y : u_inputSize.x;
    int width = vertical ? u_inputSize.x : u_inputSize.y;
    float support = squaredGap(width, detector);
    if (support < 0.0 || (support == 0.0 && t > 0.0)) return vec2(0.0);
    float halfSpan = 0.5 * float(count);
    if (u_circularMask == 1) {
        float chord = squaredGap(min(width, count), detector);
        if (chord <= 0.0) return vec2(0.0);
        halfSpan = sqrt(chord);
    }

    // Measure from the closest cell edge for Nearest or center for Linear.
    // Factor the difference of squares only for like-signed coordinates.
    int index = int(floor(t + 0.5 * float(width + 1 - u_linear)));
    int b = 2 * index - width + u_linear;
    float anchor = 0.5 * float(b);
    float offset = t * anchor <= 0.0 ? t - anchor : -squaredGap(b, detector) / (t + anchor);
    if (u_linear == 0 && offset < 0.0) index--;
    float f = u_linear == 0 ? 0.0 : abs(offset);
    int side = offset < 0.0 ? -1 : 1;
    ivec2 neighbor = vertical ? ivec2(side, 0) : ivec2(0, side);
    float center = 0.5 * float(count - 1);
    int first = max(0, int(floor(center - halfSpan)));
    vec2 sum = vec2(0.0), correction = vec2(0.0);
    for (int j = first; j < count - first; j++) {
        float weight = 1.0;
        if (u_circularMask == 1) {
            float d = abs(float(j) - center);
            if (u_linear == 0) {
                weight = min(2.0 * halfSpan, clamp(halfSpan - d + 0.5, 0.0, 1.0));
            } else {
                weight = tentArea(halfSpan - d) - tentArea(-halfSpan - d);
                // Clamp extends the end samples through their outer half cells.
                float edge = max(0.0, halfSpan - center);
                if (j == 0) weight += 0.5 * edge * edge;
                if (j == count - 1) weight += 0.5 * edge * edge;
            }
        }
        if (weight <= 0.0) continue;
        ivec2 cell = vertical ? ivec2(index, j) : ivec2(j, index);
        vec2 value = readCell(cell);
        if (f > 0.0) value = mix(value, readCell(cell + neighbor), f);
        vec2 remainder;
        sum = compensatedAdd(sum, weight * value, remainder);
        correction += remainder;
    }
    return sum + correction;
}


vec2 obliqueIntegral(ivec2 p, float t) {
    vec2 normal = projectionNormal(p.y, u_outputSize.y);
    // Sweep the longer component of the ray. Over one unit of travel
    // the other coordinate crosses at most one grid line.
    bool vertical = abs(normal.x) > normal.y;
    vec2 n = vertical ? normal.yx : normal;
    vec2 size = vec2(vertical ? u_inputSize.yx : u_inputSize);
    float slope = -n.x / n.y;
    float invSlope = -n.y / n.x;
    // Split the intercept at the nearest integer. Near a shallow crossing,
    // subtracting two nearly equal coordinates before dividing by slope can
    // turn a small rounding error into a visible length. For b = origin,
    // (t / n.y - b) = (t² - b² + (b n.x)²) / (n.y (t + b n.y)).
    int origin = int(round(t / n.y));
    float baseY = float(origin);
    float minor = n.x * baseY;
    float square = abs(n.x) == abs(n.y) ? 0.5 * baseY * baseY : minor * minor;
    float intercept = origin == 0 ? t / n.y
        : (square - squaredGap(2 * origin, p.x)) / (n.y * (t + n.y * baseY));
    vec2 extent = 0.5 * size;
    float lo, hi;
    if (u_circularMask == 1) {
        float chord = squaredGap(min(u_inputSize.x, u_inputSize.y), p.x);
        if (chord <= 0.0) return vec2(0.0);
        float span = abs(n.y) * sqrt(chord);
        lo = t * n.x - span;
        hi = t * n.x + span;
    } else {
        float a = ((-extent.y - baseY) - intercept) * invSlope;
        float b = ((extent.y - baseY) - intercept) * invSlope;
        lo = max(-extent.x, min(a, b));
        hi = min( extent.x, max(a, b));
    }
    if (hi <= lo) return vec2(0.0);
    float offset = extent.x - 0.5 * float(u_linear);
    int twiceOrigin = int(size.y) - u_linear + 2 * origin;
    int first = int(floor(lo + offset));
    int end = int(ceil(hi + offset));
    ivec2 along = vertical ? ivec2(0, 1) : ivec2(1, 0);
    ivec2 across = along.yx;
    vec2 sum = vec2(0.0), correction = vec2(0.0);
    for (int i = first; i < end; i++) {
        float base = float(i) - offset;
        float a = max(base, lo), b = min(base + 1.0, hi);
        float width = b - a;
        if (width <= 0.0) continue;
        float mid = 0.5 * (a + b);
        int edge = int(floor(slope * mid + intercept + 0.5 * float(twiceOrigin + 1)));
        // Nearest changes at cell edges and Linear changes at centers.
        // In either grid this is the only possible crossing in [a, b].
        float crossing = (0.5 * float(2 * edge - twiceOrigin) - intercept) * invSlope;
        float shift = (mid - crossing) * slope;
        int side = shift < 0.0 ? -1 : 1;
        float d = abs(shift);
        // Length on the far side of the crossing, zero when there is none.
        float tail = max(0.0, 0.5 * width - abs(mid - crossing));
        ivec2 cell = i * along + edge * across;
        ivec2 stepCell = side * across;
        vec2 value;
        if (u_linear == 0) {
            if (side < 0) cell -= across;
            value = readCell(cell) * (width - tail);
            if (tail > 0.0) value += readCell(cell - stepCell) * tail;
        } else {
            // Integrate the two linear weights along this interval. The
            // product with a sloping transverse weight is quadratic, with
            // centered second moment width^3 / 12.
            float u = mid - base;
            float rate = float(side) * slope;
            vec2 total = vec2(1.0 - u, u) * width;
            float moment = rate * width * width * width * (1.0 / 12.0);
            vec2 next = d * total + vec2(-moment, moment);
            vec2 central = total - next;
            value = vec2(0.0);
            if (tail > 0.0) {
                // Across the knot the opposite neighbor gains a triangular
                // weight. Its centroid is a third of the way in from the end.
                // Correct both extrapolated weights by that same triangle.
                float centerOfArea = u - sign(rate) * (0.5 * width - tail / 3.0);
                vec2 other = vec2(1.0 - centerOfArea, centerOfArea) * (0.5 * abs(slope) * tail * tail);
                next += other;
                central -= 2.0 * other;
                value = other.x * readCell(cell - stepCell) + other.y * readCell(cell - stepCell + along);
            }
            value += central.x * readCell(cell) + central.y * readCell(cell + along)
                   + next.x * readCell(cell + stepCell) + next.y * readCell(cell + stepCell + along);
        }
        vec2 remainder;
        sum = compensatedAdd(sum, value, remainder);
        correction += remainder;
    }
    return (sum + correction) / abs(n.y);
}

void main() {
    ivec2 p = ivec2(gl_FragCoord.xy) - u_outputOrigin;
    if (any(lessThan(p, ivec2(0))) || any(greaterThanEqual(p, u_outputSize))) {
        outColor = vec4(0.0, 0.0, 0.0, 1.0);
        return;
    }
    // k / N identifies the same projection on both angle grids.
    if (u_previousAngles > 0) {
        int scaled = p.y * u_previousAngles;
        int row = scaled / u_outputSize.y;
        if (row * u_outputSize.y == scaled) {
            outColor = texelFetch(u_previous, ivec2(p.x, row), 0);
            return;
        }
    }
    float diagonal = length(vec2(u_inputSize));
    // Center the integer indices first, so reciprocal rounding cannot
    // move the central detector off zero.
    float t = (float(p.x) - 0.5 * float(u_outputSize.x - 1)) * (diagonal / float(u_outputSize.x));
    vec2 value = p.y == 0 || 2 * p.y == u_outputSize.y
        ? axisIntegral(p.y == 0, t, p.x) : obliqueIntegral(p, t);
    outColor = vec4(value, 0.0, 1.0);
}
`;
