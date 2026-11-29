// Manual ordinal review only; never an automated quality or popularity prediction.
export const LEVELS=Object.freeze(['Poor','Average','Good','Great','Fantastic']);
export const DIMENSIONS=Object.freeze([
 {id:'rhythm',name:'Rhythm & timing',prompt:'Beat/phase control and intentional cuts, offsets or tempo changes.'},
 {id:'phrasing',name:'Phrasing & structure',prompt:'Cue placement, section alignment, builds, releases and purposeful interruptions.'},
 {id:'blend',name:'Blend & sound quality',prompt:'Audible clashes, tonal fit, bass/EQ balance, level and headroom.'},
 {id:'selection',name:'Selection & identity',prompt:'Track fit, distinct musical voice, meaningful variety and curation.'},
 {id:'pacing',name:'Pacing & contrast',prompt:'Appropriate intensity, space, momentum and renewal for the intended slot.'},
 {id:'story',name:'Coherence & direction',prompt:'A recognizable journey, sustained groove, chapters or other intentional shape.'},
 {id:'creativity',name:'Creative moments',prompt:'Memorable combinations, surprises, restraint or transformations that serve the music.'},
 {id:'context',name:'Context & adaptability',prompt:'Fit to intended setting and audience; mark unknown if response or context is unavailable.'}
].map(Object.freeze));
export function review(ratings){
 if(!ratings||typeof ratings!=='object'||Array.isArray(ratings)||![Object.prototype,null].includes(Object.getPrototypeOf(ratings)))throw new TypeError('Expected rating record');
 const ids=new Set(DIMENSIONS.map(d=>d.id));
 for(const [id,n] of Object.entries(ratings))if(!ids.has(id)||!(n===null||(Number.isInteger(n)&&n>=0&&n<LEVELS.length)))throw new RangeError('Invalid rating: '+id);
 const rows=DIMENSIONS.map(d=>{const level=Object.hasOwn(ratings,d.id)?ratings[d.id]:null;return {...d,level,label:level===null?'Not reviewed':LEVELS[level]}});
 const known=rows.filter(r=>r.level!==null);
 return {rows,coverage:known.length,focus:known.filter(r=>r.level<2).sort((a,b)=>a.level-b.level)};
}
export function compare(a,b){const first=review(a),second=review(b);return first.rows.map((r,i)=>({id:r.id,steps:r.level===null||second.rows[i].level===null?null:second.rows[i].level-r.level}));}
