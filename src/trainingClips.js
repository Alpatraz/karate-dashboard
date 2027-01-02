export const album='Entraînement'
export const catalog={
 squat:['Squat','Renforcement','Descends à hauteur confortable. Pousse le sol, genoux dans l’axe des pieds.'],
 lunge:['Fente contrôlée','Renforcement','Petit pas, descends sans impact. Alterne lentement.'],
 plank:['Planche','Renforcement','Aligne épaules, bassin et chevilles. Respire, relâche dès que tu perds la position.'],
 push:['Pompes','Puissance du haut du corps','Contrôle la descente. Repousse sans verrouiller les coudes, trois répétitions puis repos.'],
 punch:['Poings alternés','Puissance du haut du corps','Trois frappes par côté dans le vide. Garde les coudes souples et reviens en garde.'],
 rise:['Squat dynamique','Puissance du bas du corps','Remonte rapidement sans sauter, redescends lentement. Trois répétitions.'],
 jump:['Saut vertical','Pliométrie','Trois petits sauts à deux pieds. Stabilise chaque réception sans bruit.'],
 kick:['Chambre et coup de pied','Souplesse des coups de pied','Monte doucement le genou, déplie partiellement et ramène. Alterne sans forcer la hauteur.'],
 hip:['Mobilité des hanches','Hanches et adducteurs','Ouvre doucement la hanche, dans une amplitude confortable.'],
 stretch:['Étirement doux','Étirements','Garde une tension légère et indolore, sans rebond.'],
 calf:['Mollets','Renforcement','Monte sur les pointes puis redescends lentement.'],
 row:['Tirage','Renforcement','Ramène les coudes vers la taille avec une résistance légère, épaules relâchées.']
}
const range=a=>Math.max(...a)-Math.min(...a)
function angle(a,b,c){
 const x=Math.atan2(a.y-b.y,a.x-b.x)-Math.atan2(c.y-b.y,c.x-b.x)
 return Math.round(Math.acos(Math.cos(x))*180/Math.PI)
}
export function classify(frames){
 const rows=[]
 for(const p of frames){
 if(!p)continue
 const good=i=>p[i]&&p[i].visibility>=.6
 const sides=[0,1].filter(j=>[11,23,25,27].every(i=>good(i+j)))
 if(!sides.length)continue
 const j=sides[0],s=p[11+j],h=p[23+j],k=p[25+j],a=p[27+j]
 const size=Math.hypot(s.x-h.x,s.y-h.y)
 if(size<.09)continue
 const knees=sides.map(n=>angle(p[23+n],p[25+n],p[27+n]))
 const elbows=sides.filter(n=>good(13+n)&&good(15+n)).map(n=>angle(p[11+n],p[13+n],p[15+n]))
 rows.push({flat:Math.abs(s.y-h.y)<size*.5&&Math.abs(a.y-h.y)<size*.85,hip:h.y,ankle:a.y,size,knee:Math.min(...knees),diff:range(knees),elbow:elbows[0],raised:sides.some(n=>p[27+n].y<p[23+n].y+size*.36),footX:a.x})
 }
 if(rows.length<6||rows.length<frames.length*.55)return ''
 const arr=k=>rows.map(r=>r[k]).filter(Number.isFinite)
 const count=k=>rows.filter(x=>x[k]).length
 const size=arr('size').sort((a,b)=>a-b)[Math.floor(rows.length/2)]
 const elbow=arr('elbow'),bend=arr('knee')
 if(count('flat')>rows.length*.8){
 if(elbow.length>=5&&range(elbow)>42)return 'push'
 if(range(bend)<15&&Math.min(...bend)>145&&range(arr('hip'))<size*.14)return 'plank'
 return ''
 }
 if(count('flat')||range(arr('size'))>size*.42)return ''
 if(count('raised')>=2&&count('raised')<rows.length*.85)return 'kick'
 if(range(arr('ankle'))>size*.22&&range(arr('hip'))>size*.35&&range(arr('footX'))<size*.22&&rows.some(r=>r.ankle<Math.max(...arr('ankle'))-size*.2&&r.hip<Math.max(...arr('hip'))-size*.25))return 'jump'
 if(range(bend)>35&&Math.min(...bend)<125&&range(arr('hip'))>size*.2&&range(arr('ankle'))<size*.18){
 if(rows.filter(r=>r.diff>36).length>=2)return 'lunge'
 if(rows.some((r,i)=>i>0&&rows[i-1].hip-r.hip>size*.29&&r.knee-rows[i-1].knee>30))return 'rise'
 return 'squat'
 }
 if(range(arr('hip'))>size*.055&&range(arr('hip'))<size*.21&&range(bend)<15&&Math.min(...bend)>152&&range(arr('ankle'))>size*.045&&range(arr('footX'))<size*.09&&rows.filter(r=>Math.abs((r.hip-r.ankle)-(rows[0].hip-rows[0].ankle))<size*.04).length>rows.length*.8&&frames.filter(p=>p&&p[31].visibility>=.6&&p[32].visibility>=.6).length>=6&&range(frames.filter(p=>p&&p[31].visibility>=.6).map(p=>p[31].y))<size*.04)return 'calf'
 if(elbow.length>=6&&range(elbow)>65&&Math.max(...elbow)>150&&range(arr('hip'))<size*.22&&range(bend)<25&&frames.filter(p=>p&&[0,1].some(j=>p[15+j].visibility>.6&&Math.abs(p[15+j].y-p[11+j].y)<size*.42&&Math.abs(p[15+j].x-p[11+j].x)>size*.72)).length>=2)return 'punch'
 return ''
}
export function attach(plan,files,goal,offset,limited){
 if(!plan||limited)return plan
 const clips=files.filter(f=>f.album===album&&f.fileId&&!f.excluded).flatMap(f=>(f.clips||[]).filter(c=>Object.hasOwn(catalog,c.kind)).map(c=>({...c,id:f.fileId,title:f.titre})))
 const seen=new Set()
 const flow=plan[4].map(x=>[...x])
 let last=null,index=0
 for(const x of flow){
 const phase=x[3].split(' · ')[0]
 const mobility=phase==='Étirements'
 if(!mobility&&!['Renforcement','Puissance du haut du corps','Puissance du bas du corps','Pliométrie'].includes(phase))continue
 if(phase==='Pliométrie'&&x[0].includes('sans saut'))continue
 const second=mobility?/droit|2\/2/.test(x[0]):x[3].endsWith('2/2')
 if(!second){
 if(phase==='Renforcement'&&goal==='Pliométrie'){last=null;continue}
 const target=goal==='Souplesse des coups de pied'&&!mobility?goal:mobility?(['Hanches et adducteurs','Étirements'].includes(goal)?goal:'Étirements'):phase
 const pool=clips.filter(c=>(catalog[c.kind][1]===target||target==='Puissance du bas du corps'&&c.kind==='squat')&&!seen.has(c.id+'@'+c.start))
 last=pool.length?pool[(index++ + offset)%pool.length]:null
 if(last)seen.add(last.id+'@'+last.start)
 }
 if(!last)continue
 const [name,,hint]=catalog[last.kind]
 x[0]=name+(mobility?(second?' · côté droit':' · côté gauche'):'')
 x[1]=hint;x[4]=last
 }
 const unique=Array.from(new Map(flow.filter(x=>!['Repos','Relâchement','Transition'].includes(x[0])).map(x=>[x[0]+x[1],x])).values())
 return [...plan.slice(0,3),unique,flow,plan[5]]
}