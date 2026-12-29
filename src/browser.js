import { mathFactory } from './load.js';

export const createMath = mathFactory(() => new URL('../wasm/kissfft.wasm', import.meta.url), async url => {
  const response = await fetch(url);
  if (!response.ok) throw new Error('Could not load KissFFT (HTTP ' + response.status + ').');
  return response.arrayBuffer();
});
