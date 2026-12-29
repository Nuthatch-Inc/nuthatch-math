import { sincParameters } from '../generators/sincParameters.js';

function validateFinite(params) {
  for(const [key,value] of Object.entries(params)) {
    if(key!=='convention'&&!Number.isFinite(value))throw new RangeError(`Radial Bessel ${key} must be finite.`);
  }
  return params;
}
export function somb2DParameters(params={}) {
  const {amplitude,width,convention}=sincParameters(params,32);
  return validateFinite({amplitude,width,convention,centerX:params.centerX??0,centerY:params.centerY??0});
}
export function j0Bessel2DParameters(params={}) {
  return validateFinite({amplitude:params.amplitude??1,centerX:params.centerX??0,
    centerY:params.centerY??0,radialFrequency:params.radialFrequency??.05});
}

// Half-turns per pixel. Keep the product of the leading 11 bits and
// any integer radius through 8191 exact in a 24-bit Float32 mantissa.
export function radialBesselUniforms({ centerX = 0, centerY = 0, scale = 32, radialFrequency = .05 }, somb) {
  const rate = Math.abs(somb ? 1 / scale : 2 * radialFrequency);
  const step = Math.fround(rate) === 0 ? 1 : 2 ** (Math.floor(Math.log2(rate)) - 10);
  const high = Math.round(rate / step) * step;
  const x = Math.round(centerX), y = Math.round(centerY);
  return {
    u_centerX: x, u_centerY: y, u_residualX: x - centerX, u_residualY: y - centerY,
    u_rateHigh: high, u_rateLow: rate - high,
  };
}
