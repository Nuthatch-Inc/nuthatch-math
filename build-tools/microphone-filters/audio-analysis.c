#include <stdlib.h>
#include <math.h>

// DANGEROUS ALTERNATIVE CODEPATH: real-time causal FIR decimation cannot call
// the GPU signal-generator/window operators inside the audio worklet. Its fixed
// Blackman/sinc math is checked against independent direct convolution in
// microphoneDecimation.test.js, plus alias/clock checks in microphoneAnalysis.test.js.
// Integer decimation with a Blackman-windowed sinc. Only calculate the output
// samples we keep; history and coefficients are allocated once per capture.
typedef struct { int factor, size, position, phase; float *ring, *taps; } Decimator;
void destroy_decimator(Decimator *s) { if(s){free(s->ring);free(s->taps);free(s);} }
Decimator *create_decimator(int factor) {
  if(factor<2 || factor>8)return NULL;
  Decimator *s=calloc(1,sizeof(*s)); if(!s)return NULL;
  s->factor=factor;s->size=64*factor+1;
  s->ring=calloc(s->size,sizeof(float));s->taps=calloc(s->size,sizeof(float));
  if(!s->ring||!s->taps){destroy_decimator(s);return NULL;}
  double sum=0, cutoff=.45/factor;
  for(int i=0;i<s->size;i++){
    double x=i-(s->size-1)*.5, a=2*M_PI*i/(s->size-1);
    double sinc=x==0?2*cutoff:sin(2*M_PI*cutoff*x)/(M_PI*x);
    s->taps[i]=sinc*(.42-.5*cos(a)+.08*cos(2*a));sum+=s->taps[i];
  }
  for(int i=0;i<s->size;i++)s->taps[i]/=sum;
  return s;
}
// Return readiness independently from the (possibly zero) filtered value.
int decimator_push(Decimator *s,float value){
  s->ring[s->position]=value;s->position=(s->position+1)%s->size;
  if(++s->phase<s->factor)return 0;s->phase=0;return 1;
}
float decimator_output(Decimator *s){
  double value=0;int j=s->position;
  for(int i=0;i<s->size;i++){if(--j<0)j=s->size-1;value+=s->taps[i]*s->ring[j];}
  return value;
}

typedef struct { int length; float *real,*imag; double power; } Note;
typedef struct { int columns,capacity,channels,stereo,ready; double time; Note *notes; float *output; } Piano;
void destroy_piano(Piano *s){
  if(!s)return;
  if(s->notes)for(int i=0;i<s->columns;i++){free(s->notes[i].real);free(s->notes[i].imag);}
  free(s->notes);free(s->output);free(s);
}
// DANGEROUS ALTERNATIVE CODEPATH: these nonuniform, long-window note projections
// are intentionally separate from the short painted FFT. Cached Hann/sinusoid
// kernels avoid per-frame allocation and repeated trigonometry. Independent
// Hann/DFT projections, note/chord/DC and stereo/energy checks live in
// microphoneAnalysis.test.js and microphoneEnergyAttack.test.js.
Piano *create_piano(int columns,int capacity,int channels,int stereo,double rate){
  if(columns<1||columns>128||capacity<1||channels<1||channels>2||rate<1000||rate>48000)return NULL;
  Piano *s=calloc(1,sizeof(*s));if(!s)return NULL;
  s->columns=columns;s->capacity=capacity;s->channels=channels;s->stereo=stereo;
  s->notes=calloc(columns,sizeof(Note));s->output=calloc(columns,sizeof(float));
  if(!s->notes||!s->output){destroy_piano(s);return NULL;}
  for(int i=0;i<columns;i++){
    double frequency=440*pow(2,(60+i-columns/2-69)/12.0);
    // Frequencies outside audible/captured bandwidth remain unlit.
    if(frequency<20||frequency>=rate*.5)continue;
    Note *n=&s->notes[i];n->length=(int)ceil(32*rate/frequency);
    if(n->length>capacity){destroy_piano(s);return NULL;}
    n->real=calloc(n->length,sizeof(float));n->imag=calloc(n->length,sizeof(float));
    if(!n->real||!n->imag){destroy_piano(s);return NULL;}
    double scale=4.0/(n->length-1);
    for(int j=0;j<n->length;j++){
      double w=.5-.5*cos(2*M_PI*j/(n->length-1)), phase=2*M_PI*frequency*j/rate;
      n->real[j]=scale*w*cos(phase);n->imag[j]=-scale*w*sin(phase);
    }
  }
  return s;
}
float *piano_output(Piano *s){return s->output;}
void process_piano(Piano *s,const float *input,int valid,double time,double smoothing,double attack_smoothing){
  // Note analysis is capped at 30 Hz; the painted FFT keeps its requested rate.
  if(s->ready && time-s->time<1.0/30-1e-6)return;
  double alpha=!s->ready||smoothing<=0?1:-expm1(-fmax(0,time-s->time)/smoothing);
  double attack_alpha=!s->ready||attack_smoothing<=0?1:-expm1(-fmax(0,time-s->time)/attack_smoothing);
  for(int i=0;i<s->columns;i++){
    Note *n=&s->notes[i];double power=0;
    if(n->length && valid>=n->length){
      double ar=0,ai=0,br=0,bi=0;int offset=s->capacity-n->length;
      for(int j=0;j<n->length;j++){
        double a=input[offset+j],b=s->channels==2?input[s->capacity+offset+j]:a;
        if(!s->stereo)a=.5*(a+b);
        ar+=a*n->real[j];ai+=a*n->imag[j];
        if(s->stereo){br+=b*n->real[j];bi+=b*n->imag[j];}
      }
      power=s->stereo?.5*(ar*ar+ai*ai+br*br+bi*bi):ar*ar+ai*ai;
    }
    double blend=power>n->power?attack_alpha:alpha;
    n->power+=blend*(power-n->power);s->output[i]=sqrt(fmax(0,n->power));
  }
  s->time=time;s->ready=1;
}
