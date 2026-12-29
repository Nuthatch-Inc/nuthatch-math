export const UNSET_CLIP_MIN = -1e38;
export const UNSET_CLIP_MAX = 1e38;

// An omitted limit is stored as null. Validate its effective value against
// the opposite limit just as we do for a number entered in the field.
export function clipParameters() {
  return [
    {
      name: 'a', displayName: 'Minimum (a)', type: 'number', step: 0.1,
      maxParameter: 'b', max: UNSET_CLIP_MAX,
      default: null, valueWhenEmpty: UNSET_CLIP_MIN,
      description: 'Blank uses −1e38',
    },
    {
      name: 'b', displayName: 'Maximum (b)', type: 'number', step: 0.1,
      minParameter: 'a', min: UNSET_CLIP_MIN,
      default: null, valueWhenEmpty: UNSET_CLIP_MAX,
      description: 'Blank uses 1e38',
    },
    {
      name: 'soft', displayName: 'Soft', type: 'boolean', default: false,
      description: 'Use soft clipping (tanh)',
    },
  ];
}

export function clipParameterError(params, gpu = false) {
  const a = params.a ?? UNSET_CLIP_MIN, b = params.b ?? UNSET_CLIP_MAX;
  if (!Number.isFinite(a) || !Number.isFinite(b) || a > b) {
    return 'Clip bounds must be finite and minimum must not exceed maximum';
  }
  if (params.soft !== undefined && typeof params.soft !== 'boolean') return 'Soft clipping must be a boolean';
  if (gpu && [a, b].some(v => !Number.isFinite(Math.fround(v)) || (v !== 0 && Math.fround(v) === 0))) return 'Clip bounds must fit the GPU floating-point range';
  return null;
}

export function validateClipBounds(params, gpu = false) {
  const error = clipParameterError(params, gpu);
  if (error) throw new RangeError(error);
}
