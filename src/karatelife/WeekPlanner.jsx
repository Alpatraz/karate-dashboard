import React, { useState } from "react";
import { Activity, Bike, CalendarDays, ChevronLeft, ChevronRight, Coffee, Dumbbell, Moon, Pencil, Plus, Trash2, Upload, BedDouble, Check, Sunrise, StretchHorizontal } from "lucide-react";
import { isoDate, parseLocal, uid } from "./core.js";
import "./week-planner.css";
import SleepTrends from "./SleepTrends.jsx";

const TYPES = [
  ["Vélo stationnaire", Bike], ["Musculation", Dumbbell], ["Mobilité / étirements", StretchHorizontal],
  ["Kata", Activity], ["Karaté au dojo", Activity], ["Récupération", Moon], ["Autre", CalendarDays]
];
function shift(date, days) {
  const d = parseLocal(date);
  d.setDate(d.getDate() + days);
  return isoDate(d);
}
function minutes(time) {
  if (!/^\d{2}:\d{2}$/.test(time || "")) return null;
  const [h,m] = time.split(":").map(Number);
  return h * 60 + m;
}
function durationLabel(n) {
  if (n == null || n === "") return "—";
  return Math.floor(Number(n)/60) + " h " + String(Number(n)%60).padStart(2,"0");
}
function plannedSleep(bed, wake) {
  const b = minutes(bed), w = minutes(wake);
  return b == null || w == null ? null : (w - b + 1440) % 1440;
}
function emptyDay() {
  return { wake: "05:15", bed: "21:00", breakfast: "Œufs, pain complet, fruit et eau", blocks: [],
    sleepMinutes: "", sleepSource: "", sleepScore: "", energy: "", notes: "" };
}
function starter(date) {
  const day = parseLocal(date).getDay();
  const plan = {
    1: [["Musculation",25]], 2: [["Vélo stationnaire",25]], 3: [["Mobilité / étirements",15]],
    4: [["Musculation",20]], 5: [["Kata",20]], 6: [["Vélo stationnaire",15]], 0: [["Récupération",0]]
  };
  return { ...emptyDay(), blocks: plan[day].map(([type,duration]) => ({ id: uid(), type, duration, done:false, notes:"" })) };
}
function IconFor({ type, size=20 }) {
  const Icon = TYPES.find(([name]) => name === type)?.[1] || Activity;
  return <Icon size={size}/>;
}
function parseAppleDate(s) {
  return new Date((s || "").replace(" ","T").replace(/ ([+-])(\d\d)(\d\d)$/, "$1$2:$3")).getTime();
}
function attr(tag, name) {
  return tag.match(new RegExp("(?:^|\\s)" + name + '="([^"]*)"'))?.[1] || "";
}
function mergeMinutes(intervals) {
  const sorted = intervals.slice().sort((a,b)=>a[0]-b[0]);
  let sum=0, start=null, end=null;
  for (const [a,b] of sorted) {
    if (start === null) { start=a; end=b; }
    else if (a<=end) end=Math.max(end,b);
    else { sum+=end-start; start=a; end=b; }
  }
  return Math.round((sum+(start===null?0:end-start))/60000);
}
// Read the export locally in chunks. Only sleep records are retained.
export async function readAppleSleep(file) {
  const reader=file.stream().getReader(), decoder=new TextDecoder();
  const nights=new Map();
  let buffer="";
  function consume(tag) {
    if (attr(tag,"type") !== "HKCategoryTypeIdentifierSleepAnalysis") return;
    const value=attr(tag,"value");
    if (!["HKCategoryValueSleepAnalysisAsleep","HKCategoryValueSleepAnalysisAsleepUnspecified",
      "HKCategoryValueSleepAnalysisAsleepCore","HKCategoryValueSleepAnalysisAsleepDeep",
      "HKCategoryValueSleepAnalysisAsleepREM","1","3","4","5"].includes(value)) return;
    const start=attr(tag,"startDate"), a=parseAppleDate(start), b=parseAppleDate(attr(tag,"endDate"));
    if (!Number.isFinite(a)||!Number.isFinite(b)||b<=a) return;
    const hour=Number(start.slice(11,13));
    if (hour>=12 && hour<18) return;
    let date=start.slice(0,10);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) return;
    if (hour>=18) date=shift(date,1);
    const watch=/watch/i.test(attr(tag,"sourceName"));
    const entry=nights.get(date)||{ watch:[], other:[] };
    entry[watch?"watch":"other"].push([a,b]); nights.set(date,entry);
  }
  try {
    while (true) {
      const {value,done}=await reader.read();
      buffer+=decoder.decode(value || new Uint8Array(),{stream:!done});
      const re=/<Record\b[^>]*>/g;
      let match, last=0;
      while ((match=re.exec(buffer))) { consume(match[0]); last=re.lastIndex; }
      const next=buffer.indexOf("<Record",last);
      buffer=next>=0 ? buffer.slice(next) : buffer.slice(-16);
      if (buffer.length>65536) buffer="";
      if(done) break;
    }
  } finally { reader.releaseLock(); }
  return [...nights].map(([date,e])=>({date, sleepMinutes:mergeMinutes(e.watch.length?e.watch:e.other)}))
    .filter(x=>x.sleepMinutes>0 && x.sleepMinutes<=1440);
}

export default function WeekPlanner({ profile, data, setData }) {
  const today=isoDate();
  const [first,setFirst]=useState(today);
  const [view,setView]=useState("planning");
  const [selected,setSelected]=useState(null);
  const [draft,setDraft]=useState(null);
  const [message,setMessage]=useState("");
  const [busy,setBusy]=useState(false);
  const [pending,setPending]=useState(null);
  const [playing,play]=useState(null);
  const plans=data.morningPlans || {};
  const dates=Array.from({length:7},(_,i)=>shift(first,i));
  function edit(date) { setSelected(date); setDraft(structuredClone(plans[date] || emptyDay())); setMessage(""); }
  function change(key,value) { setDraft(p=>({...p,[key]:value})); }
  function blockChange(id,patch) { setDraft(p=>({...p,blocks:p.blocks.map(b=>b.id===id?{...b,...patch}:b)})); }
  function save(e) {
    e.preventDefault();
    setData(p=>({...p,morningPlans:{...(p.morningPlans||{}),[selected]:draft}}));
    setSelected(null); setDraft(null); setMessage("Journée enregistrée.");
  }
  function fill() {
    setData(p=>{
      const next={...(p.morningPlans||{})};
      dates.forEach(d=>{ if (!next[d]) next[d]=starter(d); });
      return {...p,morningPlans:next};
    });
    setMessage("Modèle ajouté aux journées vides. Ajuste-le selon tes cours au dojo.");
  }
  async function importFile(e) {
    const file=e.target.files?.[0]; e.target.value="";
    if(!file) return;
    setBusy(true); setMessage("");
    try {
      const rows=(await readAppleSleep(file)).filter(row=>dates.includes(row.date));
      if(!rows.length) throw new Error("Aucune nuit de sommeil reconnue pour les 7 jours affichés.");
      setPending(rows);
    } catch(err) { setMessage("Import impossible. "+err.message); }
    finally {setBusy(false);}
  }
  function confirmImport() {
    setData(p=>{
      const next={...(p.morningPlans||{})};
      pending.forEach(({date,sleepMinutes})=>{next[date]={...(next[date]||emptyDay()),sleepMinutes,sleepSource:"Apple Santé"};});
      return {...p,morningPlans:next};
    });
    setMessage(pending.length+" nuit(s) importée(s).");setPending(null);
  }
  const tabs=<div className="kl-week-tabs" aria-label="Vue du planning"><button type="button" aria-pressed={view==="planning"} onClick={()=>setView("planning")}><CalendarDays size={17}/> Planning</button><button type="button" aria-pressed={view==="trends"} onClick={()=>setView("trends")}><Activity size={17}/> Tendances</button></div>;
  if(view==="trends") return <div className="kl-week">{tabs}<SleepTrends plans={plans}/></div>;
  return <div className="kl-week">
    {tabs}
    <div className="kl-week-heading"><div><small>PLANIFICATION PERSONNELLE · {profile?.nom}</small>
      <h1>Mes 7 prochains jours</h1><p>Prépare tes matins et compare ton sommeil prévu au sommeil enregistré.</p></div>
      <button type="button" onClick={fill}><Plus size={17}/> Ajouter un modèle</button></div>
    <div className="kl-week-nav">
      <button aria-label="7 jours précédents" onClick={()=>setFirst(shift(first,-7))}><ChevronLeft size={19}/></button>
      <strong>{parseLocal(first).toLocaleDateString("fr-CA",{day:"numeric",month:"short"})} – {parseLocal(dates[6]).toLocaleDateString("fr-CA",{day:"numeric",month:"short"})}</strong>
      <button aria-label="7 jours suivants" onClick={()=>setFirst(shift(first,7))}><ChevronRight size={19}/></button>
      <button onClick={()=>setFirst(today)}>Aujourd’hui</button>
    </div>
    <div className="kl-week-grid">{dates.map(date=>{
      const d=plans[date], sleep=d?plannedSleep(d.bed,d.wake):null;
      return <button type="button" key={date} className={"kl-week-day"+(date===today?" today":"")} onClick={()=>edit(date)}>
        <div className="kl-week-day-head"><span><strong>{parseLocal(date).toLocaleDateString("fr-CA",{weekday:"long"})}</strong><small>{parseLocal(date).toLocaleDateString("fr-CA",{day:"numeric",month:"long"})}</small></span><Pencil size={16}/></div>
        {d ? <>
          <div className="kl-week-times"><span><Sunrise size={16}/> {d.wake || "—"}</span><span><Moon size={16}/> {d.bed || "—"}</span></div>
          {d.appleSleep?.sleepStart && <div className="kl-week-detail"><span>Apple · sommeil estimé de {d.appleSleep.sleepStart} à {d.appleSleep.sleepEnd}</span></div>}
          <div className="kl-week-blocks">{d.blocks?.length ? d.blocks.map(b=><span key={b.id}><IconFor type={b.type} size={17}/> {b.type} · {b.duration} min {b.done&&<Check size={14}/>}</span>) : <span>Repos / aucune séance prévue</span>}</div>
          <div className="kl-week-detail"><Coffee size={16}/><span>{d.breakfast || "Déjeuner à préciser"}</span></div>
          <div className="kl-week-detail"><BedDouble size={16}/><span>Au lit {durationLabel(sleep)} · Réel {durationLabel(d.sleepMinutes)}</span></div>
          {d.appleSleep?.phases && <div className="kl-week-detail"><span>Phases · {Object.entries(d.appleSleep.phases).map(([k,v])=>({core:"Léger",deep:"Profond",rem:"Paradoxal",asleep:"Endormi",awake:"Éveil"}[k]||k)+": "+v+" min").join(" · ")}</span></div>}
          <div className="kl-week-detail"><Moon size={16}/><span>Score de sommeil {d.sleepScore === "" || d.sleepScore == null ? "—" : d.sleepScore + " / 100"}</span></div>
        </> : <span className="kl-week-empty"><Plus size={18}/> Planifier cette journée</span>}
      </button>;
    })}</div>
    
    <section className="kl-week-import"><h2><BedDouble size={20}/> Sommeil Apple Watch</h2>
      <p>Tu peux saisir la durée réelle dans chaque journée ou importer le fichier export.xml de l’app Santé. Le traitement se fait sur cet appareil.</p>
      <label className="kl-week-upload"><Upload size={17}/> {busy?"Lecture en cours…":"Importer un export Santé XML"}
        <input type="file" accept=".xml,text/xml,application/xml" disabled={busy} onChange={importFile}/></label>
      <p className="kl-week-hint">Dans Santé sur iPhone, touche ton profil puis « Exporter toutes les données de Santé ». Décompresse le ZIP dans Fichiers et sélectionne export.xml. L’import est manuel.</p>
      {pending && <div className="kl-week-confirm"><p>Importer {pending.length} nuit(s) ? Les durées déjà saisies aux mêmes dates seront remplacées.</p>
        <button onClick={confirmImport}>Confirmer l’import</button> <button onClick={()=>setPending(null)}>Annuler</button></div>}
    </section>
    {message&&<p role="status" className="kl-week-message">{message}</p>}
    {playing&&<MorningTimer block={playing} close={()=>play(null)} complete={()=>{
   blockChange(playing.id,{done:true})
   setData(p=>{const day=p.morningPlans?.[selected];if(!day)return p
   return {...p,morningPlans:{...p.morningPlans,[selected]:{...day,blocks:day.blocks.map(b=>b.id===playing.id?{...b,done:true}:b)}}}})
   }}/>}
    {selected && draft && <div className="kl-week-overlay" onClick={()=>setSelected(null)}>
      <form className="kl-week-form" onClick={e=>e.stopPropagation()} onSubmit={save} role="dialog" aria-modal="true" aria-label="Modifier la journée">
        <h2>{parseLocal(selected).toLocaleDateString("fr-CA",{weekday:"long",day:"numeric",month:"long"})}</h2>
        <p className="kl-week-hint">Le coucher correspond au soir précédent le réveil affiché.</p>
        {draft.appleSleep?.sleepStart && draft.appleSleep?.sleepEnd && <div className="kl-week-hint">
          Sommeil estimé par Apple · endormissement {draft.appleSleep.sleepStart} · fin du sommeil {draft.appleSleep.sleepEnd}.
          <button type="button" onClick={()=>setDraft(p=>({...p,bed:p.appleSleep.sleepStart, wake:p.appleSleep.sleepEnd,bedSource:"Apple Santé estimé",wakeSource:"Apple Santé estimé"}))}>Utiliser ces horaires</button>
        </div>}
        <div className="kl-week-fields">
          <label>Réveil<input type="time" required value={draft.wake} onChange={e=>setDraft(p=>({...p,wake:e.target.value,wakeSource:"Saisie manuelle"}))}/></label>
          <label>Coucher la veille<input type="time" required value={draft.bed} onChange={e=>setDraft(p=>({...p,bed:e.target.value,bedSource:"Saisie manuelle"}))}/></label>
          <label>Sommeil réel (heures et minutes)<input type="time" value={draft.sleepMinutes===""?"":String(Math.floor(Number(draft.sleepMinutes)/60)).padStart(2,"0")+":"+String(Number(draft.sleepMinutes)%60).padStart(2,"0")} onChange={e=>{const value=e.target.value;setDraft(p=>({...p,sleepMinutes:value?minutes(value):"",sleepSource:"Saisie manuelle"}));}}/></label>
          <label>Score Apple de sommeil / 100<input type="number" min="0" max="100" step="1" value={draft.sleepScore ?? ""} onChange={e=>change("sleepScore",e.target.value === "" ? "" : Number(e.target.value))}/></label>
          <label>Énergie / 10<input type="number" min="1" max="10" value={draft.energy} onChange={e=>change("energy",e.target.value)}/></label>
        </div>
        <p className="kl-week-hint">Temps au lit prévu · {durationLabel(plannedSleep(draft.bed,draft.wake))}. Le sommeil réel peut être plus court. Recopie le score affiché dans Sommeil sur ta montre.</p>
        <label>Déjeuner<input value={draft.breakfast} onChange={e=>change("breakfast",e.target.value)}/></label>
        <h3>Programme · {draft.blocks.reduce((n,b)=>n+Number(b.duration||0),0)} min</h3>
        <MorningPicker add={b=>change("blocks",[...draft.blocks,b])}/>
        {draft.blocks.map(b=><div className="kl-week-block-edit" key={b.id}>
          {guided[b.sessionId]?<div style={{gridColumn:"1 / -1"}}><strong>{b.type}</strong> · {b.duration} min<br/><button type="button" onClick={e=>{
 const form=e.currentTarget.form;if(!form.reportValidity())return;
 setData(p=>({...p,morningPlans:{...(p.morningPlans||{}),[selected]:draft}}));play(b)
}}>▶ Enregistrer et lancer</button></div>:<><select aria-label="Activité" value={b.type} onChange={e=>blockChange(b.id,{type:e.target.value})}>{TYPES.map(([type])=><option key={type}>{type}</option>)}</select>
          <label>Minutes<input type="number" min="0" max="600" required value={b.duration} onChange={e=>blockChange(b.id,{duration:Number(e.target.value)})}/></label></>}
          <label><input type="checkbox" checked={!!b.done} onChange={e=>blockChange(b.id,{done:e.target.checked})}/> Fait</label>
          <button type="button" aria-label="Supprimer cette activité" onClick={()=>change("blocks",draft.blocks.filter(x=>x.id!==b.id))}><Trash2 size={16}/></button>
          <input aria-label="Consignes de l’activité" placeholder="Exercices ou kata à travailler" value={b.notes||""} onChange={e=>blockChange(b.id,{notes:e.target.value})}/>
        </div>)}
        <button type="button" onClick={()=>change("blocks",[...draft.blocks,{id:uid(),type:"Kata",duration:10,done:false,notes:""}])}><Plus size={16}/> Ajouter une activité</button>
        <label>Notes<input value={draft.notes||""} onChange={e=>change("notes",e.target.value)}/></label>
        <div className="kl-week-actions"><button type="button" onClick={()=>setSelected(null)}>Annuler</button><button type="submit">Enregistrer</button></div>
      </form>
    </div>}
  </div>;
}

const repeatRounds=(n,...steps)=>Array.from({length:n},(_,i)=>steps.map(([s,name,hint])=>[s,name,hint,i+1,n])).flat();
const easyBike=[300,"Vélo facile","Résistance légère, reste assis. Effort 2 sur 10."];
const easyRow=[300,"Rameur facile","18 coups par minute. Pousse avec les jambes, puis buste et bras. Retour en sens inverse."];
const finishBike=[300,"Vélo de récupération","Diminue progressivement la résistance."];
const finishRow=[300,"Rameur de récupération","16 à 18 coups par minute, sans forcer."];
const guided={
 bikeBase:["Vélo","Endurance de fond",[easyBike,[1200,"Allure régulière","75 à 90 tours par minute. Tu dois pouvoir parler."],finishBike]],
 bikeLegs:["Vélo","Endurance des jambes",[easyBike,...repeatRounds(4,[180,"Résistance soutenue","65 à 80 tours par minute. Effort 6 sur 10, bassin stable."],[120,"Pédalage facile","Allège la résistance."]),finishBike]],
 bikeFast:["Vélo","Accélérations",[[480,"Vélo progressif","Monte doucement de 3 à 5 sur 10."],...repeatRounds(6,[10,"Accélère","Reste assis. Garde le contrôle."],[110,"Récupère à vélo","Relâche les jambes."]),finishBike]],
 rowStart:["Rameur","Découverte",[[180,"Rame doucement","16 à 18 coups par minute, amplitude confortable."],...repeatRounds(3,[120,"Rame régulièrement","18 à 20 coups par minute. Jambes, buste, bras."],[60,"Retour facile","16 coups par minute."]),[180,"Retour au calme","Relâche les épaules."]]],
 rowBase:["Rameur","Endurance",[easyRow,[900,"Rythme régulier","20 à 22 coups par minute. Effort 5 sur 10."],finishRow]],
 rowPower:["Rameur","Puissance",[easyRow,...repeatRounds(5,[20,"Poussées puissantes","22 à 26 coups par minute. Pousse avec les jambes."],[100,"Rame doucement","16 à 18 coups par minute."]),finishRow]],
 mix:["Circuit","Vélo, rameur et karaté",[easyBike,...repeatRounds(3,[120,"Vélo soutenu","Effort 6 sur 10."],[20,"Passe au rameur","Attends l’arrêt des pédales. Attache les pieds."],[120,"Rameur soutenu","Pousse régulièrement sans tirer avec le dos."],[20,"Descends du rameur","Détache les pieds, libère ton espace."],[20,"Position du cavalier","Genoux dans l’axe des pieds."],[40,"Transitions","Alterne les positions avant et cavalier sans précipitation."],[20,"Retour au vélo","Installe-toi sans te presser."]),[420,"Pédalage léger","Ralentis progressivement."]]]
};
const drills={
 punch:["Bras rapides","Direct gauche puis droit, sans contact. Freine avant de tendre le coude.","Deux directs puis retour en garde."],
 hips:["Hanches","Pivote doucement sur les avant-pieds. Genoux dans l’axe.","Deux rotations courtes du bassin, sans bloquer les pieds."],
 stance:["Positions","Passe lentement de la garde au cavalier à faible profondeur.","Un déplacement vif, puis stabilise. Alterne les côtés."],
 legs:["Jambes","Petits demi-squats sans charge, talons au sol.","Deux remontées rapides en demi-squat, sans saut."],
 feet:["Jeu de jambes","Petits pas latéraux souples, sans croiser les pieds.","Un pas rapide à droite puis à gauche, arrêt stable."]
};
for(const [id,[title,prep,action]] of Object.entries(drills)){
 guided[id]=["Explosivité",title,[[120,"Marche facile","Balance les bras et relâche les épaules."],[120,"Répétition lente",prep],[60,"Accélération progressive","Même geste à mi-vitesse. Reste relâché."],...repeatRounds(6,[8,title,action],[52,"Repos","Respire. Arrête si tu perds en précision."]),[60,"Marche lente","Relâche les épaules."]]];
}
const strength={
 blades:["Omoplates",["Ouverture en W","Coudes près des côtes. Ouvre les avant-bras sans hausser les épaules."],["Glissés au mur","Avant-bras au mur, glisse vers le haut sans cambrer."],["Poussées scapulaires","Mains au mur, bras tendus. Éloigne le thorax du mur puis relâche doucement."]],
 arms:["Bras",["Flexion gauche","Freine légèrement le poignet gauche avec la main droite pendant la flexion du coude."],["Flexion droite","Inverse les mains. Garde le coude près du corps."],["Pompes au mur","Fléchis les coudes puis repousse le mur. Corps aligné."]],
 abs:["Abdominaux",["Respiration abdominale","Sur le dos, pieds posés, expire en contractant doucement le ventre. Respire librement."],["Bras alternés","Même position. Descends un bras derrière la tête sans creuser le dos, puis alterne."],["Glissés de talon","Glisse lentement un talon au sol puis ramène-le. Alterne sans bouger le bassin."]]
};
for(const [id,[name,...steps]] of Object.entries(strength)){
 guided[id]=["Renforcement",name,[[120,"Mise en route",id==="abs"?"Allonge-toi, genoux pliés. Respire sans bloquer.":"Mobilise doucement épaules et coudes près d’un mur."],...repeatRounds(3,...steps.flatMap(([label,hint])=>[[35,label,hint],[25,"Repos","Relâche et prépare le geste suivant."]])),[60,"Retour au calme","Respire tranquillement."]]];
}
// Séance technique de kata : 15 minutes, récupération incluse.
guided.kataKime=["Explosivité","Kata — Explosivité et kime",[
 [120,"Relâchement et préparation","Mobilise doucement les épaules, coudes et poignets; gestes lents sans douleur. Cette séance suit ton échauffement habituel."],
 [30,"Coups isolés — arrêt net","Alterne les bras : trois coups par côté, espace-les. Accélère, freine avant le verrouillage du coude, puis relâche.",1,3],
 [30,"Repos","Respire, relâche les épaules et vérifie ta précision.",1,3],
 [30,"Coups isolés — arrêt net","Alterne les bras : trois coups par côté, espace-les. Accélère, freine avant le verrouillage du coude, puis relâche.",2,3],
 [30,"Repos","Respire, relâche les épaules et vérifie ta précision.",2,3],
 [30,"Coups isolés — arrêt net","Alterne les bras : trois coups par côté, espace-les. Accélère, freine avant le verrouillage du coude, puis relâche.",3,3],
 [30,"Repos","Respire, relâche les épaules et vérifie ta précision.",3,3],
 [25,"Hikite — coordination","Alterne les bras. Synchronise le retour du poing vers la hanche et l’avancée de l’autre, sans te frapper les côtes.",1,2],
 [35,"Repos","Relâche tes bras. Privilégie la netteté, pas le bruit.",1,2],
 [25,"Hikite — coordination","Alterne les bras. Synchronise le retour du poing vers la hanche et l’avancée de l’autre, sans te frapper les côtes.",2,2],
 [35,"Repos","Relâche tes bras. Privilégie la netteté, pas le bruit.",2,2],
 [25,"Hanches — transfert","Sans douleur, pivote progressivement, mains aux hanches puis ajoute un coup contrôlé de chaque côté. Genoux dans l’axe.",1,2],
 [35,"Repos","Reviens à une position confortable. Ne force pas une rotation douloureuse.",1,2],
 [25,"Hanches — transfert","Sans douleur, pivote progressivement, mains aux hanches puis ajoute un coup contrôlé de chaque côté. Genoux dans l’axe.",2,2],
 [35,"Repos","Reviens à une position confortable. Ne force pas une rotation douloureuse.",2,2],
 [20,"Horse stance — ancrage","Position du cavalier confortable. Quatre techniques espacées, bassin stable, genoux dans l’axe. Si douleur, reste debout."],
 [40,"Repos","Relâche les jambes et les épaules."],
 [20,"Transitions — arrêt stable","Change de position avec contrôle, puis immobilise-toi deux secondes. Ne descends pas au-delà de ta mobilité."],
 [40,"Repos","Respire. Ne poursuis pas si tu ressens une douleur."],
 [20,"Transitions et technique","Répète deux ou trois transitions, termine le geste et stabilise les appuis. Pas de rebond ni de blocage articulaire."],
 [40,"Repos","Relâche les bras et prépare un fragment de ton kata."],
 [30,"Fragment de kata — précision","Choisis trois à cinq techniques. Enchaîne à environ 25 à 50 pour cent de vitesse, sans douleur."],
 [30,"Repos et préparation","Vérifie tes appuis et tes fins de mouvement."],
 [30,"Fragment de kata — coordination","Reprends le même fragment à environ 75 pour cent, si indolore. Synchronise les bras, hanches et appuis."],
 [30,"Repos","Relâche et prépare la dernière répétition."],
 [30,"Fragment de kata — kime","Exécute à vitesse maîtrisée, proche de la compétition seulement si indolore. Freine nettement sans verrouiller."],
 [30,"Fin de séance","Respire et relâche. Note ta netteté, ta stabilité et ton aisance; ne recherche pas le bruit."]
]];
const lengthMin=id=>guided[id][2].reduce((n,s)=>n+s[0],0)/60;
const mmss=s=>Math.floor(s/60)+":"+String(s%60).padStart(2,"0");

function MorningTimer({block,close,complete}){
 const [,name,steps]=guided[block.sessionId];
 const dialog=React.useRef(null), audio=React.useRef(null), lock=React.useRef(null);
 const [state,set]=useState({index:0,left:steps[0][0],running:false});
 const [sound,toggle]=useState(true);
 const {index,left,running}=state, step=steps[index];
 function mute(){window.speechSynthesis?.cancel()}
 function cue(text,short=false){
  if(!sound)return;
  try{
   const a=audio.current;
   if(a){const osc=a.createOscillator(),gain=a.createGain();osc.frequency.value=short?540:890;
   osc.connect(gain);gain.connect(a.destination);gain.gain.value=.09;gain.gain.exponentialRampToValueAtTime(.001,a.currentTime+.13);osc.start();osc.stop(a.currentTime+.15)}
  }catch{}
  if(text&&window.speechSynthesis){try{mute();const u=new SpeechSynthesisUtterance(text);u.lang="fr-CA";window.speechSynthesis.speak(u)}catch{}}
 }
 function unlock(){
  try{audio.current??=new (window.AudioContext||window.webkitAudioContext)();audio.current.resume().catch(()=>{})}catch{}
 }
 function start(){
  if(running){mute();set({...state,running:false});return}
  unlock();cue(left===step[0]?step[1]+". "+step[2]:"Reprise. "+step[1]);
  set({...state,running:true,end:Date.now()+left*1000})
 }
 React.useEffect(()=>{
  const el=dialog.current;el.showModal()
  return ()=>{el.close();mute();audio.current?.close().catch(()=>{})}
 },[])
 React.useEffect(()=>{
  if(!running)return;
  let live=true,previous=left;
  navigator.wakeLock?.request("screen").then(l=>{if(live)lock.current=l;else l.release()}).catch(()=>{})
  function hide(){if(document.hidden){mute();set(p=>({...p,running:false}))}}
  document.addEventListener("visibilitychange",hide)
  const timer=setInterval(()=>{
   if(!live)return
   const seconds=Math.max(0,Math.ceil((state.end-Date.now())/1000))
   if(seconds===previous)return
   previous=seconds
   if(seconds>0){if(seconds<=3)cue(null,true);set(p=>({...p,left:seconds}));return}
   clearInterval(timer)
   const next=steps[index+1]
   if(!next){cue("Séance terminée");set({index:index+1,running:false,left:0});complete();return}
   cue(next[1]+". "+next[2]);set({index:index+1,left:next[0],running:true,end:Date.now()+next[0]*1000})
  },150)
  return ()=>{live=false;clearInterval(timer);document.removeEventListener("visibilitychange",hide);lock.current?.release().catch(()=>{});lock.current=null}
 },[running,index,state.end,sound])
 return <dialog ref={dialog} onCancel={close} onClick={e=>e.stopPropagation()} style={{width:"min(92vw,460px)",maxHeight:"90dvh",border:0,borderRadius:22,padding:22,color:"#f4fff5",background:"#122e2b",margin:"auto",textAlign:"center"}} aria-label={name}>
 <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}><strong>{name}</strong><button type="button" onClick={close}>{step?"Quitter":"Fermer"}</button></div>
 {step?<><progress value={index+1-left/step[0]} max={steps.length} style={{width:"100%",accentColor:"#bdf453",margin:"18px 0"}}/>
 <div>{index+1} / {steps.length} {step[3]&&" · Tour "+step[3]+" / "+step[4]}</div>
 <h2 style={{color:"white",justifyContent:"center"}}>{step[1]}</h2>
 <div style={{fontSize:"clamp(52px,15vw,84px)",fontWeight:800,color:"#c0f55e",fontVariantNumeric:"tabular-nums"}}>{mmss(left)}</div>
 <p style={{color:"white"}}>{step[2]}</p>
 <button type="button" style={{background:"#c0f55e",color:"#132b20",width:"100%",minHeight:52,justifyContent:"center"}} onClick={start}>{running?"Pause":index||left!==step[0]?"Reprendre":"Démarrer"}</button>
 <p style={{color:"white"}}>Ensuite · {steps[index+1]?.[1]||"Fin"}</p>
 <button type="button" aria-pressed={sound} onClick={()=>{mute();unlock();toggle(!sound)}}>{sound?"Son activé":"Son coupé"}</button>
 {!running&&sound&&<button type="button" onClick={()=>{unlock();cue("Prêt pour la séance")}}>Tester le son</button>}
 <div style={{marginTop:12,fontSize:14}}>Garde l’écran ouvert. La séance se met en pause en arrière-plan.</div>
 </>:<h2 style={{color:"white"}}>Séance terminée ✓</h2>}
 </dialog>
}
function MorningPicker({add}){
 const [group,choose]=useState("Vélo")
 return <details style={{padding:12,borderRadius:16,background:"#eaf3ef",color:"#163733"}}>
 <summary style={{cursor:"pointer",fontWeight:750}}>＋ Séances guidées · {Object.keys(guided).length}</summary>
 <div style={{display:"flex",flexWrap:"wrap",gap:5,margin:"12px 0"}}>{[...new Set(Object.values(guided).map(x=>x[0]))].map(g=><button key={g} type="button" aria-pressed={g===group} style={{background:g===group?"#164e42":"white",color:g===group?"white":"#164e42"}} onClick={()=>choose(g)}>{g}</button>)}</div>
 {Object.entries(guided).filter(([,g])=>g[0]===group).map(([id,[,name,steps]])=><div key={id} style={{display:"flex",gap:6,alignItems:"center",borderTop:"1px solid #cadbd4",padding:"10px 0"}}>
 <details style={{flex:1}}><summary style={{cursor:"pointer"}}>{name} · {lengthMin(id)} min</summary>
 {steps.filter(s=>!s[3]||s[3]===1).map((s,i)=><div key={i} style={{fontSize:14,paddingTop:5}}>{s[4]?s[4]+" × ":""}{mmss(s[0])} · {s[1]}</div>)}</details>
 <button type="button" aria-label={"Ajouter "+name} onClick={()=>add({id:uid(),sessionId:id,type:group+" · "+name,duration:lengthMin(id),done:false,notes:""})}><Plus size={18}/> Ajouter</button></div>)}
 <small>Commence sans douleur. Arrête si une douleur apparaît. Réserve les efforts rapides à une reprise bien tolérée.</small>
 </details>
}
