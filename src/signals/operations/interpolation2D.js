// Keep the identifiers used in saved operators and OpenCV separate from
// the names students see in the parameter menu, captions and equations.
const labels = {
  nearest: 'Nearest Neighbor',
  linear: 'Bilinear',
  cubic: 'Bicubic',
};

export function interpolation2DParameter({ includeNearest = false } = {}) {
  const methods = includeNearest ? ['nearest', 'linear', 'cubic'] : ['linear', 'cubic'];
  return {
    name: 'interpolation',
    displayName: 'Interpolation',
    type: 'select',
    options: methods.map(value => ({ value, label: labels[value] })),
    default: 'linear',
    description: 'Interpolation method',
  };
}

export function interpolation2DLabel(method, latex = false) {
  const value = method ?? 'linear';
  const label = Object.hasOwn(labels, value) ? labels[value] : String(value);
  // The equation formatters use \mathrm, which ignores ordinary spaces.
  return latex ? label.replaceAll(' ', '\\ ') : label;
}
