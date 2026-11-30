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
// Ogg identification packets declare channels but not total decoded duration.
// Inspect only a complete first BOS packet within the existing bounded header
// window. No claim about later chained streams, CRCs or native allocations.
function declaredOggChannels(bytes,codec){
 const n=Math.min(bytes.byteLength,HEADER_LIMIT),v=new DataView(bytes,0,n);
 if(n<28||v.getUint8(4)!==0||v.getUint8(5)!==2||v.getUint32(18,true)!==0)return null;
 const segments=v.getUint8(26),p=27+segments;
 if(!segments||p>n)return null;
 let len=0,complete=false,pageBytes=0;
 for(let i=27;i<p;i++){
  const lace=v.getUint8(i);pageBytes+=lace;
  if(!complete){len+=lace;complete=lace<255;}
 }
 if(!complete||p+pageBytes>n)return null;
 if(codec==="Vorbis"){
  if(len!==30||v.getUint32(p+7,true)!==0||!v.getUint32(p+12,true))return null;
  const blocks=v.getUint8(p+28),small=blocks&15,large=blocks>>4;
  if(small<6||large>13||small>large||v.getUint8(p+29)!==1)return null;
  return v.getUint8(p+11)||null;
 }
 if(codec==="Opus"){
  if(len<19||v.getUint8(p+8)!==1)return null;
  const channels=v.getUint8(p+9),family=v.getUint8(p+18);
  if(!channels)return null;
  if(family===0)return len===19&&channels<=2?channels:null;
  if(family!==1&&family!==255)return null;
  if((family===1&&channels>8)||len!==21+channels)return null;
  const streams=v.getUint8(p+19),coupled=v.getUint8(p+20),decoded=streams+coupled;
  if(!streams||coupled>streams||decoded>255)return null;
  for(let i=0;i<channels;i++){
   const map=v.getUint8(p+21+i);
   if(map!==255&&map>=decoded)return null;
  }
  return channels;
 }
 return null;
}

export function checkDeclaredBudget(bytes,{outputRate,maxSeconds,maxChannels,maxSamples}){
 if(![outputRate,maxSeconds,maxChannels,maxSamples].every(x=>Number.isFinite(x)&&x>=0)||!outputRate||!maxSeconds||!maxChannels)throw new RangeError("Invalid decode budget");
 const hint=inspectAudioHeader(bytes);
 if(hint.container==="Ogg"&&hint.codec){
  const channels=declaredOggChannels(bytes,hint.codec);
  if(channels!==null&&channels>maxChannels)
   throw new RangeError("Declared Ogg audio exceeds the pre-decode channel budget.");
 }
 const info=declaredAudioSize(bytes);
 if(!info)return;
 // One output sample per channel of slack for resampling endpoint rounding.
 const duration=info.frames/info.rate,lower=Math.max(0,Math.floor(duration*outputRate)-1);
 if(info.channels>maxChannels||duration>maxSeconds+1/outputRate||lower*info.channels>maxSamples)
  throw new RangeError("Declared "+info.container+" audio exceeds the pre-decode duration, channel or sample budget.");
}
