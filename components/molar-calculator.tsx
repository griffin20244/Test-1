"use client";

import { useMemo, useState } from "react";
import { Calculator, RotateCcw, Sparkles } from "lucide-react";

const atomicMass: Record<string, number> = {
  H:1.008, He:4.0026, Li:6.94, Be:9.0122, B:10.81, C:12.011,
  N:14.007, O:15.999, F:18.998, Ne:20.18, Na:22.9898, Mg:24.305,
  Al:26.9815, Si:28.085, P:30.9738, S:32.06, Cl:35.45, Ar:39.948,
  K:39.0983, Ca:40.078, Fe:55.845, Cu:63.546, Zn:65.38, Br:79.904,
  Ag:107.8682, I:126.9045, Ba:137.327, Pb:207.2
};

function calculateFormula(formula:string){
  const source=formula.replace(/\s+/g,"");
  if(!source)throw new Error("فرمول شیمیایی را وارد کن.");
  let index=0;
  function number(){
    const start=index;
    while(index<source.length&&/[0-9]/.test(source[index]))index++;
    return start===index?1:Number(source.slice(start,index));
  }
  function group(nested=false):Record<string,number>{
    const counts:Record<string,number>={};
    while(index<source.length&&source[index]!==")"){
      if(source[index]==="("){
        index++;
        const nestedCounts=group(true);
        if(source[index]!==")")throw new Error("پرانتز فرمول بسته نشده است.");
        index++;
        const multiplier=number();
        for(const [element,count] of Object.entries(nestedCounts))counts[element]=(counts[element]||0)+count*multiplier;
        continue;
      }
      if(!/[A-Z]/.test(source[index]))throw new Error("فرمول را با نماد درست عنصرها بنویس؛ مثل H2O یا Ca(OH)2.");
      const first=source[index++];
      const second=source[index]&&/[a-z]/.test(source[index])?source[index++]:"";
      const symbol=first+second;
      if(!(symbol in atomicMass))throw new Error("جرم اتمی عنصر "+symbol+" در فهرست این ابزار موجود نیست.");
      const multiplier=number();
      counts[symbol]=(counts[symbol]||0)+multiplier;
    }
    if(!nested&&source[index]===")")throw new Error("پرانتز اضافه در فرمول وجود دارد.");
    return counts;
  }
  const counts=group(false);
  if(index!==source.length)throw new Error("فرمول واردشده کامل یا معتبر نیست.");
  const parts=Object.entries(counts).map(([symbol,count])=>({symbol,count,mass:atomicMass[symbol],subtotal:atomicMass[symbol]*count}));
  return {parts,total:parts.reduce((sum,part)=>sum+part.subtotal,0)};
}

export default function MolarCalculator(){
  const [formula,setFormula]=useState("H2SO4");
  const [submitted,setSubmitted]=useState("H2SO4");
  const parsed=useMemo(()=>{
    try{return {data:calculateFormula(submitted),error:""};}
    catch(error){return {data:null,error:error instanceof Error?error.message:"فرمول قابل محاسبه نیست."};}
  },[submitted]);
  function submit(e:React.FormEvent<HTMLFormElement>){e.preventDefault();setSubmitted(formula);}
  return <div className="glass" style={{borderRadius:20,padding:22}}>
    <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:15}}>
      <div className="iconbox" style={{margin:0}}><Calculator size={20}/></div>
      <div><b style={{fontSize:14}}>محاسبه‌گر جرم مولی</b><div style={{color:"var(--muted)",fontSize:10}}>فرمول را وارد کن؛ نتیجه و سهم هر عنصر را ببین.</div></div>
    </div>
    <form onSubmit={submit} style={{display:"flex",gap:9,flexWrap:"wrap"}}>
      <input value={formula} onChange={e=>setFormula(e.target.value)} aria-label="فرمول شیمیایی" placeholder="مثلاً Ca(OH)2" style={{flex:"1 1 190px",minWidth:0,background:"#080f1b",border:"1px solid var(--line)",borderRadius:11,padding:"13px 15px",color:"#eff8ff",fontSize:16,fontWeight:700,letterSpacing:1,outline:"none"}}/>
      <button className="btn btn-primary" type="submit">محاسبه <Sparkles size={15}/></button>
      <button className="btn btn-outline" type="button" onClick={()=>{setFormula("H2O");setSubmitted("H2O");}}><RotateCcw size={15}/></button>
    </form>
    {parsed.error?<p className="error-text">{parsed.error}</p>:parsed.data&&<div style={{marginTop:19}}>
      <div style={{display:"flex",alignItems:"end",justifyContent:"space-between",gap:14,flexWrap:"wrap",paddingBottom:15,borderBottom:"1px solid var(--line)"}}>
        <div><div style={{color:"var(--muted)",fontSize:10}}>جرم مولی محاسبه‌شده</div><div style={{fontSize:34,fontWeight:900,color:"var(--mint)",letterSpacing:-1}}>{parsed.data.total.toFixed(3)} <small style={{fontSize:12,color:"#b6c8d5"}}>g/mol</small></div></div>
        <span className="tag">{submitted.replace(/[0-9]/g,"")}</span>
      </div>
      <div style={{display:"grid",gap:9,marginTop:15}}>
        {parsed.data.parts.map(part=><div key={part.symbol} style={{display:"grid",gridTemplateColumns:"42px 1fr auto",alignItems:"center",gap:10,fontSize:11}}>
          <b style={{fontSize:16,color:"var(--cyan)"}}>{part.symbol}</b>
          <div style={{height:7,background:"rgba(255,255,255,.07)",borderRadius:99,overflow:"hidden"}}><div style={{height:"100%",width:Math.max(3,part.subtotal/parsed.data!.total*100)+"%",background:"linear-gradient(90deg,var(--mint),var(--cyan))",borderRadius:99}}/></div>
          <span style={{color:"#c8d8e6",direction:"ltr"}}>{part.count} × {part.mass} = <b>{part.subtotal.toFixed(3)}</b></span>
        </div>)}
      </div>
    </div>}
    <div style={{fontSize:9,color:"var(--muted)",marginTop:17,lineHeight:2}}>پشتیبانی از نماد عنصرها، عدد زیروند و پرانتزهای ساده و تو در تو؛ شامل فهرست عنصرهای پرکاربرد. این ابزار آموزشی است و جایگزین داده‌های مرجع آزمایشگاهی نیست.</div>
  </div>;
}
