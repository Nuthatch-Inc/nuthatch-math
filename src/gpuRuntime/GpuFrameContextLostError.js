// A frame can expire between a render and its layout or publication effect.
// Presentation may skip it during context recovery. Calculations and reads
// must still fail, and unrelated lease errors must always propagate.
export class GpuFrameContextLostError extends Error {
  constructor() { super('GPU frame context is lost.'); }
}
