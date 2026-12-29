// Runtime binding survives parameter spreads but is excluded from JSON saves.
export const LIVE_INPUT_SOURCE = Symbol('live input source');

// Source semantics are explicit even when one channel contains only zeros.
export const hasComplexLiveInput = params => params?.[LIVE_INPUT_SOURCE]?.getSnapshot()?.isRealOnly === false;
