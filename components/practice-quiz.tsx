"use client";

import { useState } from "react";
import { CheckCircle2, Circle, RotateCcw, Send, Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Question = {
  id: string;
  topic: string;
  grade: string;
  question_text: string;
  options: string[];
  explanation?: string;
};

type GradeResult = {
  correct: number;
  total: number;
  details: { id: string; correctIndex: number; isCorrect: boolean; explanation: string }[];
};

export default function PracticeQuiz({questions}:{questions:Question[]}){
  const [answers,setAnswers]=useState<Record<string,number>>({});
  const [result,setResult]=useState<GradeResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const visible=questions.slice(0,20);
  async function submit(){
    setError("");
    if(!visible.length||Object.keys(answers).length===0){setError("ابتدا دست‌کم به یک سؤال پاسخ بده.");return;}
    setBusy(true);
    try{
      const {data:{session}}=await getSupabase().auth.getSession();
      if(!session)throw new Error("نشست کاربری منقضی شده است؛ دوباره وارد شو.");
      const response=await fetch("/api/quizzes/grade",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},body:JSON.stringify({answers})});
      const json=await response.json();
      if(!response.ok)throw new Error(json.error||"بررسی آزمون ناموفق بود.");
      setResult(json as GradeResult);
    }catch(e){setError(e instanceof Error?e.message:"خطای نامشخص.");}
    finally{setBusy(false);}
  }
  function reset(){setAnswers({});setResult(null);setError("");}
  const detailById=new Map((result?.details||[]).map(d=>[d.id,d]));
  if(!visible.length)return <div className="empty">بانک سؤال فعلاً خالی است؛ معلم می‌تواند از بخش مدیریت، سؤال‌های تازه اضافه کند.</div>;
  return <div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:15,flexWrap:"wrap"}}>
      <div style={{fontSize:11,color:"var(--muted)"}}>تمرین تعاملی · {visible.length.toLocaleString("fa-IR")} سؤال منتخب</div>
      {result&&<div className="tag">نتیجه: {result.correct.toLocaleString("fa-IR")} از {result.total.toLocaleString("fa-IR")}</div>}
    </div>
    <div className="data-list">{visible.map((q,i)=>{
      const detail=detailById.get(q.id);
      return <article key={q.id} className="glass" style={{padding:16,borderRadius:13}}>
        <div style={{display:"flex",justifyContent:"space-between",gap:12,marginBottom:10}}>
          <b style={{fontSize:12,lineHeight:2}}>{(i+1).toLocaleString("fa-IR")}. {q.question_text}</b>
          <span className="tag" style={{height:"fit-content",flexShrink:0}}>{q.topic}</span>
        </div>
        <div style={{display:"grid",gap:7}}>
          {(q.options||[]).map((option,index)=>{
            const chosen=answers[q.id]===index;
            const correct=detail?.correctIndex===index;
            return <button key={index} type="button" disabled={Boolean(result)} onClick={()=>setAnswers(prev=>({...prev,[q.id]:index}))}
              style={{display:"flex",alignItems:"center",gap:9,textAlign:"right",padding:"10px 12px",borderRadius:10,border:"1px solid "+(detail?(correct?"rgba(99,245,194,.6)":chosen&&!detail.isCorrect?"rgba(255,135,135,.5)":"var(--line)"):chosen?"rgba(99,245,194,.55)":"var(--line)"),background:detail&&correct?"rgba(99,245,194,.1)":chosen?"rgba(99,245,194,.08)":"rgba(255,255,255,.025)",color:"#dce8f3",cursor:result?"default":"pointer",fontSize:11}}>
              {detail?(correct?<CheckCircle2 size={15} color="var(--mint)"/>:<Circle size={15} color="var(--muted)"/>):<Circle size={15} color={chosen?"var(--mint)":"var(--muted)"}/>}
              <span>{option}</span>
            </button>;
          })}
        </div>
        {detail&&<div style={{fontSize:11,color:detail.isCorrect?"var(--mint)":"#ffb4a9",marginTop:11,lineHeight:1.9}}>{detail.isCorrect?"آفرین؛ پاسخ درست است.":"پاسخ درست را بررسی کن."} {detail.explanation}</div>}
      </article>;
    })}</div>
    {error&&<p className="error-text">{error}</p>}
    <div style={{display:"flex",gap:9,marginTop:16,flexWrap:"wrap"}}>
      {!result?<button className="btn btn-primary" onClick={submit} disabled={busy}>{busy?"در حال تصحیح…":"ثبت پاسخ‌ها و مشاهده نتیجه"} <Send size={15}/></button>:<button className="btn btn-outline" onClick={reset}>آزمون دوباره <RotateCcw size={15}/></button>}
      {result&&<span className="success-text" style={{display:"inline-flex",alignItems:"center",gap:6}}><Sparkles size={15}/> درصد پاسخ صحیح: {Math.round(result.correct/Math.max(result.total,1)*100).toLocaleString("fa-IR")}٪</span>}
    </div>
  </div>;
}
