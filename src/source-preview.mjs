// Local compatibility preview of already-decoded mono/stereo PCM. No second decode.
export const PREVIEW_RATE=22050, MAX_PREVIEW_FRAMES=720*PREVIEW_RATE;
export function encodeSourcePreview(buffer){
 const n=buffer.length,c=buffer.numberOfChannels,r=buffer.sampleRate;
 if(!Number.isInteger(n)||n<1||n>MAX_PREVIEW_FRAMES||![1,2].includes(c)||r!==PREVIEW_RATE)
  throw new RangeError("Compatibility preview requires bounded mono/stereo analysis PCM");
 const channels=Array.from({length:c},(_,i)=>buffer.getChannelData(i));
 if(channels.some(x=>!(x instanceof Float32Array)||x.length!==n))throw new RangeError("Invalid preview channels");
 let peak=1;
 for(const ch of channels)for(const x of ch){if(!Number.isFinite(x))throw new RangeError("Invalid preview sample");peak=Math.max(peak,Math.abs(x));}
 const scale=1/peak,bytes=new ArrayBuffer(44+n*c*2),v=new DataView(bytes);
 const str=(p,s)=>{for(let i=0;i<s.length;i++)v.setUint8(p+i,s.charCodeAt(i));};
 str(0,"RIFF");v.setUint32(4,bytes.byteLength-8,true);str(8,"WAVE");str(12,"fmt ");
 v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,c,true);
 v.setUint32(24,r,true);v.setUint32(28,r*c*2,true);v.setUint16(32,c*2,true);v.setUint16(34,16,true);
 str(36,"data");v.setUint32(40,n*c*2,true);
 for(let i=0;i<n;i++)for(let j=0;j<c;j++){const x=channels[j][i]*scale;v.setInt16(44+(i*c+j)*2,Math.round(x*(x<0?32768:32767)),true);}
 return {bytes,scale};
}
