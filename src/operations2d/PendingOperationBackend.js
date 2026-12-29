// Standalone synchronous operations can defer; the editor releases its input
// frames and evaluates the current tree once this initialization attempt settles.
export class PendingOperationBackend {
  constructor(backend, ready) {
    this.backend = backend;
    this.ready = ready;
  }
}
