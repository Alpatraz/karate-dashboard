import {useEffect} from 'react'
import {readJSON,writeJSON,uid} from './karatelife/core.js'
import {album} from './trainingClips.js'
function saveFile(id,blob){
 return new Promise((ok,no)=>{
 const r=indexedDB.open('karate-life-media-v1',1)
 r.onupgradeneeded=()=>r.result.createObjectStore('files')
 r.onerror=no
 r.onsuccess=()=>{
 const db=r.result,tx=db.transaction('files','readwrite')
 tx.oncomplete=()=>ok(true);tx.onabort=no;tx.objectStore('files').put(blob,id);db.close()
 }
 })
}
export default function AlbumBridge({profile}){
 useEffect(()=>{
 let active=true,parts=[],expected=''
 const key='kl_media_'+profile.id
 window.klPhotos=async(owner,op,asset,value,mime)=>{
 if(!active||owner!==profile.id)return false
 if(op==='begin'){
 parts=[];expected=asset
 return readJSON(key,[]).some(x=>x.appleAsset===asset)?'exists':'ready'
 }
 if(asset!==expected)return false
 if(op==='chunk'){parts.push(Uint8Array.from(atob(value),x=>x.charCodeAt(0)));return true}
 if(op!=='finish'||!parts.length)return false
 const id=uid(),file=new File(parts,value,{type:mime});parts=[]
 await saveFile(id,file)
 if(!active)return false
 const rows=readJSON(key,[])
 const row={id,fileId:id,titre:value,album,theme:'Physique',appleAsset:asset,size:file.size}
 if(!writeJSON(key,[row,...rows]))return false
 window.dispatchEvent(new Event('kl-clips'));return true
 }
 window.klAlbumOwner={id:profile.id,name:profile.nom}
 return()=>{active=false;delete window.klPhotos;delete window.klAlbumOwner}
 },[profile.id,profile.nom])
 return null
}