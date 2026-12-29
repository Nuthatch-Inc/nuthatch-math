/** Shared defaults for the unary and binary operation extension classes. */
export class OperationBase {
  constructor(params = {}) {
    this.params = params;
  }

  getParameterMetadata() {
    return [];
  }

  getParams() {
    return { ...this.params };
  }

  setParams(params) {
    Object.assign(this.params, params);
  }

  clone() {
    return new this.constructor(this.getParams());
  }

  /** Wrap the supplied channels without copying or inferring a real-only declaration. */
  createOutputSignal(real, imag, zeroCentered, name, isRealOnly) {
    return { real, imag, dimension: real.length, zeroCentered, isRealOnly, name };
  }
}
