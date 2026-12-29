export class GpuFrameBudgetError extends RangeError {
  constructor(requestedBytes, allocatedBytes, limitBytes) {
    super(`GPU result buffers need another ${(requestedBytes / 1048576).toFixed(1)} MiB with ${(allocatedBytes / 1048576).toFixed(1)} MiB held; limit ${(limitBytes / 1048576).toFixed(0)} MiB. Increase the buffer limit or simplify the chain, then retry.`);
    this.name = 'GpuFrameBudgetError';
    this.requestedBytes = requestedBytes;
    this.allocatedBytes = allocatedBytes;
    this.limitBytes = limitBytes;
  }
}

// Reserves a complete pool before its first allocation. Claims become physical
// storage; unclaimed capacity is returned on either success or failure.
export class GpuFrameBudget {
  constructor(limitBytes) { this.allocatedBytes = 0; this.reservedBytes = 0; this.setLimit(limitBytes); }
  setLimit(bytes) {
    if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new RangeError('A positive GPU byte limit is required.');
    this.limitBytes = bytes;
  }
  reserve(bytes) {
    if (!Number.isSafeInteger(bytes) || bytes <= 0) throw new RangeError('Invalid GPU reservation size.');
    if (bytes > this.limitBytes - this.allocatedBytes - this.reservedBytes) {
      throw new GpuFrameBudgetError(bytes, this.allocatedBytes + this.reservedBytes, this.limitBytes);
    }
    this.reservedBytes += bytes;
    let remaining = bytes, closed = false;
    return {
      claim: amount => {
        if (closed || !Number.isSafeInteger(amount) || amount <= 0 || amount > remaining) throw new Error('Invalid GPU reservation claim.');
        remaining -= amount; this.reservedBytes -= amount; this.allocatedBytes += amount;
        let released = false;
        return () => {
          if (released) throw new Error('GPU budget storage already released.');
          released = true; this.allocatedBytes -= amount;
        };
      },
      release: () => {
        if (closed) return;
        closed = true; this.reservedBytes -= remaining; remaining = 0;
      },
    };
  }
  getStats() { return { limitBytes: this.limitBytes, allocatedBytes: this.allocatedBytes, reservedBytes: this.reservedBytes }; }

  // Reserve the complete transaction before any node can allocate. Tickets
  // consume disjoint allowances; closing the batch never frees claimed storage.
  reserveBatch(requests) {
    if (!(requests instanceof Map)) throw new TypeError('GPU batch requests must be a Map');
    const pending = new Map();
    let total = 0;
    for (const [key, bytes] of requests) {
      if (!key || !Number.isSafeInteger(bytes) || bytes <= 0) throw new RangeError('Invalid GPU batch request');
      total += bytes;
      if (!Number.isSafeInteger(total)) throw new RangeError('Unsafe GPU batch total');
      pending.set(key, bytes);
    }
    const reservation = total ? this.reserve(total) : null;
    let closed = false;
    return {
      take: key => {
        if (closed || !pending.has(key)) throw new Error('GPU batch ticket unavailable');
        const bytes = pending.get(key);
        let remaining = bytes, released = false;
        pending.delete(key);
        return {
          budget: this,
          bytes,
          isOpen: () => !closed && !released && remaining === bytes,
          claim: amount => {
            if (closed || released || !Number.isSafeInteger(amount) || amount <= 0 || amount > remaining) {
              throw new RangeError('Invalid GPU batch claim');
            }
            const release = reservation.claim(amount);
            remaining -= amount;
            return release;
          },
          // Keep unused capacity reserved until the transaction ends. This
          // prevents another transaction taking capacity needed by later nodes.
          release: () => { released = true; },
        };
      },
      release: () => {
        if (closed) return;
        closed = true;
        pending.clear();
        reservation?.release();
      },
    };
  }
}
