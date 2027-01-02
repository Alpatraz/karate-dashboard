import KataVision from './KataVision.jsx'
import React,{useEffect,useState} from 'react'
import {FolderOpen,Upload,Video,X} from 'lucide-react'
import {readJSON,writeJSON,uid} from './karatelife/core.js'

export const ALBUMS=['Katas','Entraînement']
export function AlbumImport({profile,storeVideo,onImported}){
 const [album,setAlbum]=useState(ALBUMS[0]),[files,setFiles]=useState([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false),[inputKey,reset]=useState(0)
 async function save(){
  if(!files.length||busy)return
  setBusy(true);setStatus('')
  const key='kl_media_'+profile.id, added=[]
  let skipped=0,large=0
  try{
   const current=readJSON(key,[]), rows=Array.isArray(current)?current:[]
   for(const file of files){
    const signature=[file.name,file.size,file.lastModified].join('|')
    if(rows.some(v=>v.signature===signature)||added.some(v=>v.signature===signature)){skipped++;continue}
    const id=uid()
    await storeVideo(id,file)
    added.push({id,fileId:id,titre:file.name.replace(/\.[^.]+$/,''),theme:album==='Katas'?'Kata':'Physique',album,signature,size:file.size})
    if(file.size>50000000)large++
   }
   if(!writeJSON(key,[...added,...rows]))throw Error('Stockage local insuffisant.')
   setStatus(added.length+' vidéo(s) ajoutée(s) à '+album+'. '+(skipped?skipped+' doublon(s) ignoré(s). ':'')+(large?large+' vidéo(s) dépassent la limite de synchronisation de 50 Mo.':''))
   setFiles([]);reset(n=>n+1);window.dispatchEvent(new Event('kl-clips'));onImported()
  }catch(e){setStatus('Import interrompu : '+(e.message||'stockage indisponible')+'. Les originaux restent dans Photos.')}
  finally{setBusy(false)}
 }
 return <section className="dlform" aria-label="Importer depuis Photos">
  <h3><FolderOpen size={19}/> Albums Photos</h3>
  <p>Sélectionne les vidéos de ton album dans le sélecteur Photos. Elles seront classées dans la vidéothèque du profil {profile.nom}.</p>
  {album==='Entraînement'&&<p>Analyse locale automatique. Filme une personne en entier, caméra fixe. Vérifie les exercices proposés sous la vidéo.</p>}
  <label>Album de destination<select value={album} disabled={busy} onChange={e=>setAlbum(e.target.value)}>{ALBUMS.map(a=><option key={a}>{a}</option>)}</select></label>
  <label>Vidéos de l’album<input key={inputKey} type="file" accept="video/*" multiple disabled={busy} onChange={e=>setFiles(Array.from(e.target.files||[]))}/></label>
  <button type="button" className="dlgold" disabled={!files.length||busy} onClick={save}><Upload size={18}/>{busy?'Import en cours…':'Importer '+(files.length||'')+' vidéo(s)'}</button>
  <small>La synchronisation du compte transfère les vidéos compatibles lorsque Karaté Life est ouvert. L’accès aux albums nécessite une sélection dans Photos.</small>
  {status&&<p role="status">{status}</p>}
 </section>
}

export function LocalVideo({id,onClose,ctx,title}){
 const [src,setSrc]=useState(''),[error,setError]=useState('')
 useEffect(()=>{
  let active=true,objectUrl=''
  const req=indexedDB.open('karate-life-media-v1',1)
  req.onupgradeneeded=()=>req.result.createObjectStore('files')
  req.onerror=()=>{if(active)setError('Lecture du fichier impossible.')}
  req.onsuccess=()=>{
   const db=req.result,tx=db.transaction('files','readonly'),get=tx.objectStore('files').get(id)
   get.onsuccess=()=>{if(!active)return;if(get.result instanceof Blob){objectUrl=URL.createObjectURL(get.result);setSrc(objectUrl)}else setError('Vidéo absente de cet appareil. Vérifie la synchronisation.')}
   get.onerror=()=>{if(active)setError('Lecture du fichier impossible.')}
   tx.oncomplete=()=>db.close();tx.onabort=()=>db.close()
  }
  return()=>{active=false;if(objectUrl)URL.revokeObjectURL(objectUrl)}
 },[id])
 useEffect(()=>{const key=e=>{if(e.key==='Escape')onClose()};window.addEventListener('keydown',key);return()=>window.removeEventListener('keydown',key)},[onClose])
 return <div role="dialog" aria-modal="true" aria-label="Lecture vidéo personnelle" style={{position:'fixed',inset:0,zIndex:9999,background:'#111e',display:'flex',flexDirection:'column',justifyContent:'center',padding:16,gap:12,color:'white'}}>
  <button type="button" onClick={onClose} style={{alignSelf:'flex-end'}}><X size={20}/> Fermer</button>
  {src?<KataVision ctx={ctx} id={id} title={title} key={src} src={src}/>:<p>{error||'Chargement…'}</p>}
 </div>
}
