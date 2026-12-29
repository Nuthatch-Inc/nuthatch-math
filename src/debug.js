// Shared diagnostic switches. Disabled flags allow a bundler to remove hot-path logging.
export const GPU_TIMING = false;
export const OP2D_AFFINE_COORD_DEBUG = false;
export const OP2D_CONV_CORR_DEBUG = false;
export const OP2D_FFT_PERF_DEBUG = false;
export const OP2D_HOLOGRAM_DEBUG = false;
export const OP2D_PHASE_TIMING = false;
export const OP2D_POWER_SPECTRUM_DEBUG = false;
export const OP2D_REDUCTION_PERF_DEBUG = false;
export const OP2D_RESIZE_COORD_DEBUG = false;
export const OP2D_RESIZE_TIMING = false;
export const OP2D_ROTATE_COORD_DEBUG = false;
export const OPENCV_LOAD_DEBUG = false;
export const WEBGL_DRAW_CALLS = false;

/**
 * Lightweight counter that accumulates named events and logs a grouped summary
 * on flush().  Components call  DebugCounter.increment('WebGL.drawQuad')  and a
 * periodic flush (RAF, interval, or component unmount) prints:
 *
 *   [Debug Summary] WebGL.drawQuad: 3, RAF.callbacks: 2, renders.Signal2DApp: 1
 *
 * Counters auto-reset after each flush.
 */
class _DebugCounter {
  constructor() {
    this._counts = {};
    this._flushScheduled = false;
  }

  /** Increment the named counter by `n` (default 1). */
  increment(label, n = 1) {
    this._counts[label] = (this._counts[label] || 0) + n;
    // Auto-schedule a flush at end of frame if not already scheduled
    if (!this._flushScheduled && typeof requestAnimationFrame !== 'undefined') {
      this._flushScheduled = true;
      requestAnimationFrame(() => this.flush());
    }
  }

  /** Log accumulated counters and reset. */
  flush() {
    this._flushScheduled = false;
    const entries = Object.entries(this._counts);
    if (entries.length === 0) return;
    const summary = entries.map(([k, v]) => `${k}: ${v}`).join(', ');
    console.log(`[Debug Summary] ${summary}`);
    this._counts = {};
  }

  /** Reset all counters without logging. */
  reset() {
    this._counts = {};
    this._flushScheduled = false;
  }
}

export const DebugCounter = new _DebugCounter();
