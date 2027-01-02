export function cycleState(c,today,sessions){
 const day=d=>Date.parse(d+'T00:00:00Z')/86400000
 const elapsed=Math.max(0,Math.floor((day(today)-day(c.start))/7))
 const done=elapsed>=c.weeks
 const index=Math.min(elapsed,c.weeks-1)
 const days=Array.from({length:c.weeks},()=>new Set())
 for(const x of sessions){
 const w=Math.floor((day(x.date)-day(c.start))/7)
 if(days[w]&&x.date<=today&&x.cycleId===c.id&&c.id)days[w].add(x.date)
 }
 const count=days.slice(0,index).filter(a=>a.size>=2).length
 const block=Math.floor(index/4)
 const phase=index%4
 const work=phase===3?20:Math.min(40,25+Math.min(count,block+phase)*5)
 return {done,index,work,days:days[index].size,phase:['Bases','Stabilité','Contrôle','Récupération'][phase],block:['Appuis','Transitions','Enchaînements'][block],level:Math.min(count,block)}
}
export function sleepState(apple,manual){
 const ok=m=>Number.isFinite(m)&&m>0&&m<=1440
 const m=ok(+apple)?+apple:ok(manual*60)?Math.round(manual*60):0
 return {source:ok(+apple)?'Apple Santé':m?'Bilan':'Sommeil non reçu',minutes:m,floor:m&&m<360?7:m&&m<420?5:0}
}