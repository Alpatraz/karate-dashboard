import React,{useEffect,useRef,useState} from 'react'
import {album,catalog,classify} from './trainingClips.js'
import {readJSON,writeJSON} from './karatelife/core.js'
import {seek} from './KataVision.jsx'
export function readVideo(id){
 return new Promise((ok,no)=>{
 const req=indexedDB.open('karate-life-media-v1',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('files')
 req.onerror=no
 req.onsuccess=()=>{const db=req.result,get=db.transaction('files').objectStore('files').get(id)
 get.onsuccess=()=>get.result instanceof Blob?ok(get.result):no(Error('Vidéo indisponible'))
 get.onerror=no;db.close()}
 })
}
export function Demo({clip,run=false}){
 const [url,U]=useState(''),ref=useRef()
 useEffect(()=>{let active=true,obj
 U('')
 readVideo(clip.id).then(blob=>{if(active)U(obj=URL.createObjectURL(blob))}).catch(()=>{if(active)U('missing')})
 return()=>{active=false;if(obj)URL.revokeObjectURL(obj)}
 },[clip.id])
 useEffect(()=>{const el=ref.current;if(!el)return
 if(run)el.play().catch(()=>{});else el.pause()
 },[run,url,clip.start])
 return <div style={{minWidth:0,width:'100%',margin:'8px 0'}}>
 {url==='missing'?<small>Vidéo absente sur cet appareil. Vérifie la synchronisation.</small>:url?<video key={clip.start} ref={ref} muted playsInline controls preload="metadata" src={url} style={{width:'100%',maxHeight:'36dvh',background:'#111',borderRadius:14,display:'block'}} onLoadedMetadata={e=>{e.target.currentTime=clip.start||0;if(run)e.target.play().catch(()=>{})}} onTimeUpdate={e=>{const v=e.target;if(!v.paused&&clip.end&&v.currentTime>=clip.end)v.currentTime=clip.start||0}} onEnded={e=>{e.target.currentTime=clip.start||0;e.target.play().catch(()=>{})}} onError={()=>U('missing')}/>:<small>Chargement…</small>}
 <small>{clip.title} · dès {Math.floor(clip.start||0)} s</small></div>
}
async function scan(blob,active){
 const url=URL.createObjectURL(blob),v=document.createElement('video')
 let model
 try{
 v.muted=true;v.playsInline=true;v.preload='auto'
 await new Promise((ok,no)=>{const timer=setTimeout(no,16000)
 v.onloadeddata=()=>{clearTimeout(timer);ok()};v.onerror=()=>{clearTimeout(timer);no()};v.src=url;v.load()})
 if(!Number.isFinite(v.duration)||!v.duration)throw Error()
 const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
 const path=base+'/vision_bundle.mjs'
 const {FilesetResolver,PoseLandmarker}=await import(/* @vite-ignore */ path)
 model=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'IMAGE',numPoses:1})
 const canvas=document.createElement('canvas'),r=Math.min(1,640/Math.max(v.videoWidth,v.videoHeight))
 canvas.width=Math.round(v.videoWidth*r);canvas.height=Math.round(v.videoHeight*r)
 const g=canvas.getContext('2d'),clips=[]
 const count=Math.min(50,Math.max(1,Math.round(v.duration/6)))
 for(let b=0;b<count;b++){
 const start=b*v.duration/count,end=(b+1)*v.duration/count
 const frames=[],span=Math.min(6,end-start)
 for(let i=0;i<18;i++){
 if(!active())throw Error()
 await seek(v,start+span*(i+.5)/18)
 g.drawImage(v,0,0,canvas.width,canvas.height)
 frames.push(model.detect(canvas).landmarks[0]?.map(p=>({x:p.x*canvas.width/canvas.height,y:p.y,visibility:p.visibility})))
 }
 const kind=classify(frames)
 if(kind&&clips.at(-1)?.kind===kind&&Math.abs(clips.at(-1).end-start)<.01)clips.at(-1).end=start+span
 else clips.push({kind,start,end:start+span})
 }
 return clips
 }finally{model?.close();v.removeAttribute('src');v.load();URL.revokeObjectURL(url)}
}
export function changeClip(profile,id,patch){
 const key='kl_media_'+profile,rows=readJSON(key,[])
 const saved=writeJSON(key,rows.map(v=>v.fileId===id?{...v,...patch}:v))
 if(saved)window.dispatchEvent(new Event('kl-clips'))
 return saved
}
export function useClips(){
 const [,set]=useState(0)
 useEffect(()=>{const update=()=>set(n=>n+1);window.addEventListener('kl-clips',update);return()=>window.removeEventListener('kl-clips',update)},[])
}
export function ClipWorker({profile,paused}){
 const [msg,M]=useState('')
 useEffect(()=>{
 M('')
 if(paused)return
 let live=true,busy=false
 async function next(){
 if(!live||busy||document.hidden)return
 const rows=readJSON('kl_media_'+profile,[])
 const v=rows.find(x=>x.album===album&&x.fileId&&!x.clips&&!x.scanError&&!x.excluded)
 if(!v)return
 busy=true;M('Analyse locale · '+v.titre)
 let result
 try{const blob=await readVideo(v.fileId);result={clips:await scan(blob,()=>live)}}catch{result={scanError:true}}
 if(!live)return
 const current=readJSON('kl_media_'+profile,[]).find(x=>x.fileId===v.fileId)
 if(current&&!current.clips&&!changeClip(profile,v.fileId,result)){M('Stockage insuffisant');return}
 busy=false;M('');setTimeout(next,100)
 }
 next();window.addEventListener('kl-clips',next);document.addEventListener('visibilitychange',next)
 return()=>{live=false;window.removeEventListener('kl-clips',next);document.removeEventListener('visibilitychange',next)}
 },[profile,paused])
 return msg?<p role="status">{msg}</p>:null
}
export function ClipEditor({profile,file}){
 if(!file||file.album!==album)return null
 const update=p=>changeClip(profile,file.fileId,p)
 const clips=file.clips||[{start:0,kind:''}]
 return <div style={{width:'100%',minWidth:0}}>
 <Demo clip={{id:file.fileId,start:0,title:file.titre}}/>
 <label><input type="checkbox" checked={!file.excluded} onChange={e=>update({excluded:!e.target.checked})}/> Inclure dans les séances compatibles</label>
 {file.scanError&&<button onClick={()=>update({scanError:false})}>Analyse indisponible · Réessayer</button>}
 {clips.map((c,i)=><label key={i} style={{display:'block',marginTop:8}}>Dès {Math.floor(c.start)} s · {catalog[c.kind]?.[1]||'À identifier'}
 <select style={{maxWidth:'100%',width:'100%',fontSize:16}} value={c.kind} onChange={e=>update({scanError:false,clips:clips.map((a,j)=>i===j?{...a,kind:e.target.value}:a)})}>
 <option value="">Non classé · ignorer</option>{Object.entries(catalog).map(([id,[label]])=><option key={id} value={id}>{label}</option>)}</select></label>)}
 </div>
}