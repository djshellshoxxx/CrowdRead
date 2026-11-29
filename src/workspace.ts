import { en } from "./strings";
type Theme = keyof typeof en.themes;
type Width = "compact"|"standard"|"wide";
type Stage = keyof typeof en.stages;
type Preferences = {theme:Theme;libraryWidth:Width;inspectorWidth:Width;libraryCollapsed:boolean;inspectorCollapsed:boolean};
const key="crowdread.workspace.v1";
const initial:Preferences={theme:"system",libraryWidth:"standard",inspectorWidth:"standard",libraryCollapsed:false,inspectorCollapsed:false};
const el=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T;
const validTheme=(v:unknown):v is Theme=>typeof v==="string"&&Object.hasOwn(en.themes,v);
const validWidth=(v:unknown):v is Width=>v==="compact"||v==="standard"||v==="wide";
export function initWorkspace(){
  let prefs={...initial},saveMessage:string=en.defaults;
  try{
    const raw=localStorage.getItem(key);
    if(raw){
      const p=JSON.parse(raw);
      if(p&&typeof p==="object"){
        prefs={theme:validTheme(p.theme)?p.theme:initial.theme,libraryWidth:validWidth(p.libraryWidth)?p.libraryWidth:initial.libraryWidth,inspectorWidth:validWidth(p.inspectorWidth)?p.inspectorWidth:initial.inspectorWidth,libraryCollapsed:p.libraryCollapsed===true,inspectorCollapsed:p.inspectorCollapsed===true};
        saveMessage=en.saved;
      }
    }
  }catch{saveMessage=en.unavailable;}
  const system=matchMedia("(prefers-color-scheme: light)"),workspace=el("workspace"),theme=el<HTMLSelectElement>("workspace-theme");
  function apply(){
    const resolved=prefs.theme==="system"?(system.matches?"light":"dark"):prefs.theme;
    document.documentElement.dataset.theme=resolved;
    theme.value=prefs.theme;el("theme-state").textContent=en.theme(en.themes[resolved]);
    for(const panel of ["library","inspector"] as const){
      const collapsed=prefs[panel+"Collapsed" as "libraryCollapsed"|"inspectorCollapsed"];
      const width=prefs[panel+"Width" as "libraryWidth"|"inspectorWidth"];
      workspace.dataset[panel+"Collapsed"]=String(collapsed);
      workspace.dataset[panel+"Width"]=width;
      const button=el<HTMLButtonElement>(panel+"-toggle");
      const body=el(panel+"-panel");
      if(collapsed&&(body.contains(document.activeElement)||el(panel+"-size").contains(document.activeElement)))button.focus();
      button.setAttribute("aria-expanded",String(!collapsed));body.hidden=collapsed;
      el<HTMLSelectElement>(panel+"-width").value=width;
    }
    el("preference-state").textContent=saveMessage;
    window.dispatchEvent(new Event("crowdread:theme"));
  }
  function save(){
    try{localStorage.setItem(key,JSON.stringify(prefs));saveMessage=en.saved;}catch{saveMessage=en.unavailable;}
    apply();
  }
  theme.addEventListener("change",()=>{if(validTheme(theme.value)){prefs.theme=theme.value;save();}});
  for(const panel of ["library","inspector"] as const){
    const collapseKey=panel==="library"?"libraryCollapsed":"inspectorCollapsed";
    const widthKey=panel==="library"?"libraryWidth":"inspectorWidth";
    el(panel+"-toggle").addEventListener("click",()=>{prefs[collapseKey]=!prefs[collapseKey];save();});
    const select=el<HTMLSelectElement>(panel+"-width");
    select.addEventListener("change",()=>{if(validWidth(select.value)){prefs[widthKey]=select.value;save();}});
  }
  system.addEventListener("change",()=>{if(prefs.theme==="system")apply();});
  window.addEventListener("crowdread:observations",event=>{
    const count=(event as CustomEvent<number>).detail;
    if(Number.isSafeInteger(count)&&count>=0)el("project-state").textContent=en.project(count);
  });
  el("project-state").textContent=en.project(0);
  async function estimate(){
    try{
      const result=await navigator.storage?.estimate();
      if(typeof result?.usage!=="number"||typeof result.quota!=="number")throw Error();
      const number=new Intl.NumberFormat(undefined,{maximumFractionDigits:1});
      el("storage-state").textContent=en.storage(number.format(result.usage/1048576),number.format(result.quota/1048576));
    }catch{el("storage-state").textContent=en.storageUnknown;}
  }
  apply();void estimate();
  return {
    setStage(stage:Stage,name?:string,progress?:number){
      const bar=el<HTMLProgressElement>("analysis-progress");
      if(name!==undefined||stage==="idle"||stage==="cancelled")el("analysis-file").textContent=name===undefined?en.noTrack:en.track(name);
      const percent=typeof progress==="number"&&Number.isFinite(progress)?Math.round(Math.max(0,Math.min(1,progress))*100):undefined;
      if(stage==="complete")bar.value=100;
      else if(stage==="idle"||stage==="failed"||stage==="cancelled")bar.value=0;
      else if(stage==="features"&&percent!==undefined)bar.value=percent;
      else bar.removeAttribute("value");
      el("analysis-stage").textContent=stage==="features"&&percent!==undefined?en.featureProgress(percent):en.stages[stage];
      bar.setAttribute("aria-valuetext",el("analysis-stage").textContent??"");
    }
  };
}
