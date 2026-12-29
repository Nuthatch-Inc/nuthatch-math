import { chirp2DParameters } from './chirp2DParameters.js';

// Expand the translated/rotated quadratic in cycles, before Float32 upload.
// Uniform preparation only: all image samples are still evaluated on the GPU.
export function chirp2DCycleCoefficients(params) {
  const {centerX:x,centerY:y,chirpRateX:a,chirpRateY:b,rotation}=chirp2DParameters(params);
  const c=Math.cos(rotation),s=Math.sin(rotation);
  const xx=(a*c*c+b*s*s)/2,xy=(a-b)*s*c,yy=(a*s*s+b*c*c)/2;
  return {xx,xy,yy,x:-2*xx*x-xy*y,y:-xy*x-2*yy*y,
    constant:((xx*x+xy*y)*x+yy*y*y)%1};
}

// Fractional cycles as an unsigned 64-bit fraction (low word first).
// Power-of-two scaling preserves every available Float64 coefficient bit.
export function fractionalCycleWords(value) {
  const fraction=value%1, magnitude=Math.abs(fraction), base=4294967296;
  let high=Math.floor(magnitude*base),low=Math.floor((magnitude*base-high)*base);
  if(fraction<0){ low=(-low)>>>0; high=(~high+(low===0?1:0))>>>0; }
  return [low,high];
}
// Fraction of one 64-bit word unit, retained separately in Float32. Scaling
// before upload keeps tiny coefficients normal even when their value is <2^-64.
export function fractionalCycleTail(value) {
  const magnitude=Math.abs(value%1);
  return Math.sign(value)*(magnitude-Math.floor(magnitude*2**64)/2**64)*2**64;
}
export function setChirp2DPhaseUniforms(gl,locs,params) {
  setCycleUniforms(gl,locs,chirp2DCycleCoefficients(params));
}
// A translated carrier can have a phase far smaller than its displacement.
// Pack the few terms independently and propagate the low-word carry once.
export function packedCycle(value) {
  if (!Array.isArray(value)) return [...fractionalCycleWords(value), fractionalCycleTail(value)];
  let low = 0, high = 0, tail = 0;
  for (const term of value) {
    const [lo, hi] = fractionalCycleWords(term);
    low += lo;
    high += hi;
    tail += fractionalCycleTail(term);
  }
  return [low >>> 0, (high + Math.floor(low / 2 ** 32)) >>> 0, tail];
}
export function setCycleUniforms(gl,locs,{origin,step,...coefficients}) {
  if (origin) {
    gl.uniform2i(locs.u_waveOrigin, origin[0], origin[1]);
    if (step) gl.uniform4i(locs.u_waveStep, ...step);
    else gl.uniform4i(locs.u_waveStep, 0, 0, 0, 0);
  }
  for(const [name,value] of Object.entries(coefficients)) {
    const [low,high,tail]=packedCycle(value);
    gl.uniform2ui(locs[`u_cycles_${name}`],low,high);
    gl.uniform1f(locs[`u_tail_${name}`],tail);
  }
}
