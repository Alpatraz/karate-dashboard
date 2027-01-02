import {db} from './Cloud.jsx'
import React,{useState,useRef} from 'react'
import {Camera,ChevronLeft,ChevronRight,Trash2} from 'lucide-react'

// French name, visual label, kcal per 100 g, suggested serving in grams
const foods=[
['Pizza','pizza',266,200],['Pâtes bolognaises','spaghetti bolognese',150,350],['Salade César','Caesar salad',165,250],['Salade verte','green salad',25,150],['Poulet grillé','grilled chicken breast',165,150],['Poulet et riz','chicken with rice',155,350],['Riz cuit','cooked rice',130,150],['Saumon','salmon fillet',208,150],['Steak','beef steak',250,180],['Burger','hamburger',260,220],['Frites','french fries',312,120],['Poutine','fries with gravy and cheese curds',220,350],['Sushis','sushi rolls',150,240],['Sandwich','sandwich',240,180],['Wrap','tortilla wrap',210,200],['Soupe de légumes','vegetable soup',40,300],['Omelette','omelette',155,150],['Œufs','fried eggs',196,100],['Rôties','toast',265,60],['Gruau','oatmeal',71,250],['Céréales et lait','cereal with milk',110,220],['Yogourt grec nature','plain Greek yogurt',75,175],['Banane','banana',89,120],['Pomme','apple',52,160],['Petits fruits','berries',50,125],['Crêpes','pancakes',225,150],['Croissant','croissant',406,60],['Avocat','avocado',160,100],['Brocoli','broccoli',35,120],['Pommes de terre','boiled potatoes',87,200],['Légumes sautés','stir fried vegetables',85,180],['Amandes','almonds',579,30],['Huile','olive oil',884,10],['Whey vanille','protein powder',390.625,32]]
let classifier
async function recognize(url){
 const cdn='https://cdn.jsdelivr.net/npm/@xenova/transformers@2.17.2'
 const {pipeline,env}=await import(/* @vite-ignore */ cdn)
 env.allowLocalModels=false
 env.backends.onnx.wasm.numThreads=1
 classifier??=pipeline('zero-shot-image-classification','Xenova/clip-vit-base-patch32').catch(e=>{classifier=null;throw e})
 const result=await (await classifier)(url,foods.map(f=>f[1]))
 return result.slice(0,3).map(r=>foods.find(f=>f[1]===r.label))
}
function day(d){return [d.getFullYear(),String(d.getMonth()+1).padStart(2,'0'),String(d.getDate()).padStart(2,'0')].join('-')}
const item=([name='',,rate='',grams=100]=[])=>({name,rate,grams})
const kcal=i=>Math.round(i.rate*i.grams/100)
const total=a=>a.reduce((s,i)=>s+kcal(i),0)
const types=['Déjeuner','Dîner','Souper','Collation']
export default function Meals({data,setData}){
 const [date,D]=useState(day(new Date())),[draft,F]=useState(null),[options,O]=useState([]),[status,S]=useState('')
 const plate=useRef()
 async function analyze(e){
 const file=e.target.files[0]
 e.target.value=''
 if(!file||!window.confirm("Envoyer cette photo réduite à OpenAI via Netlify pour estimer les portions ? Chaque analyse utilise des crédits Netlify. Seules les valeurs validées seront enregistrées dans le journal."))return
 reset()
 const n=seq.current,url=URL.createObjectURL(file)
 S('Identification des aliments et estimation des portions…')
 try{
 const {data:{session}}=await db.auth.getSession()
 if(!session){if(n===seq.current)S('Connecte-toi à la synchronisation de Karaté Life.');return}
 const img=new Image();img.src=url;await img.decode()
 const c=document.createElement('canvas'),scale=Math.min(1,1152/Math.max(img.naturalWidth,img.naturalHeight))
 c.width=Math.round(img.naturalWidth*scale);c.height=Math.round(img.naturalHeight*scale)
 c.getContext('2d').drawImage(img,0,0,c.width,c.height)
 if(n!==seq.current)return
 const res=await fetch('/.netlify/functions/plate',{method:'POST',headers:{Authorization:'Bearer '+session.access_token,'Content-Type':'text/plain'},body:c.toDataURL('image/jpeg',.82)})
 const {items}=await res.json()
 if(n!==seq.current)return
 if(!res.ok){S(({401:'Reconnecte-toi à Karaté Life.',403:'Synchronise ton profil avant de lancer une analyse.',422:'Aucun aliment reconnu. Photographie toute l’assiette en pleine lumière.',429:'Limite atteinte. Réessaie plus tard.',503:'Service IA à activer sur Netlify.'})[res.status]||'Analyse indisponible. Réessaie ou utilise le mode local.');return}
 start(items);S('Estimation visuelle · Vérifie les portions, les sauces et les matières grasses.')
 }catch{if(n===seq.current)S('Analyse impossible. Vérifie la photo et ta connexion.')}
 finally{URL.revokeObjectURL(url)}
 }
 const photo=useRef(),seq=useRef(0)
 const list=(data.meals||[]).filter(m=>m.date===date)
 function reset(){seq.current++;F(null);O([]);S('')}
 function start(items){const h=new Date().getHours();F({type:types[h<11?0:h<15?1:h<17?3:2],items})}
 async function scan(e){
 const file=e.target.files[0];if(!file)return
 e.target.value='';reset();const n=seq.current,url=URL.createObjectURL(file)
 S('Analyse sur cet appareil… Au premier essai, le téléchargement peut prendre quelques minutes.')
 try{
 const a=await recognize(url);if(n!==seq.current)return
 O(a);start([item(a[0])]);S('Suggestion à vérifier. Ajuste le poids et ajoute les accompagnements ou les sauces.')
 }catch{if(n===seq.current){S('Analyse indisponible. Vérifie ta connexion ou saisis le repas.');start([item()])}}
 finally{URL.revokeObjectURL(url)}
 }
 function save(m,remove=false){
 setData(p=>({...p,meals:[...(remove?[]:[{...m,date,id:m.id||crypto.randomUUID()}]),...(p.meals||[]).filter(x=>x.id!==m.id)]}))
 reset()
 }
 function change(j,patch){F({...draft,items:draft.items.map((i,k)=>k===j?{...i,...patch}:i)})}
 function move(n){let d=new Date(date+'T12:00');d.setDate(d.getDate()+n);D(day(d));reset()}
 return <section className="foodlog">
 <style>{`
.foodlog{max-width:680px;margin:auto;color:#203431;padding:8px 0 95px;display:grid;gap:14px}
.foodlog article{background:white;border:1px solid #dedfd9;padding:16px;border-radius:20px;display:grid;gap:12px}
.foodlog .rowfood{display:flex;align-items:center;justify-content:space-between;gap:7px;flex-wrap:wrap}
.foodlog :is(input,select,button){min-width:0;max-width:100%;font-size:16px;color:inherit;background:#eff2ed;border:none;border-radius:12px;padding:11px;min-height:44px}
.foodlog button{cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:6px}
.foodlog button:disabled{opacity:.4}
.foodlog .primary{background:#126653;color:white;font-weight:650}
.foodlog label{font-size:13px;flex:1;min-width:90px}
.foodlog label input{width:100%;margin-top:5px}
.foodlog small{line-height:1.5;color:#52635f}
.foodlog .summary{background:#133d36;color:white;padding:23px;border:0}
.foodlog .summary b{font-size:36px;letter-spacing:-1px}
.foodlog .linefood{display:grid;gap:8px;border-top:1px solid #ddd;padding-top:12px}
`}</style>
 <article className="summary"><div className="rowfood"><button aria-label="Veille" onClick={()=>move(-1)}><ChevronLeft color="#123"/></button><input aria-label="Jour" style={{color:'#132'}} type="date" value={date} onChange={e=>{if(e.target.value){D(e.target.value);reset()}}}/><button aria-label="Lendemain" onClick={()=>move(1)}><ChevronRight color="#123"/></button></div>
 Énergie enregistrée <b>{list.reduce((s,m)=>s+total(m.items),0)} kcal</b>{list.length} repas et collations</article>
 {!draft&&!status&&<article>
 <input hidden ref={plate} type="file" accept="image/*" onChange={analyze}/>
 <button className="primary" onClick={()=>plate.current.click()}><Camera size={20}/> Analyser mon assiette</button>
 <small>Une photo pour tous les aliments visibles, les grammes et les calories. Cadre toute l’assiette avec une fourchette comme repère. Analyse en ligne avec ton accord.</small>
 <input hidden ref={photo} type="file" accept="image/*" onChange={scan}/>
 <button onClick={()=>photo.current.click()}><Camera size={20}/> Mode local · un plat</button>
 <small>Mode local uniquement · Photo traitée sur cet appareil. Premier téléchargement volumineux, Wi-Fi conseillé. Estimation basée sur un plat et une portion standard.</small>
 <button onClick={()=>start([item()])}>Ajouter à la main</button></article>}
 {status&&<div role="status">{status} {!draft&&<button onClick={reset}>Annuler</button>}</div>}
 {draft?<article><select aria-label="Repas" value={draft.type} onChange={e=>F({...draft,type:e.target.value})}>{types.map(t=><option key={t}>{t}</option>)}</select>
 {!!options.length&&<div className="rowfood">{options.map(f=><button key={f[0]} onClick={()=>change(0,item(f))}>{f[0]}</button>)}</div>}
 <strong>≈ {total(draft.items)} kcal · {draft.items.length} aliment(s)</strong>
 {draft.items.map((i,j)=><div key={j} className="linefood">
 <details><summary style={{cursor:'pointer'}}>{i.name||'Choisir un aliment'} · {i.grams} g · {kcal(i)} kcal</summary><select aria-label="Aliment" value={foods.findIndex(f=>f[0]===i.name)} onChange={e=>change(j,item(foods[e.target.value]))}><option value="-1">Aliment personnalisé</option>{foods.map((f,k)=><option key={k} value={k}>{f[0]}</option>)}</select></details>
 <input aria-label="Nom" placeholder="Nom du plat" value={i.name} onChange={e=>change(j,{name:e.target.value})}/>
 <div className="rowfood">{[['grams','Portion (g)'],['rate','kcal / 100 g']].map(([k,l])=><label key={k}>{l}<input type="number" inputMode="decimal" min="0" value={i[k]} onChange={e=>change(j,{[k]:e.target.value})}/></label>)}<strong>{kcal(i)} kcal</strong>
 {draft.items.length>1&&<button aria-label="Retirer" onClick={()=>{O([]);F({...draft,items:draft.items.filter((_,k)=>j!==k)})}}><Trash2 size={18}/></button>}</div></div>)}
 <button onClick={()=>F({...draft,items:[...draft.items,item()]})}>+ Ajouter un aliment</button>
 <small>Valeurs indicatives. Pour saisir directement les calories du plat, laisse 100 g et indique le total.</small>
 <button className="primary" disabled={draft.items.some(i=>!i.name.trim()||!(i.grams>0)||i.rate===''||i.rate<0||!Number.isFinite(kcal(i)))} onClick={()=>save(draft)}>Enregistrer · {total(draft.items)} kcal</button>
 <button onClick={reset}>Annuler</button>
 {draft.id&&<button onClick={()=>window.confirm('Supprimer ce repas ?')&&save(draft,true)}>Supprimer le repas</button>}</article>:
 list.map(m=><article key={m.id}><div className="rowfood"><strong>{m.type} · {total(m.items)} kcal</strong><button onClick={()=>{reset();F(m)}}>Modifier</button></div>{m.items.map((i,k)=><small key={k}>{i.name} · {i.grams} g · {kcal(i)} kcal</small>)}</article>)}
 </section>
}