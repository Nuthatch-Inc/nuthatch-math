import { GpuFrameContextLostError } from './GpuFrameContextLostError.js';
import { SignalFramePool } from '../signals/SignalFramePool.js';
import { getSignalTextureRegion } from './readSignalRegion.js';
import { GpuFrameBudgetError } from './GpuFrameBudget.js';

const CLEAR_PIXEL = new Float32Array(4);

function createChannels(root, { dimensionX, dimensionY, width, height, channels }) {
  const targets = [];
  try {
    for (let i = 0; i < channels; i++) {
      const target = root.createSibling();
      if (!target) throw new Error('Could not allocate a GPU frame channel.');
      targets.push(target);
      target.allowNonSquare = width === dimensionX && height === dimensionY;
      target.resize(dimensionX, dimensionY);
      if (!target.isSupported || !target.accumTexture || target.width !== width || target.height !== height) {
        throw new Error('GPU frame allocation failed.');
      }
    }
    return targets;
  } catch (error) {
    const errors = [error];
    for (const target of targets) {
      try { target.dispose(); } catch (cleanupError) { errors.push(cleanupError); }
    }
    throw errors.length === 1 ? error : new AggregateError(errors, 'GPU allocation cleanup failed.');
  }
}

// Storage budget is shared across active and retired shape epochs. Published
// textures are never evaluator scratch; only an exclusive write lease copies in.
export class GpuSignalFrames {
  constructor({ root, sourceId, maxBytes, capacity = 3, budget }) {
    if (!root?.gl || !Number.isSafeInteger(maxBytes) || maxBytes <= 0) {
      throw new Error('GPU frames require a context and an explicit positive byte budget.');
    }
    if (!Number.isInteger(capacity) || capacity < 2) throw new Error('At least two GPU slots are required.');
    this.root = root;
    this.sourceId = sourceId;
    this.maxBytes = maxBytes;
    this.budget = budget;
    this.capacity = capacity;
    this.bytes = 0;
    this.currentPoolBytes = 0;
    this.requestedPoolBytes = 0;
    this.pressure = null;
    this.peakBytes = 0;
    this.allocations = 0;
    this.storageLedger = new Set();
    this.epoch = 0;
    this.pool = null;
    this.key = null;
    this.layout = null;
    this.closed = false;
    this.listeners = new Set();
    this.contextGeneration = 0;
    this.handleContextLost = () => {
      this.contextGeneration++;
      this.retire();
    };
    root.canvas.addEventListener('webglcontextlost', this.handleContextLost);
  }

  onAvailable(listener) {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  notifyAvailable = () => {
    if (this.closed || this.notificationPending) return;
    this.notificationPending = true;
    queueMicrotask(() => {
      this.notificationPending = false;
      if (!this.closed) for (const listener of this.listeners) listener();
    });
  };

  retire() {
    const old = this.pool;
    this.pool = null;
    this.key = null;
    this.layout = null;
    this.unsubscribe?.();
    this.unsubscribe = null;
    this.currentPoolBytes = 0;
    old?.close();
  }

  // One RGBA32F texture per authored channel in each retained slot.
  poolBytes(width, height, channels) {
    return width * height * 16 * channels * this.capacity;
  }

  tryPublish(input) {
    try { return this.publishReserved(input); }
    finally { input.poolReservation?.release(); }
  }

  publishReserved({ sources, dimensionX, dimensionY, poolReservation, ...metadata }) {
    if (this.closed) throw new Error('Cannot publish closed GPU frames.');
    if (this.root.contextLost || this.root.gl.isContextLost()) {
      this.retire();
      throw new Error('Cannot publish GPU frames while the context is lost.');
    }
    if (!Number.isInteger(dimensionX) || !Number.isInteger(dimensionY) || dimensionX < 1 || dimensionY < 1 || !sources?.length) {
      throw new Error('GPU frame dimensions and source channels are required.');
    }
    const width = sources[0].width;
    const height = sources[0].height;
    for (const source of sources) {
      if (source.gl !== this.root.gl || source.contextLost || !source.isSupported ||
          !source.accumTexture || !source.fbo || source.width !== width || source.height !== height ||
          source.dimX !== dimensionX || source.dimY !== dimensionY) {
        throw new Error(`GPU frame sources must share a valid context and exact data/storage dimensions: channel ${sources.indexOf(source)}, data ${source.dimX}x${source.dimY}, storage ${source.width}x${source.height}, expected data ${dimensionX}x${dimensionY}, storage ${width}x${height}.`);
      }
    }
    const requiredBytes = this.poolBytes(width, height, sources.length);
    const slotBytes = requiredBytes / this.capacity;
    this.requestedPoolBytes = requiredBytes;
    this.pressure = null;
    if (!Number.isSafeInteger(requiredBytes) || requiredBytes > this.maxBytes) {
      this.pressure = 'shape-exceeds-budget';
      throw new RangeError('GPU frame shape exceeds its configured byte budget.');
    }
    const key = `${dimensionX}:${dimensionY}:${width}:${height}:${sources.length}`;
    if (poolReservation && (poolReservation.budget !== this.budget ||
        poolReservation.bytes !== requiredBytes || !poolReservation.isOpen() || this.key === key)) {
      throw new Error('GPU pool reservation does not match this new allocation');
    }
    if (this.key !== key) {
      this.retire();
      if (this.bytes + requiredBytes > this.maxBytes) {
        this.pressure = 'retained-shapes';
        return null;
      }
      let reservation;
      try { reservation = poolReservation ?? this.budget?.reserve(requiredBytes); }
      catch (error) {
        if (error instanceof GpuFrameBudgetError) this.pressure = 'shared-budget';
        throw error;
      }
      const layout = { dimensionX, dimensionY, width, height, channels: sources.length, capacity: this.capacity };
      // Commit the full byte budget, but create only the first writer's
      // textures here so a failed first allocation rolls back the pool.
      let firstSlot = true;
      let pool;
      try { pool = new SignalFramePool({
        sourceId: this.sourceId,
        epoch: ++this.epoch,
        capacity: this.capacity,
        allocate: () => {
          const accumulators = firstSlot ? createChannels(this.root, layout) : [];
          firstSlot = false;
          this.bytes += slotBytes;
          this.peakBytes = Math.max(this.peakBytes, this.bytes);
          this.allocations += accumulators.length;
          const storage = { accumulators, bytes: slotBytes, epoch: this.epoch, readersByOwner: new Map(),
            releaseBudget: reservation?.claim(slotBytes) };
          this.storageLedger.add(storage);
          return storage;
        },
        dispose: storage => {
          const { accumulators } = storage;
          const errors = [];
          for (const accumulator of accumulators) {
            try { accumulator.dispose(); } catch (error) { errors.push(error); }
          }
          this.bytes -= slotBytes;
          this.storageLedger.delete(storage);
          storage.releaseBudget?.();
          if (this.closed && this.bytes === 0) this.root.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
          this.notifyAvailable();
          if (errors.length) throw new AggregateError(errors, 'GPU frame disposal failed.');
        },
      }); } finally { reservation?.release(); }
      this.pool = pool;
      this.currentPoolBytes = requiredBytes;
      this.layout = layout;
      this.key = key;
      this.unsubscribe = pool.onAvailable(this.notifyAvailable);
    }
    const pool = this.pool;
    const writer = pool.acquireWrite();
    if (!writer) { this.pressure = 'reader-slots'; return null; }
    let published = false;
    try {
      const gl = this.root.gl;
      const read = gl.getParameter(gl.READ_FRAMEBUFFER_BINDING);
      const draw = gl.getParameter(gl.DRAW_FRAMEBUFFER_BINDING);
      const scissor = gl.isEnabled(gl.SCISSOR_TEST);
      try {
        if (!writer.storage.accumulators.length) {
          writer.storage.accumulators = createChannels(this.root, this.layout);
          this.allocations += writer.storage.accumulators.length;
        }
        gl.disable(gl.SCISSOR_TEST);
        sources.forEach((source, index) => {
          const target = writer.storage.accumulators[index];
          target.zeroCentered = metadata.zeroCentered;
          gl.bindFramebuffer(gl.READ_FRAMEBUFFER, source.fbo);
          gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, target.fbo);
          const from = getSignalTextureRegion(source);
          const to = getSignalTextureRegion(target);
          if (from.x === to.x && from.y === to.y) {
            gl.blitFramebuffer(0, 0, width, height, 0, 0, width, height, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          } else {
            // Indexing is part of the publication contract, not just a label.
            // Relocate logical samples when the requested texture origin differs.
            const mask = gl.getParameter(gl.COLOR_WRITEMASK);
            try {
              gl.colorMask(true, true, true, true);
              gl.clearBufferfv(gl.COLOR, 0, CLEAR_PIXEL);
            } finally { gl.colorMask(...mask); }
            gl.blitFramebuffer(from.x, from.y, from.x + dimensionX, from.y + dimensionY,
              to.x, to.y, to.x + dimensionX, to.y + dimensionY, gl.COLOR_BUFFER_BIT, gl.NEAREST);
          }
          target.dataVersion++;
          // A blit copies every lane. Identify the phase correction on the
          // destination's own revision before making the frame available.
          if (source.hasPhaseTail) target.phaseTailVersion = target.dataVersion;
          if (source.hasPackedPhaseTail) target.packedPhaseTailVersion = target.dataVersion;
        });
      } finally {
        gl.bindFramebuffer(gl.READ_FRAMEBUFFER, read);
        gl.bindFramebuffer(gl.DRAW_FRAMEBUFFER, draw);
        if (scissor) gl.enable(gl.SCISSOR_TEST);
      }
      // Ordered same-context submission needs no CPU readback or gl.finish.
      const generation = this.contextGeneration;
      const frame = writer.publish({ ...metadata, dimensionX, dimensionY });
      published = true;
      return {
        frame,
        retain: (readerOwner = 'external') => {
          if (typeof readerOwner !== 'string' || !readerOwner) throw new Error('A reader owner label is required.');
          let active = true;
          // Storage siblings retain the context independently of the scratch
          // accumulator used to allocate them, which may already be disposed.
          const valid = () => active && generation === this.contextGeneration && !gl.isContextLost();
          if (!valid()) throw new GpuFrameContextLostError();
          const reader = pool.acquireRead(frame);
          const owners = reader.storage.readersByOwner;
          owners.set(readerOwner, (owners.get(readerOwner) ?? 0) + 1);
          return { ...reader, isValid: valid, release: () => {
            if (!active) throw new Error('GPU reader has already released its frame.');
            active = false;
            // Pool disposal can throw after releasing its reader. Accounting
            // must still drop this lease exactly once.
            try { reader.release(); }
            finally {
              const count = owners.get(readerOwner) - 1;
              if (count) owners.set(readerOwner, count);
              else owners.delete(readerOwner);
            }
          } };
        },
      };
    } catch (error) {
      if (!published) writer.abort();
      throw error;
    }
  }

  // Byte counts include unused capacity. Allocations count actual
  // textures created successfully over the owner's lifetime.
  getStats() {
    return { bytes: this.bytes, peakBytes: this.peakBytes, maxBytes: this.maxBytes,
      currentPoolBytes: this.currentPoolBytes, requestedPoolBytes: this.requestedPoolBytes,
      retainedBytes: this.bytes - this.currentPoolBytes, pressure: this.pressure,
      allocations: this.allocations, epoch: this.epoch, active: this.pool?.getStats() ?? null };
  }

  getAdmissionSnapshot() {
    let heldBytes = 0, currentHeldBytes = 0;
    for (const storage of this.storageLedger) {
      if (!storage.readersByOwner.size) continue;
      heldBytes += storage.bytes;
      if (this.pool && storage.epoch === this.epoch) currentHeldBytes += storage.bytes;
    }
    return { layout: this.layout ? { ...this.layout } : null, bytes: this.bytes,
      currentPoolBytes: this.currentPoolBytes, heldBytes, currentHeldBytes };
  }

  // Snapshot only, never consulted by rendering or publication. Do not sum
  // per-owner bytes: several owners may hold the same physical slot.
  getReaderStorage() {
    return [...this.storageLedger].filter(storage => storage.readersByOwner.size).map(storage => ({
      bytes: storage.bytes,
      readers: [...storage.readersByOwner].map(([owner, count]) => ({ owner, count })),
    }));
  }

  close() {
    if (this.closed) return;
    this.closed = true;
    this.pressure = null;
    this.requestedPoolBytes = 0;
    this.listeners.clear();
    try { this.retire(); }
    finally {
      if (this.bytes === 0) this.root.canvas.removeEventListener('webglcontextlost', this.handleContextLost);
    }
  }
}
