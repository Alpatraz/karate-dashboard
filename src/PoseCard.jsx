import React from 'react'
// Shoulder centre, pelvis, two elbow/wrist pairs and two knee/ankle pairs
export function pose(name,hint){
 const s=name==='Échauffement'?hint:name
 let b=[60,35,60,75],a=[43,52,42,72,77,52,78,72],l=[49,99,46,125,71,99,74,125]
 const guard=[43,55,51,32,77,55,69,32]
 if(/Repos|Relâchement|Transition/.test(s))return null
 if(/assis|assise|cuisse/i.test(s)){b=[60,30,60,72];l=[31,77,31,108,78,80,78,110]}
 if(/Squat|cavalier|Adducteurs/.test(s)){b=[60,50,60,91];l=/Adducteurs/.test(s)?[26,94,23,125,86,107,110,125]:[27,93,26,125,93,93,94,125];a=guard.map((v,i)=>i%2?v+15:v)}
 if(/zenkutsu|Pas de kata|Mollet$|Fléchisseurs/.test(s)){l=[29,88,25,125,84,99,107,125];a=guard}
 if(/geri|Chambre|Ouverture|Marche/.test(s)){a=guard;l=[24,74,/Retour/.test(s)?6:26,/Retour/.test(s)?89:103,69,100,68,125]}
 if(/Mollets|talons/.test(s))l=[49,95,47,118,71,95,73,118]
 if(/latéraux/.test(s))l=[40,99,22,125,70,99,75,125]
 if(/cuisse/.test(s)){l=[36,92,9,114,80,80,80,114];b=[39,42,60,74];a=[25,60,24,76,61,56,68,73]}
 if(/Garde|Plie et|ouvre et/.test(s))a=guard
 if(/Poings|Tsuki|Hikite/.test(s))a=[28,36,5,36,82,58,72,63]
 if(/Omoplates|cercles/.test(s))a=[32,55,29,36,88,55,91,36]
 if(/Glissés/.test(s))a=[37,21,36,5,83,21,84,5]
 if(/Pompes/.test(s)){b=[41,41,60,78];a=[26,57,7,39,44,59,7,52]}
 if(/Épaule/.test(s))a=[62,47,87,40,76,57,61,47]
 if(/Avant-bras/.test(s))a=[28,38,9,42,53,56,16,49]
 if(/Pectoral/.test(s))a=[24,38,22,13,77,52,78,72]
 if(/Triceps/.test(s))a=[41,9,65,32,84,22,45,11]
 if(/flanc/.test(s)){b=[42,34,60,75];a=[82,13,53,5,26,54,27,73]}
 if(/Papillon/.test(s)){l=[19,90,58,100,101,90,62,100];a=[35,61,54,91,85,61,66,91]}
 return {a,b,l}
}
export default function PoseCard({name,hint}){
 const point=pose(name,hint)
 if(!point)return null
 const {a,b:[x,y,h,k],l}=point
 return <svg role="img" aria-label={'Repère de mouvement · '+name} viewBox="0 0 120 138" style={{width:'100%',height:155,background:'#e7efea',borderRadius:18}}>
 <ellipse cx="60" cy="129" rx="47" ry="3" fill="#c4d8cf"/>
 <g transform={name.includes('droit')?'translate(120 0) scale(-1 1)':undefined} strokeLinecap="round" strokeLinejoin="round">
 {[-1,1].map((d,i)=><polyline key={i} points={[h+d*7,k,...l.slice(i*4,i*4+4)].join(' ')} fill="none" stroke={i?'#255749':'#438773'} strokeWidth="10"/>)}
 <polygon points={[x-14,y,x+14,y,h+9,k,h-9,k].join(' ')} fill="#fff" stroke="#214f43" strokeWidth="2"/>
 <path d={`M${x-7} ${y} l10 16 M${x+7} ${y} L${h-9} ${k-4}`} stroke="#568375" fill="none" strokeWidth="2"/>
 <path d={`M${h-10} ${k-3}h20`} stroke="#18352f" strokeWidth="5"/>
 <circle cx={x} cy={y-12} r="9" fill="#193d33"/>
 {[1,-1].map((d,i)=><g key={i}><polyline points={[x+12*d,y+3,...a.slice((1-i)*4,(2-i)*4)].join(' ')} fill="none" stroke={i?'#bb662c':'#387664'} strokeWidth="7"/><circle cx={a[6-i*4]} cy={a[7-i*4]} r="4" fill="#18352f"/></g>)}
 </g></svg>
}