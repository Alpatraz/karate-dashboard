import {Demo,useClips} from './TrainingVideo.jsx'
import {attach,catalog,album} from './trainingClips.js'
import {drills,focus} from './kataFeedback.js'
import {readJSON} from './karatelife/core.js'
import {LocalVideo} from './PersonalVideoImport.jsx'
import {cycleState,sleepState} from './cycle.js'
import PoseCard from './PoseCard.jsx'
import {isoDate} from './karatelife/core.js'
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
function steps([type,,rounds,moves,custom]){
 if(custom)return custom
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
 ['Cycles et sommeil','Choisis 4, 8 ou 12 semaines. Enregistre tes séances sur deux jours distincts pour progresser. Le temps de travail varie de 20 à 40 secondes. Apple Santé du jour est prioritaire, puis le bilan manuel. Les seuils de 6 et 7 heures sont des réglages sportifs indicatifs.'],
 ['Mes exercices filmés','Vidéos → Albums Photos → Entraînement. Importe tes vidéos, garde la page ouverte et vérifie les propositions. Un sélecteur permet de corriger chaque extrait. Dans Programmes, ouvre Mes exercices filmés pour privilégier une vidéo. Elle se répète pendant le bloc de travail.'],
 ['Corrections vidéo','Dans Programmes, sélectionne une vidéo personnelle puis lance son analyse. Les conseils détectés alimentent jusqu’à trois séances Mixte ou Renforcement validées. Choisis Sans vidéo pour les désactiver. Les objectifs de puissance et de pliométrie se choisissent dans Priorité.'],
 ['Analyse de kata','Dans Vidéos, touche Lire sur une vidéo personnelle, puis Analyser le kata. Filme une seule personne en entier, caméra fixe. Les angles projetés dépendent du point de vue.'],
 ['Séance du jour','Depuis Accueil, choisis Commencer ma séance du jour. Vérifie fatigue, douleur et zone, puis sélectionne ton temps et ta priorité. Le programme peut être raccourci ou remplacé par du repos. Les exercices tournent après enregistrement.'],
 ['Faire une séance','S’entraîner → Programmes. Choisis un circuit, lis les consignes et échauffe-toi. Le minuteur alterne effort et repos. Garde cet écran ouvert. Si tu quittes la vue, le minuteur est réinitialisé.'],
 ['T’étirer','Après une activité légère ou le dojo, choisis un programme Étirements. Le minuteur indique chaque côté. Reste dans une amplitude confortable, sans rebond.'],
 ['Garder une trace','À la fin, touche Ajouter au journal, ajuste la durée et note ton effort réel avant de valider. Journal permet aussi de saisir un cours ou de corriger une séance.'],
 ['Travailler un kata','Vidéos ouvre le Studio pour préparer une séance, importer des vidéos ou diffuser. Fiches regroupe les techniques, corrections et objectifs de maîtrise.'],
 ['Suivre ta forme','Plus → Santé. Bilan suit la forme quotidienne et le poids. Blessures affiche les gênes et le dernier sommeil importé, si disponible. La connexion Apple Santé se règle dans Planning 7 jours.'],
 ['Repas','Analyse une photo ou saisis les aliments. Vérifie les portions et les sauces avant de valider. L’analyse en ligne utilise des crédits.'],
 ['Faire le point','Plus → Statistiques pour le volume de travail. Dans cette rubrique, choisis Objectifs pour tes priorités. Dans Gestion, vérifie le profil et les sauvegardes avant un changement d’appareil.']
 ].map(([a,b])=><details key={a}><summary>{a}</summary><p>{b}</p></details>)}</article>
}
function zoneOf(label){
 const s=String(label).toLowerCase()
 if(/dos|lomb|cerv|cou\b|thorax|poitrine|tête|abdo/.test(s))return 'Autre ou plusieurs zones'
 const low=/aine|adduct|hanche|genou|cheville|pied|jambe|cuisse|ischio|mollet|talon/.test(s)
 const high=/bras|épaule|poignet|coude|main|biceps|triceps/.test(s)
 return low===high?'Autre ou plusieurs zones':low?'Bas du corps':'Haut du corps'
}
function dailyPlan(minutes,fatigue,pain,zone,goal,offset,cycle={work:35,level:0},tips=[]){
 if(pain>=4||fatigue>=9||zone==='Autre ou plusieurs zones'||(pain>0&&zone==='Aucune'))return null
 const seated=zone==='Bas du corps',legs=zone==='Haut du corps',light=fatigue>=5||pain>0||seated||legs
 const easy=fatigue>=7
 const duration= Math.min(minutes,easy?9:light?15:minutes)
 const upper=[
 ['Garde assise','Sur une chaise stable avec dossier, garde les pieds au repos. Monte les mains en garde puis relâche les épaules.'],
 ['Hikite assis','Dos soutenu, ramène un coude vers la taille puis alterne, sans rotation du bassin.'],
 ['Omoplates assis','Dos soutenu, rapproche doucement les omoplates, tiens deux secondes et relâche.'],
 ['Tsuki assis','Alterne lentement les poings vers l’avant, sans verrouiller les coudes ni pousser avec les jambes.']]
 const lower=[...programs[0][3],['Transfert en zenkutsu','Fente courte et haute, déplace doucement le poids vers le pied avant et reviens. Change de côté à mi-temps.'],['Préparation du mae geri','Près d’un mur, monte un genou à faible hauteur et repose-le en contrôle. Alterne sans lancer le pied.']]
 const stretches=[...programs[2][3].slice(0,2),['Adducteurs en appui','Pieds un peu écartés, fléchis doucement la jambe opposée au côté indiqué. Garde le pied du côté étiré au sol, sans forcer.'],['Fléchisseurs de hanche','Pied du côté indiqué en arrière, pas court. Redresse le buste et ramène doucement le bassin sous toi.']]
 const arms=programs[2][3].slice(2).map(([a,b])=>[a,'Assis, dos soutenu. '+b])
 const hips=goal==='Hanches et adducteurs',kick=goal==='Souplesse des coups de pied'
 const target=!seated&&!easy&&(hips||kick)
 const technical=[
 ['Chambre latérale','À côté d’un support stable, lève le genou bas vers le côté, repose le pied lentement. Alterne sans incliner le buste.'],
 ['Retour du mae geri','Genou bas, déplie légèrement la jambe sans verrouiller, replie puis repose. Alterne sans élan.'],
 ['Ouverture de hanche','Lève légèrement un genou, ouvre de quelques degrés puis referme. Alterne avec un appui stable.']]
 const advanced=cycle.level===2?[lower[3],lower[4],technical[1]]:cycle.level===1?[lower[4],lower[3],lower[5]]:[]
 const power=target&&kick?[lower[5],technical[0],technical[2],technical[1]]:seated?upper:advanced.concat(legs?lower:lower.concat(programs[1][3]))
 const flex=target&&hips?[stretches[2],stretches[3],['Papillon assis','Assis, plantes des pieds rapprochées et dos droit. Laisse les deux genoux descendre librement, sans les pousser.'],stretches[1]]:target&&kick?[stretches[1],stretches[3],stretches[2],stretches[0]]:seated?arms:legs?stretches:stretches.concat(arms)
 const warm=seated?['Assis, dos soutenu, ouvre et ferme les mains puis mobilise les poignets.','Plie et déplie doucement les coudes, épaules basses.','Dessine de petits cercles avec les épaules, bras relâchés.']:['Marche tranquillement sur place, bras relâchés.','Alterne talons et pointes en gardant ton équilibre.','Fais de petits pas latéraux sans croiser les pieds.']
 const flow=[]
 const add=(a,b,n,phase)=>flow.push([a,b,n,phase])
 for(let i=0;i<5;i++)add('Échauffement',warm[i%3],60,'Mise en route')
 if(duration%2===0)add('Échauffement',warm[2],60,'Mise en route')
 const blocks=Math.floor((duration-5)/2)
 const specific=!light&&cycle.work!==20&&Object.hasOwn(focus,goal)
 const fixes=!light&&['Mixte','Renforcement'].includes(goal)?tips.map(t=>drills[t.key]).filter(Boolean):[]
 const mobility=specific||fixes.length&&blocks===1?0:target&&kick&&blocks===1?0:easy||target&&hips||goal==='Étirements'?blocks:goal==='Renforcement'?0:Math.max(1,Math.round(blocks/3))
 for(let i=0;i<blocks-mobility;i++){
 const special=specific&&(goal!=='Pliométrie'||i<2)
 const drill=fixes[i]
 const [a,b]=special?focus[goal][i%2]:drill||power[(offset+i)%power.length]
 const work=special?15:light?20:cycle.work
 for(let j=1;j<=2;j++){
 add(a,b,work,(special?goal:drill?'Correction vidéo':'Renforcement')+' · '+j+'/2')
 add('Repos','Respire tranquillement.',60-work,'Récupération')
 }}
 for(let i=0;i<mobility;i++){
 const [a,b]=flex[(offset+i)%flex.length]
 for(const side of ['gauche','droit']){
 add(a+(a==='Papillon assis'?' · '+(side==='gauche'?'1/2':'2/2'):' · côté '+side),b,30,'Étirements')
 add('Relâchement','Reviens doucement et prépare la suite.',30,'Récupération')
 }}
 const title=specific?goal:fixes.length?'Kata · corrections vidéo':target?goal:(mobility===blocks?'Étirements':mobility?'Circuit mixte':'Renforcement')+' · '+(seated?'garde assise':legs?'appuis':'karaté')
 return [mobility===blocks?'Mobilité':'Physique',title,1,Array.from(new Map(flow.filter(x=>!['Repos','Relâchement'].includes(x[0])).map(x=>[x[0]+x[1],x])).values()),flow,light?'Allégé':'Modéré']
}
function Daily({ctx,begin}){
 useClips()
 const [preferred,prefer]=useState('')
 const today=isoDate(),check=ctx.checkins.find(x=>x.date===today)
 const active=ctx.data.injuries.filter(x=>x.status!=='Résolue')
 const zones=[...new Set(active.map(x=>zoneOf(x.location)))]
 const [minutes,M]=useState(15),[fatigue,F]=useState(check?10-Number(check.energy):4)
 const [pain,D]=useState(Math.max(Number(check?.pain||0),...active.map(x=>Number(x.pain||0))))
 const [zone,Z]=useState(zones.length>1?'Autre ou plusieurs zones':zones[0]||'Aucune')
 const [goal,G]=useState('Mixte'),[stop,X]=useState(false)
 const offset=ctx.sessions.filter(x=>x.notes?.startsWith('Séance du jour ·')).length
 const [weeks,W]=useState(ctx.data.coachCycle?.weeks||4)
 const stored=ctx.data.coachCycle
 const cycle=cycleState(stored||{weeks,start:today},today,ctx.data.sessions)
 const night=sleepState(ctx.data.morningPlans?.[today]?.appleSleep?.minutes,check?.sleep)
 const effort=Math.max(fatigue,night.floor)
 const [preview,V]=useState(''),[ready,R]=useState(false)
 const source=ctx.data.kataSource||''
 const reports=ctx.data.kataReports||{}
 const files=readJSON('kl_media_'+ctx.profile.id,[])||[]
 const choices=new Map(files.filter(v=>v.fileId&&v.album!==album).map(v=>[v.fileId,(v.album||'Vidéos')+' · '+v.titre]))
 for(const [id,r] of Object.entries(reports))if(!choices.has(id))choices.set(id,r.title)
 const report=reports[source]
 const used=ctx.data.sessions.filter(s=>s.feedbackStamp===report?.stamp&&report?.stamp).length
 const tips=used<3?report?.tips||[]:[]
 const rotated=tips.length?tips.slice(used%tips.length).concat(tips.slice(0,used%tips.length)):[]
 const limited=cycle.work===20||effort>=5||pain>0||zone!=='Aucune'
 const jumps=goal==='Pliométrie'&&!limited
 const basePlan=stop||jumps&&!ready?null:dailyPlan(minutes,effort,pain,zone,limited&&Object.hasOwn(focus,goal)?'Mixte':goal,offset,cycle,rotated)
 const personal=files.filter(f=>f.album===album&&!f.excluded&&f.clips?.some(c=>catalog[c.kind]))
 const plan=attach(basePlan,preferred?personal.filter(f=>f.fileId===preferred):personal,goal,offset,limited)
 const applied=plan?.[4].some(x=>x[3].startsWith('Correction vidéo'))
 function saveCycle(){
 const next={id:crypto.randomUUID(),start:today,weeks}
 ctx.setData(old=>({...old,coachCycle:next}))
 return next
 }
 function launch(){
 const c=stored||saveCycle()
 begin([...plan,{id:c.id,week:cycle.index+1,...(applied?{feedbackStamp:report.stamp,videoId:source}:{})}])
 }
 const select=(label,v,set,choices)=><label>{label}<select style={{display:'block',width:'100%',padding:12,borderRadius:12,fontSize:16,marginTop:5,background:'white',color:'#193d33'}} value={v} onChange={e=>set(typeof v==='number'?Number(e.target.value):e.target.value)}>{choices.map(x=><option key={x} value={x}>{x}</option>)}</select></label>
 return <>
 <article style={{background:'#153e37',color:'white',borderRadius:20,padding:18,display:'grid',gap:10}}>
 <strong>{cycle.done?'Cycle terminé':'Semaine '+(cycle.index+1)+' / '+(stored?.weeks||weeks)+' · '+cycle.block}</strong>
 <progress style={{width:'100%',accentColor:'#e6bb67'}} value={cycle.done?1:(cycle.index+Math.min(1,cycle.days/2))/(stored?.weeks||weeks)} max="1"/>
 <span>{cycle.phase} · {cycle.days} jour(s) enregistré(s) cette semaine</span>
 <small>Deux jours de pratique validés permettent de progresser. Chaque quatrième semaine est allégée.</small>
 <div>{night.source}{night.minutes?' · '+Math.floor(night.minutes/60)+' h '+String(night.minutes%60).padStart(2,'0'):''}</div>
 <small>{night.floor===7?'Moins de 6 h · mobilité douce, 9 min maximum':night.floor===5?'Moins de 7 h · séance allégée, 15 min maximum':night.minutes?'Pas de réduction liée au sommeil.':'Charge calculée avec ta fatigue et tes douleurs.'}</small>
 </article>
 <details open={!stored||cycle.done}><summary>{stored?'Changer de cycle':'Choisir ton cycle'}</summary>
 {select('Durée en semaines',weeks,W,[4,8,12])}
 {stored?<button onClick={()=>{if(cycle.done||window.confirm('Repartir en semaine 1 ? Le journal reste intact.'))saveCycle()}}>Commencer un nouveau cycle</button>:<small>Le cycle commence au premier démarrage.</small>}</details>
 <small>{check?'Bilan du jour repris. Fatigue = 10 moins ton énergie.':'Sans bilan, ajuste les valeurs proposées avant de commencer.'} {active.length>0&&'Suivis ouverts : '+active.map(x=>x.location).join(', ')} Vérifie ton état actuel.</small>
 {select('Temps disponible en minutes',minutes,M,[7,9,10,12,15,20,25,30,35])}
 {!!personal.length&&<details><summary>Mes exercices filmés · {personal.length} vidéo(s)</summary>
 <button onClick={()=>prefer('')}>Sélection automatique</button>
 {personal.map(f=><div key={f.fileId}><strong>{f.titre}</strong>{Array.from(new Set(f.clips.map(c=>catalog[c.kind]?.[1]).filter(Boolean))).map(g=><button key={g} onClick={()=>{G(g);prefer(f.fileId);R(false)}}>{g}</button>)}</div>)}
 <small>Les vidéos compatibles remplacent un exercice du même objectif. Les corrections de kata restent prioritaires. Vidéos désactivées durant les séances allégées.</small></details>}
 <details open={!!source}><summary>Corriger un kata filmé</summary>
 <select aria-label="Vidéo de référence" style={{width:'100%',padding:12,fontSize:16}} value={source} onChange={e=>{const id=e.target.value;ctx.setData(old=>({...old,kataSource:id}));G('Mixte')}}>
 <option value="">Sans vidéo</option>{Array.from(choices,([id,label])=><option key={id} value={id}>{label}</option>)}</select>
 {source&&<button onClick={()=>V(source)}>Voir ou analyser la vidéo</button>}
 {preview&&<LocalVideo id={preview} title={choices.get(preview)} ctx={{...ctx,navigate:()=>{V('');G('Mixte')}}} onClose={()=>V('')}/>}
 {source&&<p>{!report?'Lance l’analyse pour obtenir des exercices ciblés.':!report.tips.length?'Aucun conseil actif.':used>=3?'Trois séances terminées. Filme une nouvelle répétition pour comparer.':applied?'Correction intégrée · séance '+(used+1)+' / 3':'Corrections en attente. Choisis Mixte ou Renforcement lorsque ta forme le permet.'}</p>}
 {applied&&rotated.filter(t=>plan[4].some(x=>x[0]===drills[t.key]?.[0])).map(t=><p key={t.key}>{t.t.toFixed(1)} s · {t.cue} <b>{drills[t.key][0]}</b></p>)}
 <button onClick={()=>ctx.navigate('studio')}>Vidéos → Albums Photos</button></details>
 {select('Priorité',goal,g=>{G(g);prefer('');R(false)},['Mixte','Renforcement',...Object.keys(focus),'Étirements','Hanches et adducteurs','Souplesse des coups de pied'])}
 {[[fatigue,F,'Fatigue'],[pain,D,'Douleur']].map(([v,set,label])=><label key={label}>{label} · {v}/10<input style={{display:'block',width:'100%',height:32,accentColor:'#155746'}} type="range" min="0" max="10" value={v} onChange={e=>set(Number(e.target.value))}/></label>)}
 {select('Zone à ménager',zone,Z,['Aucune','Bas du corps','Haut du corps','Autre ou plusieurs zones'])}
 <label><input type="checkbox" checked={stop} onChange={e=>X(e.target.checked)}/> Douleur vive, nouvelle, qui augmente ou gêne mes mouvements</label>
 {limited&&Object.hasOwn(focus,goal)&&<small>Puissance et sauts suspendus. La séance adaptée à ton état reste prioritaire.</small>}
 {jumps&&!stop&&<label><input type="checkbox" checked={ready} onChange={e=>R(e.target.checked)}/> Je peux amortir une réception sans douleur, je suis échauffé et le sol est dégagé.</label>}
 {jumps&&!ready&&!stop?<small>Valide ces conditions ou choisis une séance sans saut.</small>:!plan?<article role="status">{!stop&&pain>0&&pain<4&&zone==='Aucune'&&fatigue<9?'Précise la zone douloureuse avant de poursuivre.':'Repos conseillé. Aucune séance proposée. En cas de douleur importante, inhabituelle ou persistante, demande un avis médical.'}</article>:<>
 <strong>{plan[1]} · {clock(lengthOf(plan))} · {plan[5]}</strong>
 <small>{plan[4].filter(x=>x[0]==='Échauffement').length} min d’échauffement incluses. {effort>=7?'Récupération, étirements doux uniquement.':plan[5]==='Allégé'?'Efforts courts et pauses longues.':''} {zone==='Bas du corps'?'Travail assis sans appuis actifs.':zone==='Haut du corps'?'Jambes uniquement.':''} Arrête dès qu’un mouvement fait mal.</small>
 {Object.hasOwn(focus,goal)&&!limited&&<small>Blocs ciblés · 15 s maximum puis 45 s de repos. Respecte le nombre de répétitions indiqué. {jumps&&minutes<9?'Format court · réception sans saut uniquement.':''}</small>}
 {plan[4].some(x=>x[3].startsWith('Renforcement'))&&<small>Par minute · {plan[5]==='Allégé'?20:cycle.work} s de travail, {plan[5]==='Allégé'?40:60-cycle.work} s de repos.</small>}
 {plan[3].filter(x=>x[4]).map((x,i)=><details key={i}><summary>▶ {x[0]} · {x[4].title}</summary><Demo clip={x[4]}/></details>)}
 {preferred&&!plan[3].some(x=>x[4])&&<small>Vidéo non intégrée à ce format. Vérifie la récupération, les corrections prioritaires et le temps disponible.</small>}
 <details><summary>Voir les exercices</summary>{plan[3].map(([a,b],i)=><p key={i}><b>{a}</b> — {b}</p>)}</details>
 <button className="run" disabled={cycle.done} onClick={launch}>{cycle.done?'Choisis un nouveau cycle':'Démarrer · '+clock(lengthOf(plan))}</button>
 </>}
 <small>Ces ajustements valent pour cette séance. Les circuits libres ci-dessous ne sont pas adaptés à ton bilan.</small>
 </>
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
 <h2>{p?p[1]:'Ma séance du jour'}</h2>
 {!p?<><Daily ctx={ctx} begin={plan=>{const n=Date.now();P(plan);N(n);S(n);window.scrollTo(0,0)}}/><h3>Circuits libres</h3>{programs.map(plan=><button key={plan[1]} onClick={()=>P(plan)}><small>{plan[0]} · {clock(lengthOf(plan))} min · {plan[2]} tours</small><strong>{plan[1]}</strong></button>)}</>:<>
 {current?<><small>{p[4]?current[3]:'Tour '+current[3]+' / '+p[2]} · {clock(total-t)} restantes</small>
 <progress style={{width:'100%'}} max={total} value={t}/>
 <h3 aria-live="polite">{current[0]}</h3><strong style={{fontSize:48}}>{clock(current[2]-left)}</strong>
 {current[4]?<Demo clip={current[4]} run={start!==null}/>:<PoseCard name={current[0]} hint={current[1]}/>}<p>{current[1]}</p>
 <button className="run" onClick={()=>{const n=Date.now();if(start===null){N(n);S(n)}else{E(elapsed+n-start);S(null)}}}>{start!==null?'Pause':elapsed?'Reprendre':'Démarrer'}</button>
 <small>Garde cette page ouverte. {!p[4]&&'Échauffe-toi 5 à 10 min avant de commencer.'} Arrête si tu ressens une douleur.</small>
 <details open={start===null}><summary>Déroulé du circuit</summary>{p[3].map(([a,b])=><p key={a+b}><b>{a}</b> — {b}</p>)}</details></>:<>
 <h3>Séance terminée · {clock(total)}</h3>
 <button className="run" onClick={()=>{ctx.edit('session',{...(p[6]?{cycleId:p[6].id,cycleWeek:p[6].week,...(p[6].feedbackStamp?{feedbackStamp:p[6].feedbackStamp,videoId:p[6].videoId}:{})}:{}),title:p[1],category:p[0],duration:String(Math.round(total/60)),notes:(p[4]?'Séance du jour · '+p[5]+' · ':p[2]+' tours · ')+p[3].map(x=>x[0]).join(', ')});reset()}}>Ajouter au journal</button></>}
 <button onClick={()=>{if(!t||!current||window.confirm('Quitter cette séance en cours ?'))reset()}}>Retour aux programmes</button>
 </>}
 </section>
}