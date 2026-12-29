import { createEngine } from './engine.js';

// An ordinary import never starts a download or switches engines mid-session.
export const { computeFFT1D, computeFFT2D, incoherentPSF, pupilToPsfOtfMtf } = createEngine('fft.js');
