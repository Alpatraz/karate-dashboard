import React,{useState,useEffect} from 'react'
const programs=[
 ['Physique','Jambes et appuis',3,[
 ['Squat vers une chaise','Chaise stable contre un mur. Recule les hanches, effleure le siège et remonte. Genoux dans la direction des orteils.'],
 ['Mollets debout','Une main au mur, monte sur les deux pointes de pieds, puis redescends lentement.'],
 ['Position de cavalier haute','Pieds à largeur confortable, fléchis légèrement et garde le poids réparti. Relâche au besoin.'],
 ['Pas de kata','Avance puis recule en position haute, sans impact. Stabilise chaque arrivée. Change de jambe à mi-parcours.']]],
 ['Physique','Haut du corps et contrôle',2,[
 ['Pompes au mur','Mains au mur à hauteur de poitrine, corps aligné. Plie les coudes, puis repousse doucement.'],
 ['Glissés au mur','Face au mur, fais glisser les avant-bras vers le haut sans hausser les épaules.'],
 ['Omoplates','Debout, coudes pliés, ramène-les en arrière doucement puis relâche.'],
 ['Poings alternés','Pieds stables, alterne des frappes dans le vide à vitesse modérée. Évite de verrouiller les coudes.']]],
 ['Mobilité','Étirements après le dojo',2,[
 ['Mollet','Face au mur, recule le pied indiqué, talon au sol. Fléchis le genou avant.'],
 ['Arrière de cuisse','Assis sur une chaise stable, avance le talon indiqué, genou souple. Incline le buste depuis les hanches.'],
 ['Épaule','Ramène le bras indiqué devant la poitrine. Soutiens le haut du bras sans appuyer sur le coude.'],
 ['Avant-bras','Bras indiqué tendu souplement, paume vers le haut. Guide doucement les doigts vers le sol.']]],
 ['Mobilité','Étirements du haut du corps',2,[
 ['Pectoral','Avant-bras du côté indiqué contre un montant, coude sous l’épaule. Tourne légèrement le torse à l’opposé.'],
 ['Triceps','Lève le bras indiqué, plie le coude et rapproche la main du haut du dos sans tirer.'],
 ['Dos et flanc','Assis, lève le bras indiqué et incline légèrement le buste du côté opposé.']]]
]
function steps([type,,rounds,moves]){
 const stretch=type==='Mobilité'
 return Array.from({length:rounds},(_,r)=>moves.flatMap(([name,hint])=>(stretch?['gauche','droit']:['']).flatMap(side=>[
 [name+(side?' · côté '+side:''),hint,stretch?30:40,r+1],
 [stretch?'Transition':'Repos','Respire et prépare la suite.',stretch?10:20,r+1]
 ]))).flat().slice(0,-1)
}
const clock=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
const lengthOf=p=>steps(p).reduce((n,x)=>n+x[2],0)
export function Guide(){
 return <article className="coachKL"><h2>Mode d’emploi</h2>{[
 ['Commencer','Vérifie le profil actif. Dans Accueil, Bilan sert à noter ta forme. Séance sert à consigner une activité déjà faite.'],
 ['Préparer ta semaine','Plus → Planning 7 jours. Alterne tes cours et tes séances physiques. Garde une journée légère après une séance exigeante.'],
 ['Faire une séance','S’entraîner → Programmes. Choisis un circuit, lis les consignes et échauffe-toi. Le minuteur alterne effort et repos. Garde cet écran ouvert. Si tu quittes la vue, le minuteur est réinitialisé.'],
 ['T’étirer','Après une activité légère ou le dojo, choisis un programme Étirements. Le minuteur indique chaque côté. Reste dans une amplitude confortable, sans rebond.'],
 ['Garder une trace','À la fin, touche Ajouter au journal, ajuste la durée et note ton effort réel avant de valider. Journal permet aussi de saisir un cours ou de corriger une séance.'],
 ['Travailler un kata','Vidéos ouvre le Studio pour préparer une séance, importer des vidéos ou diffuser. Fiches regroupe les techniques, corrections et objectifs de maîtrise.'],
 ['Suivre ta forme','Plus → Santé. Bilan suit la forme quotidienne et le poids. Blessures affiche les gênes et le dernier sommeil importé, si disponible. La connexion Apple Santé se règle dans Planning 7 jours.'],
 ['Repas','Analyse une photo ou saisis les aliments. Vérifie les portions et les sauces avant de valider. L’analyse en ligne utilise des crédits.'],
 ['Faire le point','Plus → Statistiques pour le volume de travail. Dans cette rubrique, choisis Objectifs pour tes priorités. Dans Gestion, vérifie le profil et les sauvegardes avant un changement d’appareil.']
 ].map(([a,b])=><details key={a}><summary>{a}</summary><p>{b}</p></details>)}</article>
}
export default function Coach({ctx}){
 const [p,P]=useState(null),[elapsed,E]=useState(0),[start,S]=useState(null),[now,N]=useState(0)
 useEffect(()=>{if(start===null)return;const id=setInterval(()=>N(Date.now()),250);return()=>clearInterval(id)},[start])
 const t=Math.floor((elapsed+(start===null?0:now-start))/1000)
 const total=p?lengthOf(p):0
 useEffect(()=>{if(p&&t>=total&&start!==null){S(null);E(total*1000)}},[p,t,total,start])
 function reset(){S(null);E(0);P(null)}
 let left=t
 const current=p&&steps(p).find(x=>{if(left<x[2])return true;left-=x[2];return false})
 return <section className="coachKL">
 <h2>{p?p[1]:'Programmes guidés'}</h2>
 {!p?programs.map(plan=><button key={plan[1]} onClick={()=>P(plan)}><small>{plan[0]} · {clock(lengthOf(plan))} min · {plan[2]} tours</small><strong>{plan[1]}</strong></button>):<>
 {current?<><small>Tour {current[3]} / {p[2]} · {clock(total-t)} restantes</small>
 <progress style={{width:'100%'}} max={total} value={t}/>
 <h3 aria-live="polite">{current[0]}</h3><strong style={{fontSize:48}}>{clock(current[2]-left)}</strong>
 <p>{current[1]}</p>
 <button className="run" onClick={()=>{const n=Date.now();if(start===null){N(n);S(n)}else{E(elapsed+n-start);S(null)}}}>{start!==null?'Pause':elapsed?'Reprendre':'Démarrer'}</button>
 <small>Garde cette page ouverte. Échauffe-toi 5 à 10 min avant de commencer. Arrête si tu ressens une douleur.</small>
 <details open={start===null}><summary>Déroulé du circuit</summary>{p[3].map(([a,b])=><p key={a}><b>{a}</b> — {b}</p>)}</details></>:<>
 <h3>Séance terminée · {clock(total)}</h3>
 <button className="run" onClick={()=>{ctx.edit('session',{title:p[1],category:p[0],duration:String(Math.round(total/60)),notes:p[2]+' tours · '+p[3].map(x=>x[0]).join(', ')});reset()}}>Ajouter au journal</button></>}
 <button onClick={()=>{if(!t||!current||window.confirm('Quitter cette séance en cours ?'))reset()}}>Retour aux programmes</button>
 </>}
 </section>
}