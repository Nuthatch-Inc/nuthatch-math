import { isPow2 } from '../fftDimension.js';

export class WalshLengthError extends RangeError {}

export function validateWalshOrder(order = 'sequency') {
  if (order !== 'sequency' && order !== 'hadamard') {
    throw new RangeError('Choose Sequency or Hadamard order for the Walsh–Hadamard transform.');
  }
  return order;
}

export function validateWalshLength(size) {
  if (!isPow2(size)) {
    throw new WalshLengthError(`Walsh–Hadamard needs a power-of-two length (1, 2, 4, 8, …). Received ${size}.`);
  }
  return size;
}

function checkIndex(index, size) {
  if (!Number.isInteger(index) || index < 0 || index >= size) {
    throw new RangeError('Walsh–Hadamard matrix index is outside the transform.');
  }
}

// Map the displayed row to the underlying Sylvester row. Its binary
// digits are the Gray code of the sequency index read in reverse.
export function walshRow(k, size, order = 'sequency') {
  validateWalshLength(size);
  checkIndex(k, size);
  if (validateWalshOrder(order) === 'hadamard') return k;
  let row = 0;
  for (let n = size; n > 1; n /= 2) {
    const high = Math.floor(k / 2);
    row = 2 * row + ((k ^ high) & 1);
    k = high;
  }
  return row;
}

// Each shared 1 bit selects the negative lower-right Sylvester block.
export function walshSign(row, column, size, order = 'sequency') {
  let natural = walshRow(row, size, order);
  checkIndex(column, size);
  let sign = 1;
  while (natural && column) {
    if (natural & column & 1) sign = -sign;
    natural = Math.floor(natural / 2);
    column = Math.floor(column / 2);
  }
  return sign;
}
