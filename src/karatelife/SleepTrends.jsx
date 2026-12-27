import React, { useMemo, useState } from "react";
import { Activity, BarChart3, Clock3, Moon, Timer, Zap } from "lucide-react";
import { isoDate, parseLocal } from "./core.js";

const METRICS = {
  score: { label: "Score sommeil", unit: "/ 100", max: 100, icon: Moon, value: p => p.sleepScore },
  sleep: { label: "Sommeil réel", unit: "h", max: 24, icon: Clock3, value: p => p.sleepMinutes == null || p.sleepMinutes === "" ? null : Number(p.sleepMinutes)/60 },
  energy: { label: "Énergie", unit: "/ 10", max: 10, icon: Zap, value: p => p.energy },
  training: { label: "Entraînement prévu", unit: "min", max: null, icon: Activity, value: p => Array.isArray(p.blocks) && p.blocks.length ? p.blocks.reduce((n,b)=>n+(Number(b.duration)||0),0) : null }
};
const RANGES = [["7", "7 jours"], ["30", "30 jours"], ["90", "3 mois"], ["365", "1 an"], ["all", "Tout"]];
function addDays(date, n) {
  const d=parseLocal(date); d.setDate(d.getDate()+n); return isoDate(d);
}
function numberOrNull(value) {
  if(value == null || value === "") return null;
  const n=Number(value); return Number.isFinite(n) && n>=0 ? n : null;
}
function bucketKey(date, group) {
  const d=parseLocal(date);
  if(group==="month") return date.slice(0,7)+"-01";
  if(group==="week") return addDays(date,-((d.getDay()+6)%7));
  return date;
}
function label(date, options={day:"numeric",month:"short"}) {
  return parseLocal(date)?.toLocaleDateString("fr-CA",options) || date;
}
function format(n) { return n == null ? "—" : n.toLocaleString("fr-CA",{maximumFractionDigits:1}); }
function duration(n) {
  if(n == null || n === "") return "—";
  const m=Number(n); return Math.floor(m/60)+" h "+String(m%60).padStart(2,"0");
}
export default function SleepTrends({ plans }) {
  const [range,setRange]=useState("30");
  const [metric,setMetric]=useState("score");
  const today=isoDate();
  const entries=useMemo(()=>Object.entries(plans||{}).filter(([date,p])=>/^\d{4}-\d{2}-\d{2}$/.test(date)&&date<=today&&p&&typeof p==="object")
    .sort(([a],[b])=>b.localeCompare(a)),[plans,today]);
  const start=range==="all" ? (entries[entries.length-1]?.[0] || today) : addDays(today,1-Number(range));
  const filtered=entries.filter(([d])=>d>=start);
  const group=range==="365" || (range==="all" && start<addDays(today,-180)) ? "month" : range==="90" || range==="all" && start<addDays(today,-35) ? "week" : "day";
  const config=METRICS[metric];
  const chart=useMemo(()=>{
    const grouped=new Map();
    for(const [date,plan] of filtered) {
      const key=bucketKey(date,group);
      const n=numberOrNull(config.value(plan));
      if(n===null) continue;
      const row=grouped.get(key)||{sum:0,count:0};
      row.sum+=n;row.count++;grouped.set(key,row);
    }
    const rows=[];
    let cursor=bucketKey(start,group);
    const last=bucketKey(today,group);
    while(cursor<=last && rows.length<4000) {
      const row=grouped.get(cursor);
      rows.push({date:cursor,value:row?row.sum/row.count:null,count:row?.count||0});
      if(group==="month") {const d=parseLocal(cursor);d.setMonth(d.getMonth()+1);cursor=isoDate(d);}
      else cursor=addDays(cursor,group==="week"?7:1);
    }
    return rows;
  },[filtered,group,config,start,today]);
  const values=filtered.map(([,p])=>numberOrNull(config.value(p))).filter(n=>n!==null);
  const avg=values.length?values.reduce((a,b)=>a+b,0)/values.length:null;
  const ceiling=config.max || Math.max(10,...chart.map(x=>x.value||0));
  const width=600, height=150, step=width/Math.max(chart.length,1);
  const tickIndices=[...new Set(Array.from({length:Math.min(5,chart.length)},(_,i)=>Math.round(i*(chart.length-1)/Math.max(1,Math.min(5,chart.length)-1))))];
  return <section className="kl-trends">
    <div className="kl-trends-heading"><div><small>HISTORIQUE</small><h2>Tendances et sommeil</h2></div><BarChart3 size={24}/></div>
    <div className="kl-trends-ranges" aria-label="Période">{RANGES.map(([id,name])=><button key={id} type="button" aria-pressed={range===id} onClick={()=>setRange(id)}>{name}</button>)}</div>
    <div className="kl-trends-metrics" aria-label="Mesure">{Object.entries(METRICS).map(([id,m])=><button key={id} type="button" aria-pressed={metric===id} onClick={()=>setMetric(id)}><m.icon size={16}/>{m.label}</button>)}</div>
    <div className="kl-trends-chart">
      <div className="kl-trends-stat"><span>{config.label} · moyenne</span><strong>{format(avg)} {avg===null?"":config.unit}</strong><small>{values.length} journée(s) renseignée(s)</small></div>
      {values.length ? <>
        <div className="kl-trends-plot" role="img" aria-label={config.label+", moyenne "+format(avg)+" "+config.unit}>
          <svg viewBox={"0 0 "+width+" "+height} preserveAspectRatio="none" aria-hidden="true">
            {[0,.25,.5,.75,1].map(f=><line key={f} x1="0" x2={width} y1={height*(1-f)} y2={height*(1-f)} stroke="#d6d1c6" strokeWidth="1" vectorEffect="non-scaling-stroke"/>)}
            {chart.map((r,i)=>r.value===null?null:<rect key={r.date} x={i*step+step*.16} y={height*(1-r.value/ceiling)} width={step*.68} height={Math.max(1,height*r.value/ceiling)} rx={Math.min(3,step*.15)} fill="#ad8130"><title>{label(r.date)} · {format(r.value)} {config.unit}</title></rect>)}
          </svg>
        </div>
        <div className="kl-trends-ticks">{tickIndices.map(i=><span key={i}>{label(chart[i].date,group==="month"?{month:"short",year:"2-digit"}:undefined)}</span>)}</div>
        <p className="kl-trends-note">{group==="month"?"Moyennes mensuelles":group==="week"?"Moyennes hebdomadaires":"Valeurs quotidiennes"} · Les périodes sans mesure restent vides.</p>
      </> : <p className="kl-trends-empty">Aucune mesure pour cette période. Renseigne tes journées dans le planning.</p>}
    </div>
    <details className="kl-trends-history"><summary><Timer size={18}/> Historique détaillé · {filtered.length} jour(s)</summary>
      {filtered.length ? <div className="kl-trends-rows">{filtered.map(([date,p])=><div key={date} className="kl-trends-row">
        <strong>{label(date,{weekday:"short",day:"numeric",month:"short",year:"numeric"})}</strong>
        <span>Sommeil {duration(p.sleepMinutes)}</span><span>Score {p.sleepScore==null||p.sleepScore===""?"—":p.sleepScore+"/100"}</span>
        <span>Énergie {p.energy==null||p.energy===""?"—":p.energy+"/10"}</span>
      </div>)}</div> : <p className="kl-trends-note">Aucune journée enregistrée.</p>}
    </details>
  </section>;
}
