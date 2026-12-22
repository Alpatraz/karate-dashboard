export const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
const object=x=>x!==null&&typeof x==='object'&&!Array.isArray(x)
const id=(x,i)=>Array.isArray(x)?JSON.stringify([x[1],x[2],x[4],x[5],x[6],x[7],x[13]==='Manche (hors bilan)']):x?.id??x?.fileId??x?.url??(x?.date&&x?.tab?x.date+x.tab:x?.title??JSON.stringify(x))
function indexed(list){
 const map=new Map()
 for(const x of list||[]){let key=String(id(x));while(map.has(key))key+='+';map.set(key,x)}
 return map
}
export function merge(base,local,remote,path=''){
 if(same(local,remote)||same(base,remote))return local
 if(same(base,local))return remote
 if(base===undefined&&local===undefined)return remote
 if(base===undefined&&remote===undefined)return local
 if(object(local)&&object(remote)&&(object(base)||base===undefined)){
 const out=Object.create(null)
 for(const k of new Set([...Object.keys(local),...Object.keys(remote)])){
 if(['__proto__','prototype','constructor'].includes(k))continue
 const v=merge(base?.[k],local[k],remote[k],path+'/'+k)
 if(v!==undefined)out[k]=v
 }
 return out
 }
 if(Array.isArray(local)&&Array.isArray(remote)&&!path.endsWith('/blocks')&&(base===undefined||Array.isArray(base))&&[...local,...remote].every(x=>object(x)||Array.isArray(x))){
 const a=indexed(base),b=indexed(local),c=indexed(remote),out=[]
 for(const k of new Set([...b.keys(),...c.keys()])){
 const v=merge(a.get(k),b.get(k),c.get(k),path+'/*')
 if(v!==undefined)out.push(v)
 }
 return out
 }
 throw new Error('Modifications simultanées dans '+path.split('/')[1]+'. Les deux versions restent intactes. Choisis une version dans les réglages.')
}
