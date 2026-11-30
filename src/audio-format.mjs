// Header hints only: never a substitute for actual native decoding.
export const HEADER_LIMIT = 65536;
export function inspectAudioHeader(input) {
  if (!(input instanceof ArrayBuffer)) throw new TypeError("Expected audio bytes");
  const b = new Uint8Array(input, 0, Math.min(input.byteLength, HEADER_LIMIT));
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const has = (p, s) => p >= 0 && p + s.length <= b.length &&
    [...s].every((c, i) => b[p+i] === c.charCodeAt(0));
  const result = (container, codec = null) => ({container, codec});
  if (has(0,"RIFF") && has(8,"WAVE")) {
    for (let p=12; p+8<=b.length;) {
      const size=v.getUint32(p+4,true), start=p+8;
      if (has(p,"fmt ") && size>=16 && start+16<=b.length) {
        let tag=v.getUint16(start,true);
        // Extensible WAV subtype only when the full standard GUID is present.
        if (tag===65534 && size>=40 && start+40<=b.length &&
            v.getUint16(start+16,true)>=22 &&
            v.getUint16(start+26,true)===0 &&
            v.getUint32(start+28,true)===0x00100000 &&
            v.getUint32(start+32,false)===0x800000aa &&
            v.getUint32(start+36,false)===0x00389b71) tag=v.getUint16(start+24,true);
        return result("WAV", tag===1?"PCM":tag===3?"IEEE float":null);
      }
      p=start+size+(size%2);
    }
    return result("WAV");
  }
  if (has(0,"fLaC")) return result("FLAC","FLAC");
  if (has(0,"OggS")) {
    if (b.length>=27 && b[4]===0 && (b[5]&2) && !(b[5]&1)) {
      const n=b[26], p=27+n;
      if (n && p<=b.length) {
        let len=0;
        for(let i=27;i<p;i++){len+=b[i];if(b[i]!==255)break;}
        if(len>=8 && p+len<=b.length && has(p,"OpusHead")) return result("Ogg","Opus");
        if(len>=7 && p+len<=b.length && b[p]===1 && has(p+1,"vorbis")) return result("Ogg","Vorbis");
      }
    }
    return result("Ogg");
  }
  if (has(0,"FORM") && (has(8,"AIFF")||has(8,"AIFC"))) return result("AIFF");
  if (has(4,"ftyp")) return result("ISO BMFF");
  let p=0;
  if(has(0,"ID3")) {
    if(b.length<10 || b[3]<2 || b[3]>4 || b.subarray(6,10).some(x=>x&128)) return result("ID3-tagged");
    p=10+(b[6]*2097152+b[7]*16384+b[8]*128+b[9])+((b[3]===4 && (b[5]&16))?10:0);
  }
  // Check two consecutive Layer III headers, not just an isolated sync word.
  const frame=(i)=>{
    if(i+4>b.length || b[i]!==255 || (b[i+1]&224)!==224 || (b[i+1]&6)!==2) return null;
    const version=(b[i+1]>>3)&3, rateIndex=(b[i+2]>>2)&3, bitrateIndex=b[i+2]>>4;
    if(version===1 || rateIndex===3 || bitrateIndex===0 || bitrateIndex===15 || (b[i+3]&3)===2) return null;
    const rates=[44100,48000,32000], rate=rates[rateIndex]/(version===3?1:version===2?2:4);
    const bitrate=(version===3?[0,32,40,48,56,64,80,96,112,128,160,192,224,256,320]:[0,8,16,24,32,40,48,56,64,80,96,112,128,144,160])[bitrateIndex];
    return {length:Math.floor((version===3?144000:72000)*bitrate/rate)+((b[i+2]>>1)&1),version,rate};
  };
  const first=frame(p), next=first&&frame(p+first.length);
  if(next && next.version===first.version && next.rate===first.rate) return result("MPEG audio","MP3");
  return result(p||has(0,"ID3")?"ID3-tagged":null);
}
export function formatHint(info) {
  return info.container ? info.container+(info.codec?" / "+info.codec:" (codec not identified)") : "Unidentified format";
}
export const conversionGuidance = "Native decoding may not support this recording or the file may be damaged. If needed, use a trusted offline audio editor to export a new PCM WAV (16-bit, 44.1 or 48 kHz); keep the original. No audio is uploaded.";
