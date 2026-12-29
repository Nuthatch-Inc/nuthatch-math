// Same stable regions as ../math/bessel.js. Rescale earlier for float32.
export const BESSEL_JN_GLSL = `
// Same half-order seeds and stability regions as ../math/bessel.js.
float besselHalf(int m, float x) {
    if (x < 0.0) return uintBitsToFloat(0x7fc00000u);
    if (x == 0.0) return 0.0;
    if (x < 1.0) {
        float term = 0.7978845608 * sqrt(x);
        for (int k = 1; k <= m; k++) term *= x / float(2*k+1);
        float sum = term;
        for (int k = 1; k <= 8; k++) {
            term *= -x*x / (4.0*float(k)*(float(m+k)+0.5));
            sum += term;
            if (abs(term) <= 1e-7 * abs(sum)) break;
        }
        return sum;
    }

    float envelope = sqrt(0.6366197724 / x);
    float positive = envelope * sin(x);
    if (m == 0) return positive;
    float negative = envelope * cos(x);
    if (x > float(m)+0.5) {
        float previous = negative, current = positive;
        for (int k = 0; k < m; k++) {
            float next = float(2*k+1)/x * current - previous;
            previous = current;
            current = next;
        }
        return current;
    }

    int start = m + int(ceil(sqrt(40.0*float(m)))) + 10;
    float next = 0.0, current = 1.0, selected = 0.0;
    for (int k = start; k >= 0; k--) {
        float previous = float(2*k+1)/x * current - next;
        next = current;
        current = previous;
        if (abs(current) > 1e10) {
            next *= 1e-10;
            current *= 1e-10;
            selected *= 1e-10;
        }
        if (k == m) selected = next;
    }
    return abs(positive) > abs(negative)
        ? selected / next * positive
        : selected / current * negative;
}

float besselJn(int order, float x) {
    float ax = abs(x);
    if (order <= 0) return besselJ0(x);
    if (ax == 0.0) return 0.0;
    float sign = x < 0.0 && order % 2 == 1 ? -1.0 : 1.0;
    if (order == 1) return sign * besselJ1(ax);
    if (ax < 1.0) {
        float term = 1.0;
        for (int k = 1; k <= order; k++) term *= ax / (2.0*float(k));
        float sum = term;
        float ratio = -ax*ax/4.0;
        for (int k = 1; k <= 16; k++) {
            term *= ratio / float(k*(order+k));
            sum += term;
            if (abs(term) <= abs(sum)*1e-7) break;
        }
        return sign * sum;
    }
    if (ax > float(order)) {
        float previous = besselJ0(ax), current = besselJ1(ax);
        for (int k = 1; k < order; k++) {
            float next = 2.0*float(k)/ax*current-previous;
            previous = current;
            current = next;
        }
        return sign * current;
    }
    int start = 2*int(ceil((float(order)+sqrt(40.0*float(order))+10.0)/2.0));
    float next = 0.0, current = 1.0, selected = 0.0, evenSum = 0.0;
    for (int k = start; k >= 1; k--) {
        float previous = 2.0*float(k)/ax*current-next;
        next = current;
        current = previous;
        if (abs(current) > 1e10) {
            current *= 1e-10; next *= 1e-10;
            selected *= 1e-10; evenSum *= 1e-10;
        }
        if (k == order) selected = next;
        if (k % 2 == 1) evenSum += current;
    }
    return sign * selected / (2.0*evenSum-current);
}
`;
