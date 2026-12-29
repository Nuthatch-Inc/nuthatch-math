/** Shared ownership for immutable noise samples and their computed extrema.
 * Eviction only releases the cache's reference; arrays held by callers stay valid.
 */
export class NoiseSampleCache {
  constructor({ maxBytes, maxEntries, sizeOf = entry => entry.samples.byteLength }) {
    this.maxBytes = maxBytes;
    this.maxEntries = maxEntries;
    this.sizeOf = sizeOf;
    this.entries = new Map();
    this.byteLength = 0;
  }

  get size() { return this.entries.size; }

  get(key) {
    const entry = this.entries.get(key);
    if (entry) {
      this.entries.delete(key);
      this.entries.set(key, entry);
    }
    return entry;
  }

  set(key, entry) {
    this.delete(key);
    const bytes = this.sizeOf(entry);
    // Oversize working arrays remain usable but are not retained globally.
    if (bytes > this.maxBytes) return;
    while (this.entries.size &&
      (this.byteLength + bytes > this.maxBytes || this.size >= this.maxEntries)) {
      this.delete(this.entries.keys().next().value);
    }
    this.entries.set(key, entry);
    this.byteLength += bytes;
  }

  delete(key) {
    const entry = this.entries.get(key);
    if (!entry) return;
    this.byteLength -= this.sizeOf(entry);
    this.entries.delete(key);
  }

  deleteSeed(seed) {
    for (const [key, entry] of this.entries) {
      if (entry.seed === seed || (entry.secondarySeed !== undefined && entry.secondarySeed === seed)) this.delete(key);
    }
  }

  clear() {
    this.entries.clear();
    this.byteLength = 0;
  }
}
