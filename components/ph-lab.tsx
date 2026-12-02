"use client";

import { useMemo, useState } from "react";
import { Beaker, Droplets, RotateCcw } from "lucide-react";

const samples=[
  {name:"آب‌لیمو",pH:2.2},
  {name:"سرکه",pH:2.9},
  {name:"قهوه",pH:5},
  {name:"آب خالص",pH:7},
  {name:"جوش‌شیرین در آب",pH:8.3},
  {name:"محلول صابون",pH:10}
];

export default function PhLab(){
  const [pH,setPh]=useState(3.2);
  const state=useMemo(()=>{
    const hydrogen=Math.pow(10,-pH);
    const hydroxide=Math.pow(10,pH-14);
    return {
      hydrogen:hydrogen.toExponential(2),
      hydroxide:hydroxide.toExponential(2),
      label:pH<7?"اسیدی":pH>7?"بازی":"خنثی",
      description:pH<7?"غلظت یون هیدروژن از یون هیدروکسید بیشتر است.":pH>7?"غلظت یون هیدروکسید از یون هیدروژن بیشتر است.":"در دمای ۲۵ درجه، غلظت یون‌های هیدروژن و هیدروکسید برابر است.",
      color:pH<7?"#ff9b80":pH>7?"#7ebdff":"#75edbd"
    };
  },[pH]);
  return <div className="glass" style={{borderRadius:20,padding:22}}>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:15}}>
      <div className="iconbox" style={{margin:0}}><Beaker size={20}/></div>
      <div><b style={{fontSize:14}}>آزمایشگاه مجازی pH</b><div style={{color:"var(--muted)",fontSize:10}}>مقیاس اسیدی و بازی را با یک اسلایدر بررسی کن.</div></div>
    </div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:16,flexWrap:"wrap"}}>
      <div><div style={{color:"var(--muted)",fontSize:10}}>مقدار انتخاب‌شده</div><div style={{fontSize:43,fontWeight:900,lineHeight:1.3,color:state.color}}>{pH.toFixed(1)}</div><span className="tag">{state.label}</span></div>
      <div style={{textAlign:"left",fontSize:10,color:"var(--muted)",lineHeight:2}}><div>دمای مرجع: ۲۵°C</div><div>بازه مدل: ۰ تا ۱۴</div></div>
    </div>
    <div style={{marginTop:20}}>
      <input aria-label="مقدار pH" type="range" min="0" max="14" step="0.1" value={pH} onChange={e=>setPh(Number(e.target.value))} style={{width:"100%",accentColor:state.color,cursor:"pointer",direction:"ltr"}}/>
      <div style={{display:"flex",justifyContent:"space-between",color:"var(--muted)",fontSize:9,marginTop:4}}><span>۰ · اسیدی‌تر</span><span>۷ · خنثی</span><span>۱۴ · بازی‌تر</span></div>
      <div style={{height:9,borderRadius:99,marginTop:12,background:"linear-gradient(90deg,#f36e61 0%,#ffb56f 25%,#e6df87 50%,#8cdbb0 72%,#60a8ed 100%)",position:"relative"}}><span style={{position:"absolute",right:(1-pH/14)*100+"%",top:"50%",width:16,height:16,borderRadius:"50%",background:"#fff",border:"3px solid #0b1521",boxShadow:"0 0 0 2px "+state.color,transform:"translate(50%,-50%)"}}/></div>
    </div>
    <div style={{display:"flex",gap:7,flexWrap:"wrap",marginTop:18}}>
      {samples.map(sample=><button type="button" className="btn btn-outline" style={{fontSize:10,padding:"8px 11px"}} key={sample.name} onClick={()=>setPh(sample.pH)}>{sample.name} · {sample.pH}</button>)}
      <button type="button" className="btn btn-quiet" style={{fontSize:10,padding:"8px 10px"}} onClick={()=>setPh(7)}><RotateCcw size={14}/> بازنشانی</button>
    </div>
    <div className="element-specs" style={{marginTop:18}}>
      <div className="spec"><small><Droplets size={12} style={{verticalAlign:"middle"}}/> غلظت تقریبی H⁺</small><b style={{direction:"ltr",textAlign:"right"}}>{state.hydrogen} mol/L</b></div>
      <div className="spec"><small><Droplets size={12} style={{verticalAlign:"middle"}}/> غلظت تقریبی OH⁻</small><b style={{direction:"ltr",textAlign:"right"}}>{state.hydroxide} mol/L</b></div>
    </div>
    <p style={{fontSize:10,color:"var(--muted)",lineHeight:2,margin:"14px 0 0"}}>{state.description} رابطه آموزشی در دمای ۲۵ درجه: pH = −log₁₀[H⁺] و pH + pOH = ۱۴. مقادیر نمونه تقریبی‌اند و به غلظت و شرایط واقعی بستگی دارند.</p>
  </div>;
}
