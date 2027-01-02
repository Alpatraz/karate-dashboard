import {ClipEditor,useClips} from './TrainingVideo.jsx'
import React,{useEffect,useRef,useState} from 'react'
import {AlbumImport,LocalVideo,ALBUMS} from './PersonalVideoImport.jsx'
import {Video,Play,Plus,Tv,ArrowLeft,Search,FolderOpen,ArrowUpRight,BookOpen,Smartphone,FileVideo,Dumbbell,Download,ClipboardList,ChevronRight} from 'lucide-react'
import {readJSON,writeJSON,uid} from './karatelife/core.js'
const origin='https://mes-appuis-karate.netlify.app'
function embed(v){
 const u=new URL(v.url)
 if(v.provider==='Facebook')return 'https://www.facebook.com/plugins/video.php?href='+encodeURIComponent(v.url)+'&show_text=false&width=720'
 const id=u.searchParams.get('v')||u.pathname.split('/').filter(Boolean).pop()
 return /^[\w-]{11}$/.test(id)?'https://www.youtube.com/embed/'+id+'?playsinline=1':'about:blank'
}
function source(url){
 try{
 const u=new URL(url),h=u.hostname.replace(/^(www\.|m\.)/,'')
 if(u.protocol!=='https:')return ''
 if(['youtube.com','youtu.be','youtube-nocookie.com'].includes(h))return 'YouTube'
 if(['facebook.com','fb.watch','fb.com','web.facebook.com','mbasic.facebook.com'].includes(h))return 'Facebook'
 if(/\.(mp4|webm|m4v|mov)$/i.test(u.pathname))return 'Fichier web'
 return 'Autre lien'
 }catch{return ''}
}
const arr=k=>{const a=readJSON(k,[]);return Array.isArray(a)?a:[]}
async function storeVideo(id,file){
 return new Promise((yes,no)=>{
 const r=indexedDB.open('karate-life-media-v1',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('files')
 r.onerror=no
 r.onsuccess=()=>{const db=r.result,tx=db.transaction('files','readwrite')
 tx.oncomplete=()=>{db.close();yes()};tx.onabort=no;tx.objectStore('files').put(file,id)}
 })
}
export default function StudioHub({ctx}){
 useClips()
 const {profile,data,navigate,openReview}=ctx
 const pk='kl_studio_'+profile.id,mk='kl_media_'+profile.id,rk='kl_review_'+profile.id
 const [peek,setPeek]=useState(null),[qr,setQr]=useState(''),[incoming,receive]=useState([])
 const [view,setView]=useState(''),[query,setQuery]=useState(''),[filter,setFilter]=useState('Tout'),[notice,tell]=useState(''),[show,setShow]=useState(false),[idx,pick]=useState(0),[tick,refresh]=useState(0)
 const [title,setTitle]=useState(''),[link,setLink]=useState(''),[file,setFile]=useState(null),[busy,setBusy]=useState(false)
 const [albumOpen,setAlbumOpen]=useState(false),[albumFilter,setAlbumFilter]=useState('Tous'),[localVideo,setLocalVideo]=useState('')
 const frame=useRef(null),popup=useRef(null)
 const plans=arr(pk),pending=arr(rk).filter(r=>!data.sessions.some(s=>s.id==='studio-'+r.id))
 const seen=new Set(),media=[],channels=[],prefKey='kl_playback_'+profile.id
 const prefs=readJSON(prefKey,{})
 const learned=Object.values(readJSON('karate_tech_base_'+profile.id,{})).filter(x=>x?.statut==='appris').length
 function updateSource(v,change){
 const old=readJSON(prefKey,{})
 const value={...old[v.original],...change}
 if(value.url&&source(value.url)!=='Facebook')return tell('Utilise le lien https du Reel Facebook.')
 if(!writeJSON(prefKey,{...old,[v.original]:value}))return tell('Espace insuffisant.')
 refresh(n=>n+1)
 }
 for(const v of [...arr(mk),...arr('karate_videos'),...data.techniques,...data.sessions]){
 const url=String(v.url||v.videoUrl||'').trim(),key=v.fileId||url
 if(!key||seen.has(key))continue
 seen.add(key)
 if(!v.fileId&&(v.type==='channel'||/youtube\.com\/(?:@|channel\/|c\/|user\/)/i.test(url))&&source(url)){channels.push({url,name:v.channel||String(v.titre||v.title||'Chaîne').replace(/ — vidéo \d+$/,'')});continue}
 media.push({name:v.titre||v.title||'Vidéo',type:v.theme||v.category||'Kata',original:url,external:prefs[url]?.external??v.external,url:source(prefs[url]?.url)==='Facebook'?prefs[url].url:url,fileId:v.fileId||'',album:v.album||'',provider:v.fileId?'Personnel':source(url)||'Autre lien'})
 }
 useEffect(()=>{
 if(!location.hash.startsWith('#studio/import/'))return
 try{
 const bytes=Uint8Array.from(atob(location.hash.slice(15)),x=>x.charCodeAt(0))
 const list=JSON.parse(new TextDecoder().decode(bytes))
 if(!Array.isArray(list)||list.length>50)throw Error()
 receive(list.filter(x=>Array.isArray(x)&&(x.length===3||x.length===4)&&x.every(v=>typeof v==='string')&&['YouTube','Facebook'].includes(source(x[2]))))
 }catch{tell('Code de transfert invalide.')}
 window.history.replaceState(null,'',location.pathname+'#studio')
 },[])
 function share(){
 const list=[...media.filter(x=>['YouTube','Facebook'].includes(x.provider)).map(x=>[x.name,x.type,x.url,x.external?'1':'0']),...channels.map(x=>[x.name,'channel',x.url])]
 if(!list.length)return tell('Aucun lien YouTube ou Facebook à copier.')
 const bytes=new TextEncoder().encode(JSON.stringify(list))
 if(bytes.length>1550)return tell('Trop de liens pour un seul QR. Utilise la sauvegarde dans Réglages.')
 setQr(location.origin+'/#studio/import/'+btoa(String.fromCharCode(...bytes)))
 }
 function importLinks(){
 const rows=[]
 for(const [name,type,url,external] of incoming){
 if(seen.has(url))continue
 seen.add(url);rows.push({id:uid(),titre:name,theme:type,url,external:external==='1',type:type==='channel'?'channel':'single'})
 }
 if(!writeJSON(mk,[...rows,...arr(mk)]))return tell('Espace insuffisant pour la copie.')
 receive([]);tell(rows.length+' liens ajoutés à ce profil. Les données existantes sont conservées.')
 }
 const visible=media.filter(v=>(albumFilter==='Tous'||v.album===albumFilter)&&(filter==='Tout'||v.provider===filter)&&(v.name+' '+v.type+' '+v.provider).toLowerCase().includes(query.toLowerCase()))
 const go=(screen,extra='')=>{tell('');setView('/studio/index.html?view='+screen+'&plan='+idx+extra)}
 function close(){setView('');refresh(n=>n+1)}
 function launch(v,append){
 const token=uid();sessionStorage.setItem('kl_launch_'+token,JSON.stringify(v))
 go('video','&clip='+encodeURIComponent(token)+(append?'&append=1':''))
 }
 async function add(e){
 e.preventDefault()
 if(!file&&(!source(link)||source(link)==='Autre lien'))return tell('Entre une adresse HTTPS YouTube, Facebook ou un fichier MP4, MOV ou WebM.')
 setBusy(true)
 try{
 const id=uid()
 if(file)await storeVideo(id,file)
 const item={id,titre:title.trim()||file?.name||'Vidéo',url:file?'':link.trim(),fileId:file?id:'',theme:'Kata'}
 if(!writeJSON(mk,[item,...arr(mk)]))throw Error()
 setFile(null);setTitle('');setLink('');setShow(false);setFilter('Tout');setQuery('');tell('Vidéo ajoutée à la bibliothèque de '+profile.nom+'.')
 }catch{tell('Enregistrement impossible. Vérifie l’espace disponible dans ce navigateur.')}finally{setBusy(false)}
 }
 useEffect(()=>{
 const handler=e=>{
 if(e.origin===location.origin&&e.source===frame.current?.contentWindow&&e.data?.app==='kl-studio'){refresh(n=>n+1);return}
 if(!popup.current||e.origin!==origin||e.source!==popup.current||e.data?.app!=='mes-appuis-export')return
 popup.current=null
 const result=arr(pk),count=result.length
 for(const p of e.data.plans||[])if(p?.blocks?.length&&!result.some(r=>JSON.stringify(r)===JSON.stringify(p)))result.push(p)
 const past=arr('kl_appuis_history_'+profile.id)
 for(const h of e.data.history||[])if(!past.some(t=>t.date===h.date&&t.tab===h.tab))past.push(h)
 if(result.length&&!writeJSON(pk,result)||!writeJSON('kl_appuis_history_'+profile.id,past))return tell('Stockage insuffisant. Les originaux restent dans Mes appuis.')
 tell((result.length-count)+' programmes ajoutés · '+past.length+' séance(s) archivée(s).');refresh(n=>n+1)
 }
 window.addEventListener('message',handler);return()=>window.removeEventListener('message',handler)
 },[pk,profile.id])
 useEffect(()=>{if(!view)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}},[view])
 const past=arr('kl_appuis_history_'+profile.id)
 return <section className="dojoLife" data-version={tick}>
 <style>{styles}</style>
 <div className="dlhero">
 <div><small>KARATÉ LIFE　 /　 {profile.nom}</small><h1>Studio</h1><p>{plans.length?plans.length+' séances':'Mes appuis'}　·　{media.length} vidéos　·　{learned} techniques acquises</p></div>
 <div className="dlrow"><button className="dlgold" onClick={()=>go('studio')}><Play/> Préparer ma séance</button><button onClick={()=>go('tv')}><Tv/> Diffuser</button></div>
 </div>
 <div className="dlrow dltools">
 <button onClick={()=>go('appuis')}><Dumbbell/> Mes appuis</button>
 <button onClick={()=>go('guide')}><BookOpen/> Exercices</button>
 <button onClick={()=>go('phone')}><Smartphone/> Télécommande</button>
 <button onClick={()=>navigate('training')}><ClipboardList/> Journal</button>
 </div>
 {incoming.length>0&&<div className="dlreview"><strong>Recevoir {incoming.length} liens dans le profil de {profile.nom}</strong><p>{incoming.map(x=>x[0]).join(' · ')}</p><div className="dlrow"><button onClick={importLinks}>Ajouter sans remplacer</button><button onClick={()=>receive([])}>Annuler</button></div></div>}
 {pending.map(r=><div key={r.id} className="dlrow dlreview"><strong>{r.title} · {r.duration} min</strong><button onClick={()=>openReview(r)}>Valider dans mon journal <ChevronRight/></button></div>)}
 <div className="dlrow dlhead"><h2>Vidéothèque <span>{visible.length}</span></h2><div className="dlrow"><button onClick={()=>qr?setQr(''):share()}><Smartphone/> {qr?'Masquer le QR':'Copier vers iPhone'}</button><button className="dlgold" onClick={()=>{setShow(!show);tell('')}}><Plus/> Ajouter une vidéo</button><button onClick={()=>setAlbumOpen(!albumOpen)}><FolderOpen/> Albums Photos</button></div></div>
 {notice&&<p role="status" className="dlnotice">{notice}</p>}
 {albumOpen&&<AlbumImport key={profile.id} profile={profile} storeVideo={storeVideo} onImported={()=>{refresh(n=>n+1);setFilter("Tout");setAlbumFilter("Tous");setQuery("")}}/>}
 {qr&&<div className="dlreview"><strong>Scanne ce code avec ton iPhone</strong><p>Choisis le bon profil puis touche « Ajouter sans remplacer ». Ce code contient les liens YouTube et Facebook, y compris les chaînes. Garde-le privé.</p><iframe sandbox="allow-scripts" title="Code QR de ma bibliothèque" src={'/library-qr.html#'+encodeURIComponent(qr)} style={{width:'100%',height:380,border:0}}/></div>}
 {show&&<form onSubmit={add} className="dlform">
 <input placeholder="Titre de la vidéo" aria-label="Titre de la vidéo" value={title} onChange={e=>setTitle(e.target.value)}/>
 <input aria-label="Adresse vidéo" type="url" disabled={!!file} placeholder="Lien YouTube, Facebook public ou MP4" value={link} onChange={e=>setLink(e.target.value)}/>
 <label>Ou choisis une vidéo personnelle<input type="file" accept="video/*" onChange={e=>setFile(e.target.files[0]||null)}/></label>
 <small>Le fichier est conservé dans ce navigateur. Garde l’original dans Photos. La sauvegarde JSON contient les références, sans les fichiers vidéo.</small>
 <button disabled={busy}>{busy?'Enregistrement…':'Enregistrer'}</button>
 </form>}
 <div className="dlrow"><label className="dlsearch"><Search/><input type="search" placeholder="Rechercher un kata, un exercice…" value={query} onChange={e=>setQuery(e.target.value)}/></label>
 <select aria-label="Filtrer par album" value={albumFilter} onChange={e=>setAlbumFilter(e.target.value)}>{["Tous",...ALBUMS].map(a=><option key={a}>{a}</option>)}</select>
 <select aria-label="Filtrer les vidéos" value={filter} onChange={e=>setFilter(e.target.value)}>{['Tout','Personnel','YouTube','Facebook','Fichier web','Autre lien'].map(k=><option key={k}>{k}</option>)}</select></div>
 {plans.length>0&&<label className="dlrow dlplan">Ajouter les vidéos à<select aria-label="Programme de destination" value={idx} onChange={e=>pick(+e.target.value)}>{plans.map((p,i)=><option key={i} value={i}>{p.title}</option>)}</select></label>}
 <div className="dlcards">{visible.map(v=><article key={v.fileId||v.original}>
 <div className="dlrow"><span className={'dlbadge '+v.provider.split(' ')[0]}>{v.fileId?<FileVideo/>:<Video/>}{v.provider}</span><small>{v.album||v.type}</small></div>
 <h3>{v.name}</h3>
 {v.album==="Entraînement"&&<ClipEditor profile={profile.id} file={arr(mk).find(row=>row.fileId===v.fileId)}/>}
 {v.provider==='Facebook'&&<div style={{fontSize:13}}>
 {v.external&&<p style={{marginBottom:8,color:'#9c4c13'}}>Lecture sur Facebook uniquement</p>}
 <div className="dlrow"><button style={{background:'#f3f6f5',color:'#30534e',minHeight:32,padding:'5px 8px',fontSize:12}} aria-label={(v.external?'Réactiver le lecteur pour ':'Lecture externe pour ')+v.name} onClick={()=>updateSource(v,{external:!v.external})}>{v.external?'Réessayer le lecteur':'Marquer comme non intégrable'}</button></div>
 {v.original.includes('/share/')&&<details style={{padding:'6px 0',border:0}}><summary>Lien direct du Reel</summary><form onSubmit={e=>{e.preventDefault();updateSource(v,{url:e.target.elements.canonical.value.trim(),external:false})}}><input type="url" name="canonical" aria-label="Adresse du Reel" defaultValue={v.url===v.original?'':v.url}/><button>Appliquer le lien</button></form></details>}
 </div>}
 {v.provider==='YouTube'&&media.some(other=>other!==v&&other.provider==='YouTube'&&embed(other)===embed(v))&&<small style={{marginLeft:0}}>Même vidéo · autre lien enregistré</small>}
 <div className="dlrow">
 {v.fileId&&v.album!=="Entraînement"&&<button onClick={()=>setLocalVideo(v.fileId)}><Video/> Lire et analyser</button>}
 {!v.external&&['Facebook','YouTube'].includes(v.provider)&&<button onClick={()=>setPeek(v)} aria-label={'Visionner '+v.name}><Video/></button>}
 {!v.external&&v.provider!=='Autre lien'&&<><button onClick={()=>launch(v,false)}><Play/> {v.provider==="Facebook"?"Séance":"Extrait"}</button><button aria-label={'Ajouter '+v.name+' au programme'} onClick={()=>launch(v,true)}><Plus/> Bloc</button></>}
 {source(v.url)&&<a href={v.url} target="_blank" rel="noopener noreferrer" aria-label={'Ouvrir '+v.name}>{v.external?'Facebook ':''}<ArrowUpRight/></a>}
 </div></article>)}</div>
 {!visible.length&&<p>Aucune vidéo pour ce filtre. Essaie un autre titre ou ajoute un fichier.</p>}
 <details><summary>Mes données et appareils</summary>
 <p>Les  liens de l’ancienne vidéothèque sont communs aux profils. Les nouvelles vidéos et les programmes sont classés par athlète. « Extrait » crée une séance vidéo. « Bloc » ajoute la vidéo à la séance sélectionnée.</p>
 <div className="dlrow"><button onClick={()=>{popup.current=window.open(origin+'/#share-studio','_blank');if(!popup.current)tell('Autorise la fenêtre de Mes appuis pour effectuer la copie.')}}><Download/> Copier mes programmes Mes appuis</button><button onClick={()=>navigate('settings')}>Sauvegarde et transfert</button></div>
 <p>Copie les programmes et l’historique du navigateur actuel. Pour changer d’appareil, exporte la sauvegarde, puis importe-la sur l’autre appareil. Les fichiers personnels doivent être ajoutés à nouveau.</p>
 {past.map((h,i)=><p key={i}>{String(h.date).slice(0,10)} · {h.tab} · {h.count} séries</p>)}</details>
 {channels.length>0&&<><h2 style={{fontSize:22,fontWeight:750,marginTop:20}}>Mes chaînes</h2><div className="dlcards">{channels.map(c=><article key={c.url}><strong>{c.name}</strong><a href={c.url} target="_blank" rel="noopener noreferrer">Choisir une vidéo <ArrowUpRight/></a></article>)}</div></>}
 {localVideo&&<LocalVideo ctx={ctx} title={media.find(v=>v.fileId===localVideo)?.name||'Kata'} id={localVideo} onClose={()=>setLocalVideo("")}/>}
 {peek&&<div className="dlframe"><div className="dlrow"><button onClick={()=>setPeek(null)}><ArrowLeft/> Studio</button><strong>{peek.name}</strong><a href={peek.url} target="_blank" rel="noopener noreferrer" style={{color:'#f1bf63'}}>Ouvrir sur {peek.provider} ↗</a></div><iframe title="Lecture vidéo" allow="autoplay; encrypted-media; fullscreen; picture-in-picture" allowFullScreen src={embed(peek)}/><div className="dlrow"><button onClick={()=>{launch(peek,false);setPeek(null)}}>Créer une séance vidéo</button><span>Si le lecteur est bloqué, ouvre la vidéo sur {peek.provider}.</span></div></div>}
 {view&&<div className="dlframe"><div className="dlrow"><button onClick={close}><ArrowLeft/> Studio</button><strong>{profile.nom}</strong><span> KARATÉ LIFE</span></div><iframe title="Studio Mes appuis" ref={frame} src={view} allow="autoplay; fullscreen; screen-wake-lock; clipboard-write" allowFullScreen/></div>}
 </section>
}

const styles=`
.dojoLife{--gold:#f1bf63;color:#171c22;max-width:1320px;margin:auto;padding:0 0 42px;font-size:15px}
.dojoLife .dlhero{display:flex;flex-wrap:wrap;align-items:end;justify-content:space-between;gap:20px;padding:clamp(20px,4vw,44px);border-radius:22px;background:radial-gradient(ellipse at top right,#254f50,transparent 62%),#111c22;color:white}
.dojoLife .dlhero small{color:var(--gold);letter-spacing:.12em;text-transform:uppercase;font-weight:800}
.dojoLife .dlhero h1{font-size:clamp(44px,6vw,78px);font-weight:850;letter-spacing:-.05em;line-height:1.1;color:white;margin:10px 0}
.dojoLife .dlhero p{color:#c9dddb;margin:0}
.dlrow{display:flex;flex-wrap:wrap;gap:9px;align-items:center}
.dojoLife button,.dlcards a{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:43px;color:white;background:#18383b;border:0;padding:10px 15px;border-radius:12px;font-size:14px;font-weight:700;cursor:pointer}
.dojoLife button:hover{box-shadow:inset 0 0 0 2px #b5a269}
.dojoLife button.dlgold{background:var(--gold);color:#171c22}
.dojoLife svg{width:18px;height:18px;flex-shrink:0}
.dltools{padding:14px 0 20px}
.dltools button,.dlcards button+button,.dlcards a{background:#e6eeeb;color:#18383b}
.dltools button{flex:1}
.dlhead{justify-content:space-between;margin:12px 0 18px}
.dlhead h2{font-size:25px;font-weight:800;margin:0}
.dlhead span{font-size:15px;color:#6c7777}
.dlsearch{display:flex;flex:1;align-items:center;gap:8px;background:white;border:1px solid #d6dfdd;border-radius:12px;padding-left:12px;min-width:180px}
.dojoLife input,.dojoLife select{min-width:0;max-width:100%;padding:11px;background:white;border:1px solid #d6dfdd;border-radius:12px;font-size:16px;color:#172729}
.dlsearch input{flex:1;border:0}
.dlplan{font-size:14px;color:#496364;margin-top:12px}
.dlcards{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,280px),1fr));gap:14px;margin:18px 0}
.dlcards article,.dlform,.dlreview,.dojoLife details{padding:18px;border:1px solid #e2e4df;background:white;border-radius:16px}
.dlcards article{display:flex;flex-direction:column;gap:14px}
.dlcards h3{flex:1;line-height:1.3;font-size:18px;font-weight:750;overflow-wrap:anywhere;margin:0}
.dlcards small{margin-left:auto;color:#546761}
.dlbadge{display:flex;gap:6px;font-weight:700;font-size:13px;color:#1a685d;align-items:center}
.dlbadge.YouTube{color:#b63832}.dlbadge.Facebook{color:#245fbe}
.dlcards a{margin-left:auto}
.dlform{display:grid;gap:10px;margin-bottom:16px}
.dlform input{width:100%}
.dlreview,.dlnotice{background:#fff3d6;padding:14px;border-radius:14px;margin-bottom:12px}
.dojoLife summary{font-weight:700;cursor:pointer}.dojoLife details p{margin:12px 0}
.dlframe{position:fixed;inset:0;z-index:9999;display:flex;flex-direction:column;background:#102a2f;color:white;height:100dvh}
.dlframe>.dlrow{padding:calc(5px + env(safe-area-inset-top)) 12px 5px;justify-content:space-between;font-size:13px}
.dlframe iframe{width:100%;flex:1;border:none;min-height:0}
@media(max-width:650px){.dltools{display:grid;grid-template-columns:1fr 1fr}.dltools button{padding:8px}.dlrow.dlhead h2{font-size:21px}.dojoLife button{font-size:13px;padding:10px}.dlframe>.dlrow{font-size:12px}.dlhero button{flex:auto}}
`
