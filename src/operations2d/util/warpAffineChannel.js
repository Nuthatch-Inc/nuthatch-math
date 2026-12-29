import { resampleChannels } from './resampleOpenCVChannel.js';

// The two planes of an image share one transform and one set of private
// working Mats. Each result is copied out before the next plane reuses dst.
// The matrix acts on offsets from the pivot, so its last column is the
// requested translation, without the adjustment for the image origin.
export function warpAffineChannels(cv, real, imag, rows, cols, input, matrix, interpolation, amplitude = 1) {
  const [a, b, tx, c, d, ty] = matrix;
  if (a === 1 && b === 0 && tx === 0 && c === 0 && d === 1 && ty === 0) {
    return resampleChannels(real, imag, input, null, amplitude);
  }
  const flag = interpolation === 'cubic' ? cv.INTER_CUBIC : cv.INTER_LINEAR;
  let transform, src, dst;
  try {
    transform = cv.matFromArray(2, 3, cv.CV_64FC1, matrix);
    src = new cv.Mat(rows, cols, cv.CV_64FC1);
    dst = new cv.Mat();
    return resampleChannels(real, imag, input, (channel, Output) => {
      src.data64F.set(channel);
      cv.chirpletWarpAffine(src, dst, transform, flag);
      return new Output(dst.data64F);
    }, amplitude);
  } finally {
    src?.delete();
    dst?.delete();
    transform?.delete();
  }
}
