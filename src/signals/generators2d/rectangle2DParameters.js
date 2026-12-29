export function rectangle2DParameters(params = {}) {
  const result={amplitude:params.amplitude??1,centerX:params.centerX??0,centerY:params.centerY??0,
    width:params.width??64,height:params.height??64,rotation:params.rotation??0};
  for(const [key,value] of Object.entries(result)){
    if(!Number.isFinite(value))throw new RangeError(`Rectangular aperture ${key} must be finite.`);
  }
  if(result.width<=0||result.height<=0)throw new RangeError('Rectangular aperture dimensions must be positive.');
  return result;
}
