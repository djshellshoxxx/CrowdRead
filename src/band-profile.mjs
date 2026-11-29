// Imported numeric evidence is structurally validated, not independently measured.
export const BAND_POWER_VERSION="hann-band-power-v1";
export function validateBandProfile(p,duration){
 if(!p||p.version!==BAND_POWER_VERSION||!Number.isFinite(p.upperHz)||p.upperHz<4000||p.upperHz>20000||!Array.isArray(p.frames)||!p.frames.length||p.frames.length>4801)throw new RangeError("Invalid source band profile");
 let end=0;
 for(const f of p.frames){
  if(!f||!Number.isFinite(f.start)||!Number.isFinite(f.end)||Math.abs(f.start-end)>1e-6||f.end<=f.start||f.end-f.start>.2501||f.end>duration+1e-6)throw new RangeError("Invalid band frame times");
  if(f.powers!==null&&(!Array.isArray(f.powers)||f.powers.length!==3||f.powers.some(x=>!Number.isFinite(x)||x<0||x>2e77)))throw new RangeError("Invalid band powers");
  end=f.end;
 }
 if(Math.abs(end-duration)>1e-6)throw new RangeError("Incomplete band profile");
 return p;
}
