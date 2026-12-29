import { circularApertureParameters } from './circularApertureParameters.js';

export function cassegrainParameters(params = {}) {
  const p = { ...circularApertureParameters(params), width2: params.width2 ?? 32 };
  if (!Number.isFinite(p.width2) || p.width2 < 0 || p.width2 > p.width) {
    throw new RangeError('Cassegrain inner diameter must be finite and between zero and the outer diameter.');
  }
  return p;
}

export function cassegrainShaderParameters(params = {}, prepared = false) {
  const p = cassegrainParameters(prepared ? {
    ...params,
    width: params.outerRadius == null ? undefined : 2 * params.outerRadius,
    width2: params.innerRadius == null ? undefined : 2 * params.innerRadius,
  } : params);
  const shader = {
    amplitude: p.amplitude,
    centerX: p.centerX,
    centerY: p.centerY,
    outerRadius: p.width / 2,
    innerRadius: p.width2 / 2,
  };
  // Shader arithmetic may flush subnormal values to zero. Reject that change
  // of geometry explicitly instead of silently returning a different aperture.
  const unrepresentable = Object.values(shader).some(value =>
    !Number.isFinite(Math.fround(value)) || (value !== 0 && Math.abs(value) < 2 ** -126));
  if (unrepresentable || shader.outerRadius === 0 || (p.width2 > 0 && shader.innerRadius === 0)) {
    throw new RangeError('Cassegrain parameters must be representable in GPU Float32.');
  }
  return shader;
}

export function cassegrainControlMetadata(metadata, parameters) {
  return metadata.map(parameter => {
    if (parameter.name === 'width') {
      return { ...parameter, min: Math.max(parameter.min, parameters.width2 ?? 32) };
    }
    if (parameter.name === 'width2') {
      return { ...parameter, max: Math.min(parameter.max, parameters.width ?? 64) };
    }
    return parameter;
  });
}
