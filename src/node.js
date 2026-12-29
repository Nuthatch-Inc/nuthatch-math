import { readFile } from 'node:fs/promises';
import { mathFactory } from './load.js';

export const createMath = mathFactory(() => new URL('../wasm/kissfft.wasm', import.meta.url), readFile);
