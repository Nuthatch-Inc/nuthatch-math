// Owns published storage independently of its CPU/GPU representation.
export class SignalFramePool {
  constructor({ capacity = 3, allocate, dispose = () => {}, sourceId, epoch = 0 }) {
    if (!Number.isInteger(capacity) || capacity < 2) throw new Error('A frame pool requires at least two slots.');
    this.sourceId = sourceId;
    this.epoch = epoch;
    this.disposeStorage = dispose;
    this.slots = [];
    this.current = null;
    this.version = 0;
    this.closed = false;
    this.listeners = new Set();
    this.availableListeners = new Set();
    this.missedWrites = 0;
    try {
      for (let i = 0; i < capacity; i++) {
        this.slots.push({ storage: allocate(), readers: 0, writing: false, frame: null, disposed: false });
      }
    } catch (error) {
      try { this.close(); }
      catch (cleanupError) {
        throw new AggregateError([error, cleanupError], 'Signal pool allocation and cleanup failed.');
      }
      throw error;
    }
  }

  subscribe = listener => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  onAvailable(listener) {
    this.availableListeners.add(listener);
    return () => this.availableListeners.delete(listener);
  }

  getSnapshot = () => this.current;

  acquireWrite() {
    if (this.closed) throw new Error('Cannot write a closed signal pool.');
    const slot = this.slots.find(candidate => !candidate.writing && candidate.readers === 0 && (!this.current || candidate.frame !== this.current));
    if (!slot) { this.missedWrites++; return null; }
    // Reusing storage permanently retires its previous publication, even on abort.
    slot.frame = null;
    slot.writing = true;
    let active = true;
    const finish = () => {
      if (!active) throw new Error('Signal writer has already finished.');
      active = false;
      slot.writing = false;
    };
    return {
      storage: slot.storage,
      publish: metadata => {
        if (this.closed) throw new Error('Cannot publish into a closed signal pool.');
        finish();
        const frame = Object.freeze({ ...metadata, sourceId: this.sourceId, epoch: this.epoch, version: ++this.version });
        slot.frame = frame;
        this.current = frame;
        for (const listener of this.listeners) listener();
        this.notifyAvailable();
        return frame;
      },
      abort: () => { finish(); this.reclaim(slot); this.notifyAvailable(); },
    };
  }

  acquireRead(frame = this.current) {
    const slot = this.slots.find(candidate => candidate.frame === frame);
    if (!frame || !slot || slot.writing || slot.disposed) throw new Error('Signal frame is no longer available.');
    slot.readers++;
    let active = true;
    return {
      frame,
      storage: slot.storage,
      release: () => {
        if (!active) throw new Error('Signal reader has already released its frame.');
        active = false;
        slot.readers--;
        this.reclaim(slot);
        this.notifyAvailable();
      },
    };
  }

  reclaim(slot) {
    if (this.closed && !slot.writing && slot.readers === 0 && !slot.disposed) {
      slot.disposed = true;
      try {
        this.disposeStorage(slot.storage);
      } finally {
        slot.storage = null;
        slot.frame = null;
      }
    }
  }

  notifyAvailable() {
    if (!this.closed && this.slots.some(slot => !slot.writing && slot.readers === 0 && (!this.current || slot.frame !== this.current))) {
      for (const listener of this.availableListeners) listener();
    }
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.current = null;
    this.listeners.clear();
    this.availableListeners.clear();
    const errors = [];
    for (const slot of this.slots) {
      try { this.reclaim(slot); }
      catch (error) { errors.push(error); }
    }
    if (errors.length) throw new AggregateError(errors, 'Signal pool cleanup failed.');
  }

  getStats() {
    return { capacity: this.slots.length, version: this.version, missedWrites: this.missedWrites,
      readers: this.slots.reduce((sum, slot) => sum + slot.readers, 0),
      writers: this.slots.filter(slot => slot.writing).length,
      disposed: this.slots.filter(slot => slot.disposed).length };
  }
}

// One pending job, replaced by newer work; release pressure wakes it without a new input event.
export class LatestFrameWriter {
  constructor(pool) {
    this.pool = pool;
    this.pending = null;
    this.flushing = false;
    this.closed = false;
    this.unsubscribe = pool.onAvailable(() => this.flush());
  }
  submit(write, release = () => {}) {
    if (this.closed) {
      const error = new Error('Cannot submit to a closed signal writer.');
      try { release(); }
      catch (cleanupError) { throw new AggregateError([error, cleanupError], 'Rejected signal job cleanup failed.'); }
      throw error;
    }
    const superseded = this.pending;
    this.pending = { write, release };
    superseded?.release();
    this.flush();
  }
  flush() {
    if (this.closed || this.flushing || !this.pending) return;
    this.flushing = true;
    try {
      while (!this.closed && this.pending) {
        const lease = this.pool.acquireWrite();
        if (!lease) return;
        const job = this.pending;
        this.pending = null;
        let metadata;
        let errors;
        try { metadata = job.write(lease.storage); }
        catch (error) { errors = [error]; }
        try { job.release(); }
        catch (error) { (errors ??= []).push(error); }
        if (this.pool.closed) (errors ??= []).push(new Error('Signal pool closed during evaluation.'));
        if (this.closed) (errors ??= []).push(new Error('Signal writer closed during evaluation.'));
        if (errors) {
          try { lease.abort(); }
          catch (error) { errors.push(error); }
          throw errors.length === 1 ? errors[0] : new AggregateError(errors, 'Signal evaluation cleanup failed.');
        }
        lease.publish(metadata);
      }
    } finally {
      this.flushing = false;
    }
  }
  cancelPending() {
    const pending = this.pending;
    this.pending = null;
    pending?.release();
  }
  close() {
    if (this.closed) return;
    this.closed = true;
    this.unsubscribe();
    this.cancelPending();
  }
}
