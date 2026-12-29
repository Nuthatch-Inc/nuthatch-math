#include <stdlib.h>
#include <math.h>
#include <string.h>
#include "kiss_fft.h"

typedef struct {
  int n, capacity, input_channels, channels, fft_size, ready, locked, lag, previous_align, previous_adaptive, previous_drift;
  double time, confidence, change_speed, drift_phase, transition_remaining;
  double acquire_threshold, retain_threshold;
  float *input, *output, *reference;
  float *fixed_reference;
  int auto_active;
  double auto_strength, effective_strength, detail_retention, detail_power[4], detail_age;
  double auto_smoothing, auto_sample_rate;
  int auto_search, auto_drift;
  kiss_fft_cpx *a, *b, *c;
  kiss_fft_cfg forward, inverse;
} Capture;

static void release_search(Capture *s) {
  free(s->a); free(s->b); free(s->c); free(s->forward); free(s->inverse);
  s->a = s->b = s->c = NULL; s->forward = s->inverse = NULL; s->fft_size = 0;
}

void destroy_capture(Capture *s) {
  if (!s) return;
  release_search(s);
  free(s->input); free(s->output); free(s->reference); free(s->fixed_reference); free(s);
}

static int prepare_search(Capture *s, int search) {
  int size = 1;
  // Only convolution indices n-1 .. n+search-1 are read. With size >= n+search,
  // the circularly wrapped tail ends at n-2 and cannot contaminate those values.
  while (size < s->n + search) size *= 2;
  if (size <= s->fft_size) return 1;
  release_search(s);
  s->a = calloc(size, sizeof(kiss_fft_cpx));
  s->b = calloc(size, sizeof(kiss_fft_cpx));
  if (s->channels == 2) s->c = calloc(size, sizeof(kiss_fft_cpx));
  s->forward = kiss_fft_alloc(size, 0, NULL, NULL);
  s->inverse = kiss_fft_alloc(size, 1, NULL, NULL);
  if (!s->a || !s->b || (s->channels == 2 && !s->c) || !s->forward || !s->inverse) { release_search(s); return 0; }
  s->fft_size = size;
  return 1;
}

Capture *create_capture(int n, int capacity, int input_channels, int channels) {
  if (n < 1 || n > 65536 || capacity < n || capacity > n + 76800 ||
      input_channels < 1 || input_channels > 2 || channels < 1 || channels > input_channels) return NULL;
  Capture *s = calloc(1, sizeof(Capture));
  if (!s) return NULL;
  s->n = n; s->capacity = capacity; s->input_channels = input_channels; s->channels = channels;
  s->input = calloc(capacity * input_channels, sizeof(float));
  s->output = calloc(n * channels, sizeof(float)); s->reference = calloc(n * channels, sizeof(float));
  if (!s->input || !s->output || !s->reference) { destroy_capture(s); return NULL; }
  return s;
}
float *capture_input(Capture *s) { return s->input; }
float *capture_output(Capture *s) { return s->output; }
double capture_confidence(Capture *s) { return s->confidence; }
int capture_lag(Capture *s) { return s->lag; }
int capture_locked(Capture *s) { return s->locked; }
double capture_strength(Capture *s) { return s->effective_strength; }
double capture_detail_retention(Capture *s) { return s->detail_retention; }

static float average_sample(double x, double previous, double alpha) {
  return previous + alpha * (x - previous);
}

// Experimental detector, not a second displayed filter: estimate detail lost to
// fixed averaging independently of the strength currently driving the output.
static void update_auto_strength(Capture *s, int start, int drift, int match_n,
                                 double dt, double smoothing, int seed, int protected) {
  double power[4] = {0, 0, 0, 0};
  double alpha = -expm1(-dt / smoothing);
  for (int channel = 0; channel < s->channels; ++channel) {
    double previous_x = 0, previous_y = 0;
    for (int i = 0; i < s->n; ++i) {
      int at = channel * s->n + i;
      double x = s->input[channel * s->capacity + start + i];
      double y = seed || i >= match_n ? (float)x
        : average_sample(x, s->fixed_reference[at + drift], alpha);
      s->fixed_reference[at] = y;
      power[0] += x * x; power[1] += y * y;
      if (i) {
        power[2] += (x - previous_x) * (x - previous_x);
        power[3] += (y - previous_y) * (y - previous_y);
      }
      previous_x = x; previous_y = y;
    }
  }
  // Missing evidence may relax an elevated strength, but must not raise one
  // that has already settled below 50%.
  double target = fmin(s->auto_strength, 50);
  double floor = s->n * s->channels * 1e-12;
  if (power[0] <= floor || power[2] <= floor) target = 0;
  if (seed || protected || power[0] <= floor || power[2] <= floor) {
    memset(s->detail_power, 0, sizeof(s->detail_power));
    s->detail_age = 0; s->detail_retention = 1;
  } else if (dt > 0) {
    double weight = -expm1(-dt / .250);
    for (int k = 0; k < 4; ++k) s->detail_power[k] += weight * (power[k] - s->detail_power[k]);
    s->detail_age += dt;
    double *p = s->detail_power;
    if (s->detail_age >= .250 && p[0] > floor && p[1] > floor && p[2] > floor) {
      s->detail_retention = sqrt((p[3] / p[1]) / (p[2] / p[0]));
      double loss = 1 - s->detail_retention;
      double gentle = fmax(0, fmin(1, (loss - .01) / .03));
      double fast = fmax(0, fmin(1, (loss - .08) / .03));
      target = 50 * gentle * gentle * (3 - 2 * gentle)
        + 50 * fast * fast * (3 - 2 * fast);
    }
  }
  double response = target > s->auto_strength ? .080 : .600;
  s->auto_strength += -expm1(-dt / response) * (target - s->auto_strength);
}

// DANGEROUS ALTERNATIVE CODEPATH: streaming window alignment is not the
// calculator Correlate operation. Its bounded, de-meaned Pearson search pools
// stereo channels, enforces fresh windows and reuses KissFFT workspace. Keep
// the direct-correlation oracles in microphoneAlignmentContinuity.test.js and
// microphoneDrift.test.js in sync; they independently enumerate eligible windows.
int process_capture(Capture *s, int valid, int search, int align, double smoothing, double time,
                    int adaptive, double strength, double sample_rate, int horizontal_drift,
                    int smooth_transitions, int automatic, double acquire_threshold, double retain_threshold) {
  int n = s->n, end = s->capacity - n;
  double dt = fmax(0, time - s->time);
  int requested_search = search;
  // Mix before alignment; stereo retains the two original channel histories.
  if (s->input_channels == 2 && s->channels == 1) {
    for (int i = 0; i < s->capacity; ++i) s->input[i] = .5f * (s->input[i] + s->input[s->capacity + i]);
  }
  if (search > valid - n) search = valid - n;
  if (search > end) search = end;
  if (search < 0) search = 0;
  // Candidates must be newer than the previous capture AND advance at least
  // half a window from the previous selection (at most 50% raw-sample overlap).
  // The previous selection trails its capture by s->lag. Round the sample clock
  // before subtracting endpoints to avoid floating-point boundary errors.
  if (s->ready) {
    double elapsed = round(dt * sample_rate);
    double max_lag = fmin(elapsed - 1, elapsed + s->lag - (n + 1) / 2);
    // Capture normally advances by >= n samples. For a shorter supplied history
    // update, use the newest available window rather than waiting/replaying.
    search = (int)fmin(search, fmax(0, max_lag));
  }
  int start = end, was_locked = s->locked;
  int drifting = align && horizontal_drift && n >= 4, drift = 0;
  if (!drifting || !s->previous_drift || !was_locked) s->drift_phase = 0;
  else {
    // Move the matching reference left by one window width per six seconds.
    // Carry fractional samples so sub-sample frame steps do not round to zero.
    s->drift_phase += n * dt / 6;
    double whole = floor(s->drift_phase + 1e-9);
    drift = (int)fmin(whole, n / 4);
    s->drift_phase = fmax(0, s->drift_phase - whole);
  }
  int match_n = n - drift;
  s->locked = 0; s->confidence = 0;
  if (!align) release_search(s);
  if (align && s->ready && s->previous_align && search > 0) {
    double mean[2] = {0, 0}, energy = 0;
    for (int channel = 0; channel < s->channels; ++channel) {
      for (int i = 0; i < match_n; ++i) mean[channel] += s->reference[channel * n + drift + i];
      mean[channel] /= match_n;
      for (int i = 0; i < match_n; ++i) {
        double x = s->reference[channel * n + drift + i] - mean[channel];
        energy += x * x;
      }
    }
    if (energy / match_n > 1e-12) {
      if (!prepare_search(s, search)) return 0;
      memset(s->a, 0, s->fft_size * sizeof(kiss_fft_cpx));
      for (int i = 0; i < match_n; ++i) s->a[match_n - 1 - i].r = s->reference[drift + i] - mean[0];
      if (s->channels == 1) {
        // Two real sequences share one forward transform in mono mode.
        for (int i = 0; i < match_n + search; ++i) s->a[i].i = s->input[end - search + i];
        kiss_fft(s->forward, s->a, s->b);
        for (int i = 0; i <= s->fft_size / 2; ++i) {
          int mirror = (s->fft_size - i) % s->fft_size;
          double ar = (s->b[i].r + s->b[mirror].r) * .5;
          double ai = (s->b[i].i - s->b[mirror].i) * .5;
          double br = (s->b[i].i + s->b[mirror].i) * .5;
          double bi = (s->b[mirror].r - s->b[i].r) * .5;
          s->a[i].r = ar * br - ai * bi;
          s->a[i].i = ar * bi + ai * br;
          s->a[mirror].r = s->a[i].r; s->a[mirror].i = -s->a[i].i;
        }
      } else {
        // Convolve reversed conjugate reference with complex input. The real
        // result is dot(L, Lref) + dot(R, Rref), without mixing the channels.
        for (int i = 0; i < match_n; ++i) s->a[match_n - 1 - i].i = -(s->reference[n + drift + i] - mean[1]);
        kiss_fft(s->forward, s->a, s->b);
        memset(s->a, 0, s->fft_size * sizeof(kiss_fft_cpx));
        for (int i = 0; i < match_n + search; ++i) {
          s->a[i].r = s->input[end - search + i];
          s->a[i].i = s->input[s->capacity + end - search + i];
        }
        kiss_fft(s->forward, s->a, s->c);
        for (int i = 0; i < s->fft_size; ++i) {
          s->a[i].r = s->b[i].r * s->c[i].r - s->b[i].i * s->c[i].i;
          s->a[i].i = s->b[i].r * s->c[i].i + s->b[i].i * s->c[i].r;
        }
      }
      kiss_fft(s->inverse, s->a, s->b);
      double sum[2] = {0, 0}, squares = 0, best = -1;
      for (int channel = 0; channel < s->channels; ++channel) {
        for (int i = 0; i < match_n; ++i) {
          double x = s->input[channel * s->capacity + end - search + i];
          sum[channel] += x; squares += x * x;
        }
      }
      for (int offset = 0; offset <= search; ++offset) {
        double variance = fmax(0, squares - (sum[0] * sum[0] + sum[1] * sum[1]) / match_n);
        double score = variance / match_n > 1e-12
          ? s->b[offset + match_n - 1].r / (s->fft_size * sqrt(energy * variance)) : -1;
        int lag = search - offset;
        if (score > best + 1e-6 || (fabs(score - best) <= 1e-6 && lag < end - start)) {
          best = score; start = end - lag;
        }
        if (offset < search) {
          for (int channel = 0; channel < s->channels; ++channel) {
            int at = channel * s->capacity + end - search + offset;
            double old = s->input[at], next = s->input[at + match_n];
            sum[channel] += next - old; squares += next * next - old * old;
          }
        }
      }
      s->confidence = fmax(0, fmin(1, best));
      // A new experiment must acquire its own lock, using the retained raw
      // reference. Switching does not replay audio or clear the search buffers.
      int same_thresholds = acquire_threshold == s->acquire_threshold && retain_threshold == s->retain_threshold;
      double threshold = was_locked && same_thresholds ? retain_threshold : acquire_threshold;
      s->locked = best >= threshold;
    }
    if (!s->locked) start = end;
  }
  int reset = !s->ready || align != s->previous_align;
  int lock_changed = align && was_locked != s->locked;
  int transitioning = smooth_transitions && align && smoothing > 0;
  int reseed = reset || (lock_changed && !transitioning);
  if (reset || !transitioning) s->transition_remaining = 0;
  else if (lock_changed) s->transition_remaining = 3 * smoothing;
  if (reset || lock_changed || !s->locked) {
  s->drift_phase = 0;
    // A failed match cannot justify moving the retained average sideways.
    drift = 0; match_n = n;
  }
  int auto_active = automatic && adaptive && smoothing > 0;
  if (auto_active) {
    if (!s->fixed_reference) {
      s->fixed_reference = malloc(n * s->channels * sizeof(float));
      if (!s->fixed_reference) return 0;
    }
    int auto_reset = reset || !s->auto_active || smoothing != s->auto_smoothing ||
      sample_rate != s->auto_sample_rate || requested_search != s->auto_search ||
      drifting != s->auto_drift;
    if (auto_reset) s->auto_strength = 50;
    update_auto_strength(s, start, drift, match_n, dt, smoothing,
      auto_reset || lock_changed, lock_changed || s->transition_remaining > 0);
    strength = s->auto_strength;
    s->auto_smoothing = smoothing; s->auto_sample_rate = sample_rate;
    s->auto_search = requested_search; s->auto_drift = drifting;
  }
  s->auto_active = auto_active;
  s->effective_strength = adaptive && smoothing > 0 ? strength : 0;
  int adapting = adaptive && smoothing > 0 && strength > 0;
  double response = smoothing;
  if (reset || lock_changed || !adapting || adapting != s->previous_adaptive) s->change_speed = 0;
  else if (dt > 0) {
    // One joint detector for all sample positions and both stereo channels.
    // Read the selected, unaveraged reference before the output loop replaces it.
    double difference = 0, power = 0;
    for (int channel = 0; channel < s->channels; ++channel) {
      for (int i = 0; i < match_n; ++i) {
        double x = s->input[channel * s->capacity + start + i], p = s->reference[channel * n + drift + i];
        difference += (x - p) * (x - p);
        power += (x * x + p * p) * 0.5;
      }
    }
    double floor = match_n * s->channels * 1e-12;
    double speed = power <= floor ? 0 : sqrt(difference / power) / dt;
    s->change_speed += -expm1(-dt / 0.030) * (speed - s->change_speed);
  }
  if (adapting) response = fmax(fmin(smoothing, 0.004), smoothing / (1 + 0.0005 * strength * s->change_speed));
  double alpha = 1;
  if (!reseed && smoothing > 0) {
    // Use the base EMA response during a brief lock transition, so adaptation
    // cannot immediately turn the blend into another jump. Integrate both
    // portions when a capture interval crosses the transition deadline.
    double blend_dt = fmin(dt, s->transition_remaining);
    alpha = -expm1(-blend_dt / smoothing - (dt - blend_dt) / response);
    s->transition_remaining -= blend_dt;
  }
  for (int channel = 0; channel < s->channels; ++channel) {
    for (int i = 0; i < n; ++i) {
      int at = channel * n + i;
      float x = s->input[channel * s->capacity + start + i];
      s->reference[at] = x;
      // Average in the moving frame, reading later indices before overwriting
      // them. The new right edge comes from fresh audio, never a wrapped sample.
      if (alpha == 1 || i >= match_n) s->output[at] = x;
      else {
        double previous = s->output[at + drift];
        s->output[at] = average_sample(x, previous, alpha);
      }
    }
  }
  s->lag = end - start; s->ready = 1; s->time = time; s->previous_align = align; s->previous_adaptive = adapting;
  s->acquire_threshold = acquire_threshold; s->retain_threshold = retain_threshold;
  s->previous_drift = drifting;
  return 1;
}

// One persistent energy history per canonical snapshot, independent of frame slots.
// DANGEROUS ALTERNATIVE CODEPATH: microphone FFT/painting energy displays need
// streaming exponential mean power, not the instantaneous Magnitude operation.
// Keep this bounded WASM loop to avoid per-frame JS work/readback. It returns
// sqrt(P), P <- P + alpha*(re^2+im^2-P), with independent attack/release.
// Audited with analytic step responses in microphoneEnergyAttack.test.js;
// assumes finite audio-scale samples (squared power must fit in Float64).
// Remove only if energy displays use another shared streaming power kernel.
double energy_magnitudes(double *real, double *imag, double *power, double *out,
                         int n, double alpha, double attack_alpha) {
  double maximum = 0;
  for (int i = 0; i < n; ++i) {
    double target = real[i] * real[i] + imag[i] * imag[i];
    double blend = target > power[i] ? attack_alpha : alpha;
    power[i] = blend == 1 ? target : power[i] + blend * (target - power[i]);
    out[i] = sqrt(fmax(0, power[i]));
    maximum = fmax(maximum, out[i]);
  }
  return maximum;
}
