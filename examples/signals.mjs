// Each example runs with JavaScript alone. This file needs no browser or data files.
import { generate1D } from '@nuthatch/math/generate1d';
import { operate1D } from '@nuthatch/math/operate1d';
import { toPolar } from '@nuthatch/math/complex';
import { computeSpectrogram } from '@nuthatch/math/analysis';
import { generate2D } from '@nuthatch/math/generate2d';
import { computeFFT2D } from '@nuthatch/math/imaging';
import { operate2D } from '@nuthatch/math/operate2d';

// A complex sinusoid makes one complete cycle every four samples.
const tone = generate1D({ type: 'complex-exponential', dimension: 12, zeroCentered: false,
  params: { width: 4 } });
const spectrum = operate1D({ operation: 'fft', input: tone });
const { magnitude } = toPolar(spectrum);
console.log('The strongest of the twelve Fourier bins is', magnitude.indexOf(Math.max(...magnitude)));

// Split the signal into three non-overlapping groups of four samples.
// Each group contains one cycle, so the power lies in bin 1 of each group.
const { data } = computeSpectrogram(tone.real, tone.imag, {
  windowLength: 4, hopSize: 4, window: 'rect',
});
console.log('Power in the first group of four samples', [...data.slice(0, 4)]);

// A phase tilt of one cycle across the pupil shifts the peak one column
// from the center. Compare the complex transform with the imaging operation.
const field = generate2D({ type: 'fourier-basis', rows: 4, cols: 8, params: { width: 8 } });
const { rows, cols, real, imag, zeroCentered } = field;
const focus = computeFFT2D({ rows, cols, real, imag, zeroCentered });
const amplitude = toPolar(focus).magnitude;
const peak = amplitude.indexOf(Math.max(...amplitude));
const psf = operate2D({ operation: 'psf-otf-mtf', params: { display: 'psf' }, input: field });
console.log('The strongest Fourier bin and the image peak have column indices',
  peak % cols, psf.real.indexOf(Math.max(...psf.real)) % cols);
