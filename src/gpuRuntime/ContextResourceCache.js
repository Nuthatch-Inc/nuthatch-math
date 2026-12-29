// WebGL context identity survives loss; its resources do not.
export class ContextResourceCache {
  constructor(dispose = () => {}) {
    this.entries = new WeakMap();
    this.dispose = dispose;
  }

  get(gl) { return this.entries.get(gl)?.value; }

  delete(gl) {
    const entry = this.entries.get(gl);
    if (!entry) return false;
    this.entries.delete(gl);
    gl.canvas.removeEventListener('webglcontextlost', entry.onLost);
    this.dispose(entry.value);
    return true;
  }

  set(gl, value) {
    const entry = this.entries.get(gl);
    if (entry) {
      if (entry.value !== value) this.dispose(entry.value);
      entry.value = value;
      return;
    }
    const onLost = () => this.delete(gl);
    this.entries.set(gl, { value, onLost });
    gl.canvas.addEventListener('webglcontextlost', onLost, { once: true });
  }
}
