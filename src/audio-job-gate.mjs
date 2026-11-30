// One in-flight native audio operation per page. Cancellation invalidates UI
// results but cannot abort decodeAudioData/startRendering; release only on settlement.
export function createAudioJobGate(){
 let owner=null;
 return function acquire(){
  if(owner!==null)throw new Error("Another local audio job is still running; wait for it to finish, then retry.");
  const token={};owner=token;
  return ()=>{if(owner===token)owner=null;};
 };
}
export const acquireAudioJob=createAudioJobGate();
