import { fmtExactLatex } from '../equationFormatting.js';
import { rotatedCoordinatesEquation } from './rotatedCoordinatesEquation.js';

export const barChartWidth = p => p.barWidth * (4*p.numBars*(1-2**-p.numGroups)+p.numGroups-1);

export function barChartParameters(params={}, gpu=false) {
  const p={amplitude:params.amplitude??1,centerX:params.centerX??0,centerY:params.centerY??0,
    barWidth:params.barWidth??8,numGroups:params.numGroups??5,height:params.height??64,
    numBars:params.numBars??3,rotation:params.rotation??0};
  if(!Object.values(p).every(Number.isFinite)||p.barWidth<=0||p.height<=0) {
    throw new RangeError('Bar Chart requires finite parameters and positive width/height.');
  }
  if(!Number.isInteger(p.numGroups)||p.numGroups<1||p.numGroups>12||!Number.isInteger(p.numBars)||p.numBars<1||p.numBars>10) {
    throw new RangeError('Bar Chart requires 1–12 whole-number groups and 1–10 bars per group.');
  }
  const width=barChartWidth(p),smallest=p.barWidth*2**(1-p.numGroups);
  if(!Number.isFinite(width)||smallest===0)throw new RangeError('Bar Chart geometry exceeds the numerical range.');
  if(gpu&&[...Object.values(p),width,smallest,p.height/2].some(v=>!Number.isFinite(Math.fround(v))||(v!==0&&Math.abs(v)<2**-126))) {
    throw new RangeError('Bar Chart geometry must be representable in GPU Float32.');
  }
  return p;
}

// DANGEROUS ALTERNATIVE CODEPATH: retained Float64 model API; app live/saved
// evaluation stays on the GPU. Independent painted-interval and compiled-GPU
// checks cover this model; it is not a refinement on mouse release.
export function barChartValue(localX,localY,p,totalWidth) {
  if(Math.abs(localY)>p.height/2)return 0;
  const position=localX+totalWidth/2;
  if(position<0||position>=totalWidth)return 0;
  let cursor=0,w=p.barWidth;
  for(let g=0;g<p.numGroups;g++) {
    const groupWidth=2*p.numBars*w,offset=position-cursor;
    if(offset>=0&&offset<groupWidth)return Math.floor(offset/w)%2===0?p.amplitude:0;
    cursor+=groupWidth+p.barWidth;w*=.5;
  }
  return 0;
}

// Shared by live/saved analytic generation and thumbnail export. Half-open
// bar intervals give one owner to horizontal boundaries; vertical ends include
// their edge. Rotation/layout scalars are prepared once per draw by the caller.
export const BAR_CHART_GLSL = `
float barChart(vec2 point,vec2 center,vec2 direction,float barWidth,float height,
               float groups,float bars,float totalWidth,float amplitude) {
  vec2 d=point-center;
  float x=dot(d,direction);
  float y=dot(d,vec2(-direction.y,direction.x));
  if(abs(y)>height*0.5)return 0.0;
  float position=x+totalWidth*0.5;
  if(position<0.0||position>=totalWidth)return 0.0;
  float cursor=0.0,w=barWidth;
  for(int g=0;g<12;g++) {
    if(float(g)>=groups)break;
    float groupWidth=2.0*bars*w,offset=position-cursor;
    if(offset>=0.0&&offset<groupWidth)return mod(floor(offset/w),2.0)==0.0?amplitude:0.0;
    cursor+=groupWidth+barWidth;w*=0.5;
  }
  return 0.0;
}
`;

export function barChartEquation(p,variables=['x','y'],latex=false, formatNumber = fmtExactLatex) {
  const f=latex?formatNumber:String;
  const [u,v]=rotatedCoordinatesEquation(p,variables,latex,f);
  const width=f(barChartWidth(p)),height=f(p.height),w=f(p.barWidth),a=f(p.amplitude);
  if(!latex)return `${a} * Σ(g=0..${p.numGroups-1}) Σ(k=0..${p.numBars-1}) 1[s_g+2kw_g ≤ x'+${width}/2 < s_g+(2k+1)w_g] * 1[|y'| ≤ ${height}/2]; w_g=${w}/2^g; s_g=${w}*(4*${p.numBars}*(1-2^-g)+g); x'=${u}; y'=${v}`;
  return `\\begin{gathered}${a}\\sum_{g=0}^{${p.numGroups-1}}\\sum_{k=0}^{${p.numBars-1}}\\mathbf{1}_{s_g+2kw_g\\le x'+${width}/2<s_g+(2k+1)w_g}\\,\\mathbf{1}_{|y'|\\le ${height}/2}\\\\w_g=\\frac{${w}}{2^g},\\quad s_g=${w}\\left(4\\cdot${p.numBars}(1-2^{-g})+g\\right)\\\\x'=${u},\\quad y'=${v}\\end{gathered}`;
}
