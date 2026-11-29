// English UI strings for workspace and analysis state. Existing Phase 0
// chart labels and static copy still require migration before complete i18n.
export const en = {
  themes:{system:"System",dark:"Lab Dark",light:"Lab Light",contrast:"High Contrast","color-safe":"Color-Blind Safe"},
  stages:{idle:"Idle · 0 tracks",decoding:"Decoding · duration unknown",features:"Analyzing features",estimating:"Estimating techniques, BPM and key · duration unknown",complete:"Complete · 1 of 1 tracks",failed:"Failed · 0 of 1 tracks",cancelled:"Cancelled"},
  noTrack:"No track selected",track:(name:string)=>"Track: "+name,
  featureProgress:(n:number)=>"Analyzing features · "+n+"% of feature stage",
  saved:"Workspace preferences saved locally",defaults:"Default workspace preferences · not yet saved",unavailable:"Preferences session only · local storage unavailable",
  project:(n:number)=>"Audio, set plans, technique reviews and "+n+" observation"+(n===1?"":"s")+": session only. Export observations before leaving.",
  storageUnknown:"Browser storage estimate unavailable",
  storage:(usage:string,quota:string)=>"Origin storage estimate: "+usage+" / "+quota+" MiB (all apps on this origin)",
  theme:(name:string)=>"Theme: "+name,
  noAudio:"No audio loaded.",cancelled:"Cancelled. Current decoder must finish before another file can load.",cleared:"Cleared.",
  invalidFile:"Choose a non-empty audio file of at most 128 MiB.",
  decoding:(name:string)=>"Decoding locally: "+name,
  wave:"Waveform ready; analysing features…",features:(n:number)=>"Analysing features locally: "+n+"%",
  estimating:"Features ready; estimating techniques, BPM and key…",analyzing:"Analysing locally…",
  complete:(name:string)=>"Analysis complete (experimental): "+name,
  error:(message:string)=>"Analysis failed: "+message,workerError:"Analysis worker failed.",
  unable:(message:string)=>"Unable to analyse file: "+message,
  unsupported:"Unsupported audio or browser",limit:"Decoded audio exceeds the duration, channel or sample limit.",
  duration:"Duration —",unknownTempo:"Unknown — insufficient periodicity",unknownKey:"Unknown — insufficient tonal evidence",
  primary:"Primary: ",alternative:"Alternative: "
} as const;
