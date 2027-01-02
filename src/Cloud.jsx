import React,{useState,useEffect} from 'react'
import {createClient} from '@supabase/supabase-js'
import {merge,same} from './syncMerge'
// Public browser configuration. Access is enforced by Supabase Auth and RLS.
const url=import.meta.env.VITE_KARATE_SUPABASE_URL||'https://qsodrxonegixnughkfas.supabase.co'
const key=import.meta.env.VITE_KARATE_SUPABASE_PUBLISHABLE_KEY||'sb_publishable_saKWQ3tZn9iagq3RMBphuw_vvNOZ8FW'
export const db=url&&key?createClient(url,key,{auth:{storageKey:'kloud-session',detectSessionInUrl:false}}):null
const allowed=k=>/^(karate_|kl_|karate-history$|karate-progress$|options3$|dojoPlans1$)/.test(k)&&k!=='karate_life_active_profile'
function collect(){
 const out=Object.create(null)
 for(const k of Object.keys(localStorage).filter(allowed).sort()){
 const v=localStorage.getItem(k)
 try{out[k]=JSON.parse(v)}catch{out[k]=v}
 }
 return out
}
function storage(k,value,video=false){
 return new Promise((yes,no)=>{
 const req=indexedDB.open(video?'karate-life-media-v1':'kloud-checkpoints',1)
 req.onupgradeneeded=()=>req.result.createObjectStore('files')
 req.onerror=()=>no(req.error)
 req.onsuccess=()=>{
 const d=req.result,tx=d.transaction('files',value===undefined?'readonly':'readwrite'),store=tx.objectStore('files')
 const job=value===undefined?store.get(k):store.put(value,k)
 tx.oncomplete=()=>{d.close();yes(job.result)}
 tx.onabort=()=>no(tx.error)
 }
 })
}
let running=false,info=db?(localStorage.getItem('kloud-on')?'Vérification de la synchronisation…':'Prêt à connecter cet appareil'):'Projet gratuit à connecter',problem='',needsReload=false
const set=(s,err='')=>{info=s;problem=err;window.dispatchEvent(new Event('kloud-change'))}
function safe(){return !document.hidden&&!document.querySelector('.dlframe,[role=dialog],dialog[open],.kl-modal')&&!document.activeElement?.matches('input,textarea,select,[contenteditable]')}
async function media(owner,payload){
 const bucket=db.storage.from('karate-media')
 const ids=new Set(Object.entries(payload).filter(([k,a])=>k.startsWith('kl_media_')&&Array.isArray(a)).flatMap(([,a])=>a.map(v=>v.fileId).filter(Boolean)))
 if(!ids.size)return ''
 const {data, error}=await bucket.list(owner,{limit:1000})
 if(error)throw error
 const known=new Set(data.map(v=>v.name))
 let size=data.reduce((a,f)=>a+Number(f.metadata?.size||0),0),skip=0,i=0
 for(const id of ids){
 if(!/^[a-z0-9_-]+$/i.test(id)){skip++;continue}
 const file=await storage(id,undefined,true)
 i++
 if(known.has(id)&&file)continue
 set('Vidéo '+i+' sur '+ids.size)
 if(file){
 if(file.size>50000000||size+file.size>900000000){skip++;continue}
 const r=await bucket.upload(owner+'/'+id,file,{upsert:false,contentType:file.type||'video/mp4'})
 if(r.error)throw r.error
 size+=file.size
 }else if(known.has(id)){
 const r=await bucket.download(owner+'/'+id)
 if(r.error)throw r.error
 await storage(id,new File([r.data],id,{type:r.data.type}),true)
 }else skip++
 }
 return skip?skip+' vidéo(s) manquante(s) ou hors limite. Vérifie les originaux.':''
}
async function run(resolve=''){
 if(!navigator.onLine)return set('Hors ligne · synchronisation à la reconnexion')
 if(!db||running||needsReload||!localStorage.getItem('kloud-on')||!safe())return
 running=true
 try{
 const {data:{session}}=await db.auth.getSession()
 if(!session){localStorage.removeItem('kloud-on');return set('Reconnexion requise')}
 const owner=session.user.id
 if(owner!==localStorage.getItem('kloud-on')||owner!==localStorage.getItem('kloud-owner'))throw Error('Compte différent du compte lié à cet appareil.')
 const input=collect(),base=await storage(owner)
 const table=()=>db.from('karate_state')
 const meta=await table().select('version').eq('owner',owner).maybeSingle()
 if(meta.error)throw meta.error
 const revision=meta.data?.version
 let remote=base?.payload||{}
 if(revision&&revision!==base?.version){
 const result=await table().select('version,payload').eq('owner',owner).single()
 if(result.error)throw result.error
 if(result.data.version!==revision)return
 remote=result.data.payload
 }
 if(!revision&&base)throw Error('Copie distante introuvable. Synchronisation suspendue.')
 let combined
 try{combined=merge(base?.payload||{},input,remote)}
 catch(e){
 if(!resolve||resolve==='manual'){await storage(owner+'-conflict',{input,remote});return set(e.message,'conflict')}
 const conflicts=await storage(owner+'-conflict')
 if(!same(conflicts?.input,input)||!same(conflicts?.remote,remote))throw Error('Les versions ont changé. Relance la synchronisation.')
 combined=resolve==='local'?input:remote
 }
 if(!safe()||!same(collect(),input)||localStorage.getItem('kloud-on')!==owner)return
 const changed=!same(combined,input)
 if(changed)await storage(owner+'-previous',input)
 let version=revision
 if(!revision||!same(combined,remote)){
 const patch={owner,version:(revision||0)+1,payload:combined}
 const result=await (revision?table().update(patch).eq('owner',owner).eq('version',revision):table().insert(patch)).select('version').single()
 if(result.error)throw result.error
 version=result.data.version
 }
 if(changed){
 if(!safe()||!same(collect(),input)||localStorage.getItem('kloud-on')!==owner)return
 const before=Object.fromEntries(Object.keys(input).map(k=>[k,localStorage.getItem(k)]))
 try{
 for(const k of Object.keys(input))if(!(k in combined))localStorage.removeItem(k)
 for(const [k,v] of Object.entries(combined))if(allowed(k)&&!same(input[k],v))localStorage.setItem(k,JSON.stringify(v))
 }catch(e){for(const k of Object.keys(combined))if(!(k in before))localStorage.removeItem(k);for(const [k,v] of Object.entries(before))localStorage.setItem(k,v);throw e}
 }
 await storage(owner,{version,payload:combined})
 if(changed){sessionStorage.removeItem('kloud-video-check');needsReload=true;set('Mise à jour reçue');location.reload();return}
 let warning=''
 if(resolve||version!==base?.version||Date.now()-Number(sessionStorage.getItem('kloud-video-check'))>300000){
 warning=await media(owner,combined)
 sessionStorage.setItem('kloud-video-check',Date.now());sessionStorage.setItem('kloud-warning',warning)
 }else warning=sessionStorage.getItem('kloud-warning')||''
 set('Synchronisé à '+new Date().toLocaleTimeString('fr-CA')+' · '+warning)
 }catch(e){set('Synchronisation suspendue · '+e.message)}finally{running=false}
}
if(db){
 setInterval(()=>run(),30000)
 window.addEventListener('online',()=>run())
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)run()})
 window.addEventListener('storage',()=>run())
 setTimeout(()=>run(),2500)
}
export default function Cloud(){
 const [,draw]=useState(0),[message,say]=useState('')
 useEffect(()=>{const update=()=>draw(n=>n+1);window.addEventListener('kloud-change',update);return()=>window.removeEventListener('kloud-change',update)},[])
 const enabled=!!localStorage.getItem('kloud-on')
 const [connection,report]=useState('')
 useEffect(()=>{
 if(!db||enabled)return
 let active=true
 db.from('karate_state').select('version').limit(1).then(({error})=>{
 if(!active)return
 if(error?.code==='42501')report('Serveur joint · accès anonyme bloqué')
 else if(error)report('Vérification du serveur impossible · '+error.message)
 else report('Serveur joint')
 })
 return()=>{active=false}
 },[enabled])
 async function login(e){
 e.preventDefault()
 const f=new FormData(e.target),auth={email:String(f.get('email')).trim(),password:String(f.get('password'))}
 const signup=e.nativeEvent.submitter.value==='new'
 const {data,error}=signup?await db.auth.signUp({...auth,options:{emailRedirectTo:location.origin+'/'}}):await db.auth.signInWithPassword(auth)
 if(error)return say(error.message==='Invalid login credentials'?'Vérifie ton courriel et ton mot de passe. Crée d’abord ton compte sur le premier appareil.':error.message)
 if(!data.session)return say('Ouvre le lien reçu par courriel, puis reviens ici et choisis « Connecter cet appareil » avec le même mot de passe.')
 const id=data.session.user.id,old=localStorage.getItem('kloud-owner')
 if(old&&old!==id){await db.auth.signOut({scope:'local'});return say('Cet appareil contient déjà les données d’un autre compte.')}
 localStorage.setItem('kloud-owner',id);localStorage.setItem('kloud-on',id);say('');set('Connexion établie');document.activeElement?.blur();await run('manual')
 }
 async function disconnect(){localStorage.removeItem('kloud-on');await db.auth.signOut({scope:'local'});set('Déconnecté · copie locale conservée')}
 return <section className="klReg" style={{background:'white',padding:20,marginBottom:20,borderRadius:16,color:'#173136'}}>
 <style>{".kl-cloud-form input:not([type=checkbox]){padding:12px;border-radius:10px;border:1px solid #9fb0b1;font-size:16px}.klReg button{padding:11px 16px;border-radius:10px;background:#133e42;color:white;cursor:pointer}.kl-cloud-form button[value=new]{background:#eabc5e;color:#182425}"}</style><h2 style={{fontSize:22,fontWeight:800}}>Synchronisation Supabase</h2><p role="status">{message||info}</p>{!enabled&&<p>{connection}</p>}
 <p>Le compte regroupe tous les profils, y compris les bilans de santé, les programmes, les résultats et les vidéos de la bibliothèque. Utilise le même compte sur tes appareils personnels.</p>
 {!db?<p>Aucune donnée envoyée. La connexion nécessite un projet Supabase gratuit configuré.</p>:enabled?<div>
 <button onClick={()=>run('manual')}>Synchroniser maintenant</button> · <button onClick={disconnect}>Déconnecter cet appareil</button>
 {problem==='conflict'&&<div>{['local','cloud'].map(v=><button key={v} onClick={()=>confirm('Utiliser cette version pour l’ensemble du compte ? Une copie des deux versions restera dans ce navigateur.')&&run(v)}>Garder la version {v==='local'?'locale':'distante'}</button>)}</div>}</div>:
 <form onSubmit={login} className="kl-cloud-form" style={{display:"grid",gap:10,maxWidth:460}}><strong>Premier appareil · Créer mon compte</strong><span>Sur les appareils suivants, choisis « Connecter cet appareil ».</span>
 <input required name="email" type="email" placeholder="Courriel" autoComplete="username"/>
 <input required name="password" type="password" minLength={10} autoComplete="current-password" placeholder="Mot de passe (10 caractères minimum)"/>
 <label><input required type="checkbox"/> Synchroniser les données de tous mes profils et les vidéos sur ce compte privé.</label>
 <button value="login">Connecter cet appareil</button><button value="new">Créer mon compte</button></form>}
 <small>Au premier lancement, ouvre le Mac en premier. La synchronisation reprend à l’ouverture et toutes les 30 secondes au premier plan, hors séance ou saisie. Vidéos de la bibliothèque jusqu’à 50 Mo chacune et 900 Mo au total par compte. Garde les originaux.</small>
 </section>
}
export { db, url as supabaseUrl, key as publishableKey }
