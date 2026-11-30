import {HEADER_LIMIT,inspectAudioHeader} from "./audio-format.mjs";

// Conservative header-declared metadata only. Unknown, unusual or inconsistent
// headers fall through to the existing native decoder and post-decode guard.
// This does not bound native decoder internals or authenticate container metadata.
export function declaredAudioSize(bytes){
 const hint=inspectAudioHeader(bytes);
 const n=Math.min(bytes.byteLength,HEADER_LIMIT),v=new DataView(bytes,0,n);
 const has=(p,s)=>p>=0&&p+s.length<=n&&[...s].every((c,i)=>v.getUint8(p+i)===c.charCodeAt(0));
 if(hint.container==="WAV"&&hint.codec){
  const end=v.getUint32(4,true)+8;
  if(end>bytes.byteLength||end<12)return null;
  let format=null;
  for(let p=12;p+8<=n&&p+8<=end;){
   const size=v.getUint32(p+4,true),start=p+8,next=start+size+(size%2);
   if(next>end)return null;
   if(has(p,"fmt ")&&size>=16&&start+16<=n){
    const channels=v.getUint16(start+2,true),rate=v.getUint32(start+4,true),align=v.getUint16(start+12,true),bits=v.getUint16(start+14,true);
    if(!channels||!rate||!bits||bits%8||align!==channels*bits/8||v.getUint32(start+8,true)!==rate*align)return null;
    format={channels,rate,align};
   }else if(has(p,"data")&&format){
    if(!size||size%format.align)return null;
    return {container:"WAV",channels:format.channels,rate:format.rate,frames:size/format.align};
   }
   p=next;
  }
 }
 if(hint.container==="FLAC"&&n>=42&&(v.getUint8(4)&127)===0&&v.getUint8(5)===0&&v.getUint16(6)===34){
  const rate=(v.getUint8(18)*4096)+(v.getUint8(19)*16)+(v.getUint8(20)>>4);
  const channels=((v.getUint8(20)>>1)&7)+1;
  const frames=(v.getUint8(21)&15)*4294967296+v.getUint32(22);
  if(rate&&frames)return {container:"FLAC",channels,rate,frames};
 }
 return null;
}
export function checkDeclaredBudget(bytes,{outputRate,maxSeconds,maxChannels,maxSamples}){
 if(![outputRate,maxSeconds,maxChannels,maxSamples].every(x=>Number.isFinite(x)&&x>=0)||!outputRate||!maxSeconds||!maxChannels)throw new RangeError("Invalid decode budget");
 const info=declaredAudioSize(bytes);
 if(!info)return;
 // One output sample per channel of slack for resampling endpoint rounding.
 const duration=info.frames/info.rate,lower=Math.max(0,Math.floor(duration*outputRate)-1);
 if(info.channels>maxChannels||duration>maxSeconds+1/outputRate||lower*info.channels>maxSamples)
  throw new RangeError("Declared "+info.container+" audio exceeds the pre-decode duration, channel or sample budget.");
}
