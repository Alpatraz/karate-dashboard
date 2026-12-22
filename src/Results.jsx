import React,{useState} from 'react'
const round=r=>r[13]==='Manche (hors bilan)'
const rank=r=>r[12]?(r[12]===1?'1er':r[12]+'e'):r[13]==='DSQ Fitofan'?'DSQ':r[13]==='Plage Fitofan'?(r[18]?.match(/\d+[-–]\d+/)?.[0]||'Plage'):'Sans rang'
const year=r=>String(r[0]||r[1]?.slice(0,4)||r[2]?.match(/20\d\d/)?.[0]||'À confirmer')
export default function Results({profile,data,setData}){
 const [msg,say]=useState(''),[q,search]=useState(''),[season,filter]=useState('Toutes'),[group,kind]=useState('Tout'),[raw,type]=useState('')
 const rows=data.register||[]
 async function preview(){
 try{
 const binary=Uint8Array.from(atob(raw.trim()),c=>c.charCodeAt(0))
 const json=await new Response(new Blob([binary]).stream().pipeThrough(new DecompressionStream('gzip'))).text()
 const list=JSON.parse(json)
 if(!Array.isArray(list)||!list.length||!list.every(r=>Array.isArray(r)&&r.length===20&&r.every(v=>v===null||['string','number'].includes(typeof v))&&String(profile.nom).toLowerCase().startsWith(String(r[4]).toLowerCase())&&r[2]))throw Error('Vérifie le profil et le format des résultats.')
 const key=r=>JSON.stringify([r[1],r[2],r[4],r[5],r[6],r[7],round(r)])
 const unique=new Map(rows.map(r=>[key(r),r]))
 for(const r of list)unique.set(key(r),r)
 const res=[...unique.values()]
 if(res.length>rows.length+list.length)throw Error('Format incorrect')
 setData(prev=>({...prev,register:res}));say(list.length+' lignes traitées · '+res.length+' conservées pour '+profile.nom);type('')
 }catch(err){say('Import impossible. '+err.message)}
 }
 const shown=rows.filter(r=>(season==='Toutes'||year(r)===season)&&(group==='Tout'||(group==='Manches'?round(r):!round(r)&&(group==='Podiums'?r[12]>0&&r[12]<=3:group==='Sans place exacte'?!r[12]:!!r[12])))&&[r[2],r[3],r[5],r[6],r[7]].join(' ').toLowerCase().includes(q.toLowerCase()))
 const events=new Map()
 for(const r of [...shown].sort((a,b)=>String(b[1]||'').localeCompare(a[1]||''))){
 const k=year(r)+' · '+r[2];if(!events.has(k))events.set(k,[]);events.get(k).push(r)
 }
 const finals=shown.filter(r=>!round(r)&&r[12])
 return <section className="klReg"><style>{`
 .klReg{margin:18px 0;background:white;color:#212529;border:1px solid #dddcd5;border-radius:20px;padding:clamp(12px,2vw,24px)}
 .klReg h2{font-size:23px;font-weight:800;margin:0 0 10px}
 .klReg .line{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:12px 0}
 .klReg :is(input,select,textarea,button){font-size:16px;padding:10px;border:1px solid #d6dbdb;border-radius:11px;max-width:100%;background:#f7f9f8;color:#152126}
 .klReg input{flex:1;min-width:160px}.klReg button,.klReg .score{background:#132e30;color:white;border:0;padding:10px 14px;border-radius:10px}
 .klReg details{border-top:1px solid #e5e6e7;padding:12px 0}.klReg summary{cursor:pointer;font-weight:700}
 .klReg small{display:block;color:#516162;font-size:13px;font-weight:500}.klReg .result{display:grid;grid-template-columns:76px 1fr;gap:12px;padding:12px 0;font-size:15px}
 .klReg a{margin-right:12px;color:#216355;text-decoration:underline}.klReg textarea{width:100%}
 `}</style><h2>Mes résultats · {profile.nom}</h2>
 {rows.length>0&&<>
 <div className="line"><input type="search" aria-label="Rechercher un tournoi" value={q} onChange={e=>search(e.target.value)} placeholder="Tournoi, discipline, division…"/>
 <select aria-label="Année du tournoi" value={season} onChange={e=>filter(e.target.value)}>{['Toutes',...new Set(rows.map(year))].map(y=><option key={y}>{y}</option>)}</select>
 <select aria-label="Résultats à afficher" value={group} onChange={e=>kind(e.target.value)}>{['Tout','Places exactes','Podiums','Sans place exacte','Manches'].map(g=><option key={g}>{g}</option>)}</select></div>
 <div className="line"><strong>{shown.length} entrées · {events.size} tournois · {finals.length} places exactes</strong>{[1,2,3].map((i)=><span key={i} className="score">{['🥇','🥈','🥉'][i-1]} {finals.filter(r=>r[12]===i).length}</span>)}</div>
 <small>Les podiums excluent les manches. Les dates inconnues restent à confirmer. Les résultats saisis manuellement sont conservés dans le calendrier.</small>
 {[...events].map(([key,items])=><details key={key}><summary>{items[0][2]} <small>{[...new Set(items.map(r=>r[1]||year(r)))].join(' · ')}　/　{items.length} entrées</small></summary>
 {items.map((r,i)=><div className="result" key={i}><strong>{rank(r)}{round(r)&&<small>Manche</small>}</strong><div><b>{r[5]}</b> · {[r[6],r[7]].filter(Boolean).join(' · ')}
 <small>{[r[3],r[13],r[15],r[18]].filter(Boolean).join(' · ')}</small>
 {[[14,'Résultat'],[16,'Certificat'],[17,'Courriel']].map(([j,l])=>/^https:\/\//i.test(r[j]||'')?<a href={r[j]} key={j} target="_blank" rel="noopener noreferrer">{l} ↗</a>:null)}</div></div>)}</details>)}</>}
 <details><summary>Importer le registre de compétitions</summary><p>Colle le registre compressé de cet athlète. Les divisions déjà présentes seront mises à jour.</p><textarea aria-label="Registre compressé" value={raw} onChange={e=>type(e.target.value)}/><button disabled={!raw} onClick={preview}>Importer pour {profile.nom}</button><p role="status">{msg}</p></details>
 </section>
}