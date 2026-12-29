import { fmtExactLatex } from '../../equationFormatting.js';

export function usafTargetParameters(params = {}, dimX, dimY, gpu = false) {
  if ((dimX !== undefined || dimY !== undefined) && (![dimX,dimY].every(v=>Number.isInteger(v)&&v>=1&&v<=16384))) {
    throw new RangeError('USAF-style chart dimensions must be integers from 1 to 16384.');
  }
  const p={groups:params.groups??5,contrast:params.contrast??1};
  const width=params.startBarWidth??(dimX===undefined?undefined:Math.max(2,Math.floor(dimX/16)));
  if(width!==undefined)p.startBarWidth=width;
  if(!Number.isInteger(p.groups)||p.groups<1||p.groups>32||!Number.isFinite(p.contrast)||
      (width!==undefined&&(!Number.isInteger(width)||width<1||width>16384))) {
    throw new RangeError('USAF-style chart requires 1–32 integer groups, integer bar width 1–16384 and finite contrast.');
  }
  if(gpu&&(!Number.isFinite(Math.fround(p.contrast))||(p.contrast!==0&&Math.abs(p.contrast)<2**-126))) {
    throw new RangeError('USAF-style contrast must be representable in GPU Float32.');
  }
  return p;
}

// Integer layout only. The controls and retained raster API use the same
// half-up rounding and exact bottom-edge test as the shader below.
function targetRows(height, groups, startBarWidth) {
  const rows = [];
  let row = Math.floor(height / 10);
  for (let g = 0; g < groups; g++) {
    const width = Math.max(1, Math.round(startBarWidth / 2 ** g));
    if (row + 5 * width > height) break;
    rows.push({ row, width });
    row += 7 * width;
  }
  return rows;
}

export function usafTargetLayout(dimX, dimY, params = {}) {
  const { groups, startBarWidth, contrast } = usafTargetParameters(params, dimX, dimY);
  const rows = targetRows(dimY, groups, startBarWidth);
  // Both triplets occupy 12 widths. At the one-pixel limit each group
  // takes seven rows except the last, which needs only five.
  const maxWidth = Math.floor((dimX - Math.floor(dimX / 10)) / 12);
  const full = rows.filter(group => group.width <= maxWidth);
  const capacity = maxWidth ? Math.min(groups, Math.floor((dimY - Math.floor(dimY / 10) + 2) / 7)) : 0;
  let fitWidth;
  if (capacity > full.length) {
    // Wider bars never use fewer rows. Choose the largest first bar
    // that shows the maximum possible number of complete groups.
    let lo = 1, hi = maxWidth;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (targetRows(dimY, capacity, mid).length === capacity) lo = mid;
      else hi = mid - 1;
    }
    fitWidth = lo;
  }
  return { groups, contrast, periods: full.map(group => 2 * group.width),
    cropped: rows.length > full.length, capacity, fitWidth };
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 raster API; app and thumbnail
// use the shared GLSL below, without CPU field generation or release refinement.
// Integer rectangle-oracle comparisons verify both implementations separately.
export function usafTargetField(dimX,dimY,params={}) {
  const p=usafTargetParameters(params,dimX,dimY),real=new Float64Array(dimX*dimY);
  const xStart=Math.floor(dimX/10);
  for(const {row,width} of targetRows(dimY,p.groups,p.startBarWidth)) {
    for(let b=0;b<3;b++) {
      for(let y=row+2*b*width;y<row+(2*b+1)*width;y++) {
        real.fill(p.contrast,y*dimX+xStart,y*dimX+Math.min(dimX,xStart+5*width));
      }
      const x0=xStart+(7+2*b)*width;
      if(x0<dimX)for(let y=row;y<row+5*width;y++) {
        real.fill(p.contrast,y*dimX+x0,y*dimX+Math.min(dimX,x0+width));
      }
    }
  }
  return {real,imag:new Float64Array(real.length)};
}

// Coordinates are integer raster column/row, independent of the plot axes.
export const USAF_TARGET_GLSL = `
float usafTarget(vec2 pixel, vec2 dimensions, int groups, float startWidth, float contrast) {
  float xStart=floor(dimensions.x/10.0),row=floor(dimensions.y/10.0);
  float rawWidth=startWidth;
  for(int g=0;g<32;g++) {
    if(g>=groups)break;
    float w=max(1.0,floor(rawWidth+0.5));
    if(row+5.0*w>dimensions.y)break;
    if(pixel.y>=row&&pixel.y<row+5.0*w) {
      float x=pixel.x-xStart,y=pixel.y-row;
      bool horizontal=x>=0.0&&x<5.0*w&&mod(floor(y/w),2.0)==0.0;
      x-=7.0*w;
      bool vertical=x>=0.0&&x<5.0*w&&mod(floor(x/w),2.0)==0.0;
      return horizontal||vertical?contrast:0.0;
    }
    row+=7.0*w;rawWidth*=0.5;
  }
  return 0.0;
}
`;

export function usafTargetEquation(p,latex=false, formatNumber = fmtExactLatex) {
  const w=p.startBarWidth===undefined?(latex?'\\max(2,\\lfloor N_x/16\\rfloor)':'max(2,floor(Nx/16))'):(latex?formatNumber(p.startBarWidth):String(p.startBarWidth));
  const c=latex?formatNumber(p.contrast):String(p.contrast);
  if(!latex)return `${c} * 1[(column,row) ∈ T]; T is the union of paired three-bar groups g=0,…,${p.groups-1}, widths w_g=max(1,floor((${w})/2^g+0.5)), bar length 5w_g, gaps w_g; vertical triplet starts 7w_g to the right of the horizontal triplet; x0=floor(Nx/10), y0=floor(Ny/10), y_(g+1)=y_g+7w_g. Keep groups with y_g+5w_g≤Ny, clip at Nx.`;
  return `\\begin{gathered}f(c,r)=${c}\\mathbf{1}_{(c,r)\\in T}\\\\w_g=\\max(1,\\lfloor (${w})/2^g+1/2\\rfloor),\\quad 0\\le g<${p.groups}\\\\x_0=\\lfloor N_x/10\\rfloor,\\quad y_0=\\lfloor N_y/10\\rfloor,\\quad y_{g+1}=y_g+7w_g\\\\T=\\bigcup_{g:\\,y_g+5w_g\\le N_y}\\bigcup_{b=0}^{2}\\left(H_{g,b}\\cup V_{g,b}\\right)\\\\H_{g,b}=[x_0,x_0+5w_g)\\times[y_g+2bw_g,y_g+(2b+1)w_g)\\\\V_{g,b}=[x_0+(7+2b)w_g,x_0+(8+2b)w_g)\\times[y_g,y_g+5w_g)\\\\(c,r)\\in\\{0,\\ldots,N_x-1\\}\\times\\{0,\\ldots,N_y-1\\}\\end{gathered}`;
}
