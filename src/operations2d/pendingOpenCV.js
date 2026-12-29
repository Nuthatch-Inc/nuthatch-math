import { PendingOperationBackend } from './PendingOperationBackend.js';

export function waitForOpenCV(ready, suspend) {
  if (suspend) throw new PendingOperationBackend('OpenCV', ready);
  ready.catch(error => console.error('OpenCV initialization failed:', error));
  return false;
}
