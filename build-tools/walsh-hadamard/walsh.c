// One real channel in stored order. The caller supplies two n-double
// planes and a power-of-two length. A butterfly can sum n signed samples.
// With step = n times the spacing just below the peak, a sample has at
// most 2^53/n whole steps. Every butterfly sum in those units is exact.
static double blockStep(double peak, unsigned n) {
  union { double value; unsigned long long bits; } below = { .value = peak };
  below.bits--;
  return n * (peak - below.value);
}

// A new pass receives the original input again. Above 2^52 units the
// sample is already an integer multiple of the cutoff.
static double residual(double x, double cutoff) {
  double steps = __builtin_trunc(x / cutoff);
  return __builtin_fabs(steps) >= 0x1p52 ? 0 : x - steps * cutoff;
}

// A repeated block has zero correlation with every Sylvester row
// that changes sign between copies. The remaining rows have the
// same mean as for just one block, in either display order.
static unsigned period(const double *a, unsigned n) {
  while (n > 1) {
    unsigned half = n / 2;
    for (unsigned i = 0; i < half; i++) {
      if (a[i] != a[i + half]) return n;
    }
    n = half;
  }
  return n;
}

static double block(double x, double step, double inverse, double *more) {
  double part = __builtin_trunc(x / step) * step;
  if (part != x) *more = step;
  return part * inverse;
}

static void butterfly(double *a, unsigned j, unsigned half) {
  double left = a[j], right = a[j + half];
  a[j] = left + right;
  a[j + half] = left - right;
}

// Return zero on completion, a positive error code or the negative
// cutoff for another pass over the same input, most significant bits first.
double walsh(double *a, unsigned n, int sequency, double cutoff) {
  const unsigned count = period(a, n);
  double peak = 0;
  const int first = cutoff == 0;
  for (unsigned i = 0; i < count; i++) {
    if (!__builtin_isfinite(a[i])) return 1;
    if (!first) a[i] = residual(a[i], cutoff);
    double magnitude = __builtin_fabs(a[i]);
    if (magnitude > peak) peak = magnitude;
  }

  // Keep partial means to avoid overflow. The step is a multiple of
  // count times the least subnormal, so dividing by count is exact.
  // A smaller tail is the last pass and must be summed before scaling.
  const int tiny = peak < count * 0x1p-1074;
  double more = 0;
  if (tiny) {
    for (unsigned j = 1; j < count; j += 2) butterfly(a, j - 1, 1);
  } else if (count > 1) {
    // Include the first stage while splitting the samples into blocks.
    const double step = blockStep(peak, count);
    const double inverse = 1.0 / count;
    for (unsigned i = 0; i < count; i += 2) {
      double left = block(a[i], step, inverse, &more);
      double right = block(a[i + 1], step, inverse, &more);
      a[i] = left + right;
      a[i + 1] = left - right;
    }
  }
  for (unsigned half = 2; half < count; half *= 2) {
    for (unsigned base = 0; base < count; base += 2 * half) {
      for (unsigned j = base; j < base + half; j++) butterfly(a, j, half);
    }
  }

  double *out = a + n;
  const unsigned stride = n / count;
  if (first && stride > 1) {
    for (unsigned k = 0; k < n; k++) out[k] = 0;
  }
  const double gain = __builtin_sqrt((double)n);
  unsigned row = 0;
  for (unsigned k = 0; k < count; k++) {
    // Walk the bit-reversed Gray code without a permutation table.
    if (sequency && k) row ^= (count / 2) >> __builtin_ctz(k);
    // In sequency order each copy contributes k sign changes.
    // When k is odd, every join between copies contributes one more.
    unsigned index = sequency ? k * stride + (k & 1) * (stride - 1) : k;
    double value = a[sequency ? row : k];
    double previous = first ? 0 : out[index];
    if (tiny) {
      // A subnormal tail cannot affect a mean of magnitude at least one.
      out[index] = __builtin_fabs(previous) < 1
        ? (previous * count + value) * (gain / count) : previous * gain;
    } else {
      out[index] = (previous + value) * (more ? 1 : gain);
    }
    if (!__builtin_isfinite(out[index])) return 2;
  }
  return -more;
}
