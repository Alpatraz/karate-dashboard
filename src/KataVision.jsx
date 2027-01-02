import {review,drills} from './kataFeedback.js'
import React,{useEffect,useRef,useState} from 'react'
const edges=[[11,12],[11,13],[13,15],[12,14],[14,16],[11,23],[12,24],[23,24],[23,25],[25,27],[24,26],[26,28]]
function measure(points,w,h,t){
 if(!points)return null
 const p=points.map(({x,y,visibility})=>[x*w,y*h,visibility??1])
 if([11,12,23,24,25,26,27,28].some(i=>p[i][2]<.65||p[i][0]<0||p[i][0]>w||p[i][1]<0||p[i][1]>h))return null
 const angle=(a,b,c)=>{
 const u=Math.atan2(p[a][1]-p[b][1],p[a][0]-p[b][0])
 const v=Math.atan2(p[c][1]-p[b][1],p[c][0]-p[b][0])
 return Math.round(Math.acos(Math.cos(u-v))*180/Math.PI)
 }
 const mid=(i,j)=>[(p[i][0]+p[j][0])/2,(p[i][1]+p[j][1])/2]
 const [x,y]=mid(11,12),[a,b]=mid(23,24)
 if(b-y<h*.05)return null
 return {t,p,left:angle(23,25,27),right:angle(24,26,28),lean:Math.round(Math.atan2(Math.abs(x-a),b-y)*180/Math.PI),width:Math.round(100*Math.abs(p[27][0]-p[28][0])/h)}
}
export function seek(v,t){
 if(Math.abs(v.currentTime-t)<.001&&v.readyState>=2)return Promise.resolve()
 return new Promise((resolve,reject)=>{
 const clear=()=>{clearTimeout(timer);v.removeEventListener('seeked',ok)}
 const ok=()=>{clear();resolve()}
 const timer=setTimeout(()=>{clear();reject(Error())},5000)
 v.addEventListener('seeked',ok);v.currentTime=t
 })
}
export default function KataVision({src,id,ctx,title}){
 const report=ctx.data.kataReports?.[id]
 const video=useRef(),seq=useRef(0)
 const [busy,B]=useState(false),[msg,M]=useState(''),[frames,F]=useState([]),[frame,A]=useState(null)
 useEffect(()=>()=>{seq.current++},[])
 function cancel(){seq.current++;B(false);M('Analyse arrêtée.')}
 async function analyze(){
 const v=video.current,n=++seq.current
 if(!v.duration||!Number.isFinite(v.duration)){M('Attends le chargement de la vidéo ou choisis un autre format.');return}
 v.pause();B(true);A(null);F([]);M('Chargement du modèle local…')
 let model
 try{
 const base='https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.14'
 const url=base+'/vision_bundle.mjs'
 const {FilesetResolver,PoseLandmarker}=await import(/* @vite-ignore */ url)
 if(n!==seq.current)return
 model=await PoseLandmarker.createFromOptions(await FilesetResolver.forVisionTasks(base+'/wasm'),{baseOptions:{modelAssetPath:'https://storage.googleapis.com/mediapipe-models/pose_landmarker/pose_landmarker_lite/float16/1/pose_landmarker_lite.task'},runningMode:'IMAGE',numPoses:1})
 const samples=Math.min(300,Math.ceil(v.duration*3)),out=[]
 const canvas=document.createElement('canvas'),scale=Math.min(1,720/Math.max(v.videoWidth,v.videoHeight))
 canvas.width=Math.round(v.videoWidth*scale);canvas.height=Math.round(v.videoHeight*scale)
 const g=canvas.getContext('2d')
 for(let i=0;i<samples;i++){
 if(n!==seq.current)return
 await seek(v,(i+.5)*v.duration/samples)
 if(n!==seq.current)return
 g.drawImage(v,0,0,canvas.width,canvas.height)
 const point=measure(model.detect(canvas).landmarks[0],canvas.width,canvas.height,v.currentTime)
 if(point)out.push({...point,w:canvas.width,h:canvas.height})
 M('Analyse des positions · '+Math.round((i+1)*100/samples)+' %')
 }
 if(n!==seq.current)return
 const tips=review(out)
 if(out.length>=3&&out.length>=samples*.2){
 const entry={title,tips,stamp:Date.now()}
 ctx.setData(old=>({...old,kataReports:{...old.kataReports,[id]:entry},kataSource:tips.length?id:(old.kataSource===id?'':old.kataSource)}))
 }
 F(out);M(out.length<3||out.length<samples*.2?'Détection insuffisante. Aucun changement au programme. Résultats précédents conservés.':out.length?out.length+' images exploitables sur '+samples+' · angles en 2D':'Corps mal détecté. Filme-toi en entier, de plus près, avec un bon éclairage.')
 if(out.length){await seek(v,out[0].t);if(n===seq.current)A(out[0])}
 }catch{if(n===seq.current)M('Analyse indisponible. Vérifie la connexion, puis essaie une vidéo MP4 plus courte.')}
 finally{model?.close();if(n===seq.current)B(false)}
 }
 const peak=fn=>frames.reduce((best,x)=>fn(x)>fn(best)?x:best)
 const marks=frames.length?[['Flexion gauche',peak(x=>-x.left)],['Flexion droite',peak(x=>-x.right)],['Inclinaison maximale',peak(x=>x.lean)],['Appuis les plus écartés',peak(x=>x.width)]]:[]
 const style={border:0,borderRadius:12,padding:11,background:'#e5f2ec',color:'#144338',cursor:'pointer'}
 return <div style={{overflowY:'auto',display:'grid',gap:10,paddingBottom:24}}>
 <div style={{position:'relative',width:'100%',maxWidth:650,margin:'auto'}}>
 <video ref={video} controls={!busy} playsInline muted={busy} src={src} onPlay={()=>A(null)} onSeeking={()=>A(null)} style={{width:'100%',display:'block',maxHeight:'48dvh',objectFit:'contain'}}/>
 {frame&&<svg viewBox={'0 0 '+frame.w+' '+frame.h} style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none'}}>
 {edges.map(([a,b])=>frame.p[a][2]>.6&&frame.p[b][2]>.6&&<line key={a+'-'+b} x1={frame.p[a][0]} y1={frame.p[a][1]} x2={frame.p[b][0]} y2={frame.p[b][1]} stroke="#62ffc0" strokeWidth="3"/>)}
 {[23,24,25,26,27,28].map(i=><circle key={i} cx={frame.p[i][0]} cy={frame.p[i][1]} r="4" fill="#ffc849"/>)}</svg>}
 </div>
 <button style={style} onClick={busy?cancel:analyze}>{busy?'Arrêter l’analyse':'Analyser le kata'}</button>
 <small>Analyse locale · caméra fixe, une personne en pied. Les rotations et la perspective modifient les angles apparents.</small>
 <span role="status">{msg}</span>
 {!busy&&report&&<section style={{background:'#18362f',padding:14,borderRadius:16,display:'grid',gap:10}}>
 <b>Dernière analyse exploitable · {new Date(report.stamp).toLocaleDateString('fr-CA')}</b>
 <small>Compare avec la technique visée. Les angles de caméra et les inclinaisons volontaires peuvent expliquer ces écarts.</small>
 {!report.tips.length&&<span>Aucun repère suffisamment net à corriger. Essaie une prise de face, caméra horizontale et positions marquées.</span>}
 {report.tips.map(tip=><div key={tip.key}>
 <button style={style} onClick={()=>{const v=video.current;v.pause();v.onseeked=()=>{A(frames.find(f=>f.t===tip.t)||null);v.onseeked=null};v.currentTime=tip.t}}>{tip.t.toFixed(1)} s · {tip.metric}</button>
 <p>{tip.cue}</p><b>Exercice · {drills[tip.key][0]}</b>
 <button style={style} onClick={()=>ctx.setData(old=>({...old,kataReports:{...old.kataReports,[id]:{...report,tips:report.tips.filter(t=>t.key!==tip.key)}}}))}>Écarter ce conseil</button>
 </div>)}
 {!!report.tips.length&&<button style={style} onClick={()=>{ctx.setData(old=>({...old,kataSource:id}));ctx.navigate('coach')}}>{ctx.data.kataSource===id?'Voir ma séance adaptée':'Utiliser cette vidéo'}</button>}
 </section>}
 {frame&&<strong>Genoux G {frame.left}° · D {frame.right}° · Buste {frame.lean}° de la verticale</strong>}
 {frames.length>0&&<><small>Passages à revoir · 180° correspond à une jambe droite dans l’image. Ces repères ne signalent pas nécessairement des erreurs.</small>
 {marks.map(([label,x])=><button key={label} style={style} onClick={()=>{video.current.pause();video.current.currentTime=x.t;A(x);video.current.onseeked=()=>{A(x);video.current.onseeked=null}}}>{label} · {x.t.toFixed(1)} s</button>)}
 <label>Parcourir les positions <input type="range" min="0" max={frames.length-1} value={Math.max(0,frames.indexOf(frame))} style={{width:'100%'}} onChange={e=>{const x=frames[Number(e.target.value)],v=video.current;v.pause();v.onseeked=()=>{A(x);v.onseeked=null};v.currentTime=x.t}}/></label></>}
 </div>
}