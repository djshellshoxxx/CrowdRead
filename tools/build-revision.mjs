import {execFileSync} from "node:child_process";
// Checkout identifier, not a signature or reproducible-build attestation.
export function cleanBuildRevision(cwd=process.cwd()){
  const git=(...args)=>execFileSync("git",args,{cwd,encoding:"utf8",stdio:["ignore","pipe","ignore"],timeout:10000}).trim();
  try{
    if(git("rev-parse","--show-prefix")!=="")return null;
    const revision=git("rev-parse","--verify","HEAD");
    if(!/^[a-f0-9]{40}$/.test(revision))return null;
    if(git("status","--porcelain","--untracked-files=normal")!=="")return null;
    return git("rev-parse","--verify","HEAD")===revision?revision:null;
  }catch{return null;}
}
