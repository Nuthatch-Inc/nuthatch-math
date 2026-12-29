import {generatorWidth} from './generatorWidth.js';

export function doubleSlitParameters(params={}) {
  const result={amplitude:params.amplitude??1,center:params.center??0,
    width:generatorWidth('double-slit',params.width),slitWidth:params.slitWidth??8};
  if(!Number.isFinite(result.amplitude)||!Number.isFinite(result.center))throw new RangeError('Double Slit amplitude and center must be finite.');
  if(!Number.isFinite(result.slitWidth)||result.slitWidth<=0)throw new RangeError('Slit width must be positive and finite.');
  return result;
}
