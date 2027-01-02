export const drills={
 torso:['Pas de kata · axe du buste','Avance en position courte devant un miroir. Arrête-toi deux secondes, côtes au-dessus du bassin, sans cambrer. Reprends à demi-vitesse.'],
 hips:['Position de cavalier · hauteur','Choisis une hauteur confortable. Fais deux pas latéraux lents en gardant ta ceinture au même niveau. Marque chaque arrêt deux secondes.'],
 shoulders:['Poings alternés · épaules','Face au miroir, exécute un tsuki lent et un hikite. Relâche les épaules avant chaque frappe et vérifie leur hauteur à la fin.']
}
export function review(frames){
 const best={}
 for(let i=2;i<frames.length;i++){
 const group=frames.slice(i-2,i+1),x=group[1]
 if(group[2].t-group[0].t>1.25)continue
 const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])
 const scale=f=>dist(f.p[11],f.p[23])/2+dist(f.p[12],f.p[24])/2
 const h=scale(x)
 if(group.some(f=>scale(f)<.13*f.h||Math.abs(scale(f)-h)>.12*h||[27,28].some(j=>dist(f.p[j],x.p[j])>.075*h)||Math.abs(f.p[27][1]-f.p[28][1])>.24*h))continue
 const front=group.every(f=>Math.abs(f.p[11][0]-f.p[12][0])>.54*h)
 const record=(key,value,limit,metric,cue)=>{
 if(value>=limit&&(!best[key]||best[key].value<value))best[key]={key,value,t:x.t,metric,cue}
 }
 const lean=Math.min(...group.map(f=>f.lean))
 record('torso',lean,14,'Buste incliné d’au moins '+lean+'° sur trois images','Si la position demande un buste droit, ralentis l’entrée et aligne les épaules au-dessus du bassin.')
 if(front){
 const tilt=Math.round(Math.min(...group.map(f=>Math.atan2(Math.abs(f.p[11][1]-f.p[12][1]),Math.abs(f.p[11][0]-f.p[12][0]))*180/Math.PI)))
 record('shoulders',tilt,10,'Ligne des épaules inclinée d’au moins '+tilt+'°','Si tes épaules doivent rester de niveau, relâche celle qui monte et refais le hikite sans la hausser.')
 const heights=group.map(f=>(f.p[23][1]+f.p[24][1])/2)
 const drift=Math.round(100*(Math.max(...heights)-Math.min(...heights))/h)
 record('hips',drift,11,'Variation verticale du bassin de '+drift+' % de la longueur du buste','Si la hauteur doit être constante, stabilise tes genoux et maintiens la ceinture au même niveau pendant la transition.')
 }
 }
 return Object.values(best).sort((a,b)=>a.t-b.t)
}
export const focus={
 'Puissance du haut du corps':[
 ['Pompes au mur · poussée','Sur un mur solide, descends lentement, repousse rapidement sans décoller les mains. Trois répétitions puis repos.'],
 ['Poings alternés · accélération','Trois tsukis vifs de chaque côté avec retour en garde. Garde les coudes souples puis récupère.']],
 'Puissance du bas du corps':[
 ['Squat · montée rapide','Fléchis légèrement, remonte avec intention de vitesse, pieds au sol. Trois répétitions propres puis récupère.'],
 ['Pas de kata · impulsion','Pousse le sol avec le pied arrière, avance sur une petite distance et fige la position. Deux départs de chaque côté.']],
 'Pliométrie':[
 ['Squat · réception sans saut','Monte sur les pointes puis redescends en quart de squat, genoux dans l’axe des pieds. Tiens deux secondes. Trois fois.'],
 ['Squat · petit saut vertical','Seulement si les réceptions sont stables et indolores. Sur sol dégagé, trois petits sauts séparés, réception souple sur deux pieds. Stabilise deux secondes, puis repose-toi.']]}
