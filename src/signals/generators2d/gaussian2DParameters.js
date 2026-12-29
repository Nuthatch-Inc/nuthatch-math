export function gaussian2DParameters(params = {}) {
  const result={amplitude:params.amplitude??1,centerX:params.centerX??0,centerY:params.centerY??0,
    sigmaX:params.sigmaX??16,sigmaY:params.sigmaY??16,rotation:params.rotation??0};
  for(const [key,value] of Object.entries(result)){
    if(!Number.isFinite(value))throw new RangeError(`2D Gaussian ${key} must be finite.`);
  }
  if(result.sigmaX<=0||result.sigmaY<=0)throw new RangeError('2D Gaussian standard deviations must be positive.');
  return result;
}
