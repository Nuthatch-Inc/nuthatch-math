import { fractionalCycleWords, fractionalCycleTail } from './chirp2DPhase.js';

// Scalar uniform preparation for c[(x-centerX)^2+(y-centerY)^2]+constant cycles.
// Pixel evaluation stays in the shared quadratic GPU kernel.
export function radialQuadraticUniforms(c,centerX,centerY,constant=0) {
  const coefficients={xx:c,xy:0,yy:c,x:-2*c*centerX,y:-2*c*centerY,
    constant:constant+c*(centerX*centerX+centerY*centerY)};
  if(!Object.values(coefficients).every(Number.isFinite))
    throw new RangeError('Translated quadratic phase exceeds numerical range.');
  const uniforms={};
  for(const [key,value] of Object.entries(coefficients)) {
    uniforms[`u_cycles_${key}`]=fractionalCycleWords(value);
    uniforms[`u_tail_${key}`]=fractionalCycleTail(value);
  }
  return uniforms;
}
