import { DCTOp } from './DCTOp.js';

export class InverseDCTOp extends DCTOp {
  static inverse = true;

  static getMetadata() {
    return {
      id: 'idct', name: 'Inverse Discrete Cosine Transform', symbol: '\\mathcal{C}_{2}^{-1}',
      description: 'Orthonormal DCT-III reconstructs samples from DCT-II coefficients, starting with DC.',
      category: 'Transform', docPath: '/operationdoc/idct.md', parameters: [],
      mathDefinition: String.raw`f[n]=\sum_{k=0}^{N-1}\allowbreak\sqrt{\frac{2-\delta_{k0}}{N}} C[k]\allowbreak\cos\frac{\pi(n+1/2)k}{N}`,
    };
  }
}
