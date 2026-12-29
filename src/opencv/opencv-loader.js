// Applications may install a lazy provider, or supply the initialized
// OpenCV.js module directly. The library never chooses a download URL.
let provider;
export const OPENCV_LOAD_MESSAGE = 'Couldn’t load OpenCV for this calculation.';
export class OpenCVLoadError extends Error {
  constructor(cause) {
    super(OPENCV_LOAD_MESSAGE, { cause });
  }
}

export function setOpenCVProvider(value) {
  provider = value;
}

export function setOpenCV(cv) {
  if (typeof cv?.Mat !== 'function') throw new TypeError('Supply an initialized OpenCV.js module.');
  if (getCachedOpenCV() && getCachedOpenCV() !== cv) {
    throw new Error('OpenCV is already initialized in this JavaScript context.');
  }
  setOpenCVProvider({ getCachedOpenCV: () => cv, getOpenCV: async () => cv });
}

export function getCachedOpenCV() {
  return provider?.getCachedOpenCV() ?? null;
}

export function isOpenCVLoaded() {
  return getCachedOpenCV() !== null;
}

export async function getOpenCV() {
  if (!provider) throw new Error('Call setOpenCV(cv) with an initialized OpenCV.js module first.');
  return provider.getOpenCV();
}
