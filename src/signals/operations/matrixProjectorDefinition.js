export const projectorSpaces = {
  null: { label: 'Null space', inputSide: true, complement: true, formula: 'I-A^{+}A' },
  row: { label: 'Row space', inputSide: true, complement: false, formula: 'A^{+}A' },
  column: { label: 'Column space', inputSide: false, complement: false, formula: 'AA^{+}' },
  'left-null': { label: 'Left null space', inputSide: false, complement: true, formula: 'I-AA^{+}' },
};

export function projectorSpace(space = 'null') {
  if (typeof space !== 'string' || !Object.hasOwn(projectorSpaces, space)) throw new RangeError('Choose a matrix subspace.');
  return projectorSpaces[space];
}

export function matrixProjectorEquation(input, { space } = {}, latex = true) {
  const name = projectorSpace(space).label.replace(' space', '').toLowerCase();
  return latex ? `P_{\\text{${name}}}\\left(${input}\\right)` : `P[${name}](${input})`;
}
