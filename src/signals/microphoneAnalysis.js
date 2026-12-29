// A browser AudioContext needs at least 8 kHz. Lower ranges use filtered integer
// decimation in the worklet, and all downstream timing uses the effective rate.
export function microphoneSampling(maxFrequency) {
  if (!Number.isFinite(maxFrequency) || maxFrequency < 500 || maxFrequency > 24000) {
    throw new Error('Microphone frequency limit must be 500–24000 Hz.');
  }
  const decimation = Math.max(1, Math.ceil(4000 / maxFrequency));
  return { decimation, contextRate: 2 * maxFrequency * decimation };
}
export function pianoFrequency(column, columns) {
  return 440 * 2 ** ((60 + column - Math.floor(columns / 2) - 69) / 12);
}
// Cap the musical span at 64 semitones; larger paintings give each note
// multiple painted columns. The FFT size and linear spectrum stay unchanged.
export function pianoNoteCount(paintingColumns) {
  if(!Number.isInteger(paintingColumns)||paintingColumns<1||paintingColumns>128)throw new Error('Piano display requires 1–128 columns.');
  return Math.min(paintingColumns,64);
}
const NOTE_NAMES=['C','C♯','D','D♯','E','F','F♯','G','G♯','A','A♯','B'];
export function pianoNoteName(column,columns) {
  const midi=60+column-Math.floor(columns/2);
  return `${NOTE_NAMES[((midi%12)+12)%12]}${Math.floor(midi/12)-1}`;
}

// Configuration-only description of the same note centers used by WASM.
// Missing sample rate describes the audible span before capture starts.
export function pianoDisplayRange(columns,sampleRate) {
  if(!Number.isInteger(columns)||columns<1||columns>128)throw new Error('Piano display requires 1–128 columns.');
  if(sampleRate!==undefined&&!(Number.isFinite(sampleRate)&&sampleRate>0))throw new Error('Piano range requires a positive sample rate.');
  let first=0,last=columns-1;
  while(first<columns&&pianoFrequency(first,columns)<20)first++;
  while(last>=first&&pianoFrequency(last,columns)>=(sampleRate===undefined?Infinity:sampleRate/2))last--;
  return last<first?null:{first,last,count:last-first+1,
    firstNote:pianoNoteName(first,columns),lastNote:pianoNoteName(last,columns),
    lowHz:pianoFrequency(first,columns),highHz:pianoFrequency(last,columns),
    lowestWindowMs:32000/pianoFrequency(first,columns)};
}
export function pianoHistorySize(columns, sampleRate) {
  if (columns === 0) return 0;
  if (!Number.isInteger(columns) || columns < 1 || columns > 128) throw new Error('Piano display requires 1–128 columns.');
  if (!Number.isFinite(sampleRate) || sampleRate <= 0) throw new Error('Piano analysis requires a positive finite sample rate.');
  let lowest = 0;
  while (lowest < columns && pianoFrequency(lowest, columns) < 20) lowest++;
  return Math.ceil(32 * sampleRate / pianoFrequency(lowest, columns));
}

// Semitone buckets have geometric half-step boundaries, not Hz midpoints.
export function pianoColumnForFrequency(frequency, columns) {
  if(!(frequency>0))return null;
  const notes=pianoNoteCount(columns);
  const note=Math.round(69+12*Math.log2(frequency/440))-60+Math.floor(notes/2);
  return note>=0&&note<notes&&pianoFrequency(note,notes)>=20?note*columns/notes:null;
}
