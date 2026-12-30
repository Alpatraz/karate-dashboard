import React, { useEffect, useState } from "react";
import { Link2, Copy, RefreshCw, ShieldCheck } from "lucide-react";
import { db, supabaseUrl, publishableKey } from "../Cloud.jsx";

export default function AppleHealthLink({ profile, setData, tab, plans }) {
  const [status,setStatus]=useState("Vérification de la connexion…");
  const [connected,setConnected]=useState(false);
  const [token,setToken]=useState("");
  const [busy,setBusy]=useState(false);
  const [expanded,setExpanded]=useState(false);
  const [checked,stamp]=useState("");
  const live=React.useRef(false);
  useEffect(()=>{live.current=true;return()=>{live.current=false}},[]);
  async function fetchNights(isCurrent=()=>live.current) {
    if(!db || !localStorage.getItem("kloud-on")) {setConnected(false);setStatus("Connecte ton compte dans Réglages & sauvegarde.");return;}
    const {data:{session}}=await db.auth.getSession();
    if(!session || session.user.id!==localStorage.getItem("kloud-on")) {setConnected(false);setStatus("Connexion Supabase requise.");return;}
    const {data,error}=await db.from("kl_apple_sleep").select("sleep_date,minutes,phases,updated_at")
      .eq("owner",session.user.id).eq("profile",profile.id).order("sleep_date",{ascending:false}).limit(1000);
    if(error){setConnected(false);setStatus("Liaison indisponible : "+error.message);return;}
    if(!isCurrent()||session.user.id!==localStorage.getItem("kloud-on")) return;
    stamp(new Date().toLocaleString("fr-CA",{dateStyle:"short",timeStyle:"short"}));
    setConnected(true);
    if(!data.length){setStatus("Aucune nuit reçue pour ce profil.");return;}
    setData(prev=>{
      const plans={...(prev.morningPlans||{})};let changed=false;
      for(const row of data){
        const old=plans[row.sleep_date]||{wake:"",bed:"",breakfast:"",blocks:[],sleepMinutes:"",sleepScore:"",energy:"",notes:""};
        if(old.appleSleep?.updatedAt===row.updated_at) continue;
        const bounds=row.phases?._bounds;
        const clock=v=>typeof v==="string" ? (v.match(/T(\d{2}:\d{2})/)||[])[1]||"" : "";
        const sleepStart=clock(bounds?.start), sleepEnd=clock(bounds?.end);
        const useDuration=old.sleepMinutes==null||old.sleepMinutes===""||old.sleepSource==="Apple Santé automatique";
        plans[row.sleep_date]={...old,appleSleep:{minutes:row.minutes,phases:Object.fromEntries(Object.entries(row.phases||{}).filter(([k,v])=>typeof v==="number")),sleepStart,sleepEnd,updatedAt:row.updated_at},
          ...(useDuration?{sleepMinutes:row.minutes,sleepSource:"Apple Santé automatique"}:{}),
          ...(sleepStart&&(!old.bed||old.bedSource==="Apple Santé estimé")?{bed:sleepStart,bedSource:"Apple Santé estimé"}:{}),
          ...(sleepEnd&&(!old.wake||old.wakeSource==="Apple Santé estimé")?{wake:sleepEnd,wakeSource:"Apple Santé estimé"}:{})};
        changed=true;
      }
      return changed?{...prev,morningPlans:plans}:prev;
    });
    setStatus("Dernière nuit reçue · "+data[0].sleep_date);
  }
  useEffect(()=>{
    let active=true;
    async function refresh(){if(active&&!document.hidden)try{await fetchNights(()=>active);}catch(e){if(active)setStatus("Lecture impossible : "+e.message);}}
    window.addEventListener("online",refresh);
    window.addEventListener("pageshow",refresh);
    window.addEventListener("kloud-change",onLogin);
    let owner=localStorage.getItem("kloud-on");
    function onLogin(){const next=localStorage.getItem("kloud-on");if(owner!==next){owner=next;refresh()}}
    refresh(); const timer=setInterval(refresh,300000);
    document.addEventListener("visibilitychange",refresh);
    return ()=>{active=false;window.removeEventListener("online",refresh);window.removeEventListener("pageshow",refresh);window.removeEventListener("kloud-change",onLogin);clearInterval(timer);document.removeEventListener("visibilitychange",refresh);};
  },[profile.id]);
  useEffect(()=>{if(tab!=="planning"){setToken("");setExpanded(false)}},[tab]);
  async function pair(){
    if(!db)return;
    if(token && !window.confirm("Créer un nouveau jeton invalidera le précédent. Continuer ?"))return;
    if(!token && !window.confirm("Créer ou remplacer le jeton de liaison Apple Santé pour ce profil ? Tout ancien raccourci associé cessera de fonctionner."))return;
    setBusy(true);
    try{
      const {data:{session}}=await db.auth.getSession();
      if(!session||session.user.id!==localStorage.getItem("kloud-on"))throw Error("Connecte d’abord ton compte Supabase.");
      const {data,error}=await db.rpc("kl_pair_apple",{p_profile:profile.id});
      if(error)throw error;
      setToken(data);setStatus("Jeton créé. Configure le raccourci sur ton iPhone.");
    }catch(e){setStatus("Association impossible : "+e.message);}
    finally{setBusy(false);}
  }
  async function revoke(){
    if(!window.confirm("Révoquer la liaison de ce profil ? Le raccourci ne pourra plus envoyer de données."))return;
    const {error}=await db.rpc("kl_unpair_apple",{p_profile:profile.id});
    if(error)setStatus(error.message);else{setToken("");setStatus("Liaison révoquée.");}
  }
  async function copy(value){
    try{await navigator.clipboard.writeText(value);setStatus("Copié dans le presse-papiers.");}
    catch{setStatus("Copie manuellement la valeur affichée.");}
  }
  const endpoint=supabaseUrl.replace(/[/]$/,"")+"/rest/v1/rpc/kl_receive_sleep";
  if(tab!=="planning"){
    if(!["dashboard","health"].includes(tab))return null;
    const today=new Date().toLocaleDateString("sv-SE");
    const date=Object.keys(plans||{}).filter(d=>d<=today&&plans[d]?.appleSleep?.minutes>0).sort().pop();
    const night=plans?.[date]?.appleSleep;
    const ok=status.startsWith("Dernière nuit reçue")&&status.endsWith(today);
    const error=/impossible|indisponible|requise|Connecte/.test(status);
    return <section style={{background:"white",borderRadius:18,padding:16,marginBottom:14,display:"flex",gap:10,alignItems:"center",justifyContent:"space-between",flexWrap:"wrap"}}>
      <div><strong>Sommeil · Apple Santé</strong>
      {night&&<div>{Math.floor(night.minutes/60)} h {String(night.minutes%60).padStart(2,"0")}{night.sleepStart&&night.sleepEnd?" · "+night.sleepStart+" – "+night.sleepEnd:""} · {date}</div>}
      <div role="status" style={{fontSize:13,color:error?"#ab2828":ok?"#176547":"#875000"}}>● {ok?"Nuit du jour reçue":status.startsWith("Dernière nuit")?"En attente de la nuit du jour":status}</div>
      {checked&&<small>Dernière vérification réussie · {checked}</small>}</div>
      <button type="button" className="kl-btn kl-btn-outline" onClick={()=>fetchNights().catch(e=>setStatus("Lecture impossible · "+e.message))}><RefreshCw size={16}/> Actualiser</button>
    </section>
  }
  return <section className="kl-week-import">
    <h2><Link2 size={20}/> Liaison Apple Santé</h2>
    <p role="status">{status}</p>
    <div className="kl-week-tabs">
      <button type="button" disabled={!connected||busy} onClick={pair}><ShieldCheck size={16}/> Créer le jeton</button>
      <button type="button" onClick={()=>setExpanded(!expanded)}>Configuration Raccourcis</button>
      <button type="button" disabled={!connected} onClick={()=>fetchNights().catch(e=>setStatus(e.message))}><RefreshCw size={16}/> Actualiser</button>
    </div>
    {token&&<div className="kl-week-confirm">
      <p>Jeton privé, visible une seule fois. Il permet uniquement d’envoyer des nuits à ce profil.</p>
      <input readOnly value={token} aria-label="Jeton privé"/>
      <button type="button" onClick={()=>copy(token)}><Copy size={16}/> Copier le jeton</button>
    </div>}
    {expanded&&<div className="kl-week-setup">
      <ol>
        <li>Dans Raccourcis, crée une automatisation quotidienne après ton réveil. Choisis « Exécuter immédiatement » si disponible.</li>
        <li>Avec « Rechercher des échantillons Santé », récupère l’analyse du sommeil des dernières 18 heures. Sélectionne les données de ta montre et exclue « Au lit ».</li>
        <li>Pour chaque échantillon, crée un dictionnaire avec start et end au format ISO 8601 avec fuseau, et stage égal à la valeur de Santé (par exemple « Profond », « Fondamental », « Paradoxal » ou « Actif »). Karaté Life traduit automatiquement ces valeurs. Regroupe les dictionnaires dans une liste.</li>
        <li>Ajoute « Obtenir le contenu de l’URL », méthode POST, corps JSON avec p_token (ton jeton), p_date (date du réveil AAAA-MM-JJ) et p_samples (la liste).</li>
        <li>Ajoute les en-têtes apikey avec la clé publique ci-dessous et Content-Type avec application/json. Lance une fois le raccourci pour autoriser l’accès à Santé et au réseau.</li>
      </ol>
      <p>Adresse du service</p><input readOnly value={endpoint} aria-label="Adresse du service"/>
      <button type="button" onClick={()=>copy(endpoint)}>Copier l’adresse</button>
      <p>Clé publique Supabase</p><input readOnly value={publishableKey||""} aria-label="Clé publique"/>
      <button type="button" onClick={()=>copy(publishableKey)}>Copier la clé publique</button>
      <p>Le score Apple sur 100 reste à saisir manuellement. La montre doit avoir synchronisé sa nuit avec Santé avant l’envoi.</p>
      <button type="button" disabled={!connected} onClick={revoke}>Révoquer la liaison</button>
    </div>}
  </section>;
}
