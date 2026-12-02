"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CheckCircle2, Circle, Clock3, RotateCcw, Send, Sparkles } from "lucide-react";
import { getSupabase } from "@/lib/supabase";

type Question = {
  id: string;
  topic: string;
  grade: string;
  question_text: string;
  options: string[];
};

type GradeResult = {
  correct: number;
  total: number;
  details: { id: string; correctIndex: number; isCorrect: boolean; explanation: string }[];
};

const EXAM_SECONDS=25*60;

export default function PracticeQuiz({questions}:{questions:Question[]}){
  const [answers,setAnswers]=useState<Record<string,number>>({});
  const [result,setResult]=useState<GradeResult|null>(null);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [started,setStarted]=useState(false);
  const [secondsLeft,setSecondsLeft]=useState(EXAM_SECONDS);
  const [topicFilter,setTopicFilter]=useState("همه مباحث");
  const [gradeFilter,setGradeFilter]=useState("همه پایه‌ها");
  const autoSubmitted=useRef(false);

  const topics=useMemo(()=>["همه مباحث",...Array.from(new Set(questions.map(q=>q.topic).filter(Boolean)))],[questions]);
  const grades=useMemo(()=>["همه پایه‌ها",...Array.from(new Set(questions.map(q=>q.grade).filter(Boolean)))],[questions]);
  const visible=useMemo(()=>questions.filter(q=>(topicFilter==="همه مباحث"||q.topic===topicFilter)&&(gradeFilter==="همه پایه‌ها"||q.grade===gradeFilter)).slice(0,20),[questions,topicFilter,gradeFilter]);

  const submit=useCallback(async()=>{
    if(!visible.length||busy||result)return;
    autoSubmitted.current=true;
    setError("");
    setBusy(true);
    try{
      const {data:{session}}=await getSupabase().auth.getSession();
      if(!session)throw new Error("نشست کاربری منقضی شده است؛ دوباره وارد شو.");
      const response=await fetch("/api/quizzes/grade",{
        method:"POST",
        headers:{"Content-Type":"application/json","Authorization":"Bearer "+session.access_token},
        body:JSON.stringify({answers,questionIds:visible.map(q=>q.id),durationSeconds:EXAM_SECONDS-secondsLeft})
      });
      const json=await response.json();
      if(!response.ok)throw new Error(json.error||"بررسی آزمون ناموفق بود.");
      setResult(json as GradeResult);
    }catch(e){setError(e instanceof Error?e.message:"خطای نامشخص.");}
    finally{setBusy(false);}
  },[answers,visible,busy,result,secondsLeft]);

  useEffect(()=>{
    if(!started||result)return;
    const timerId=window.setInterval(()=>setSecondsLeft(current=>Math.max(0,current-1)),1000);
    return ()=>window.clearInterval(timerId);
  },[started,result]);

  useEffect(()=>{
    if(started&&secondsLeft===0&&!result&&!busy&&!autoSubmitted.current){
      autoSubmitted.current=true;
      void submit();
    }
  },[started,secondsLeft,result,busy,submit]);

  function start(){if(!visible.length)return;setError("");setStarted(true);setSecondsLeft(EXAM_SECONDS);autoSubmitted.current=false;}
  function reset(){setAnswers({});setResult(null);setBusy(false);setError("");setStarted(false);setSecondsLeft(EXAM_SECONDS);autoSubmitted.current=false;}

  const detailById=new Map((result?.details||[]).map(d=>[d.id,d]));
  const minutes=String(Math.floor(secondsLeft/60)).padStart(2,"0");
  const seconds=String(secondsLeft%60).padStart(2,"0");
  const average=result?Math.round(result.correct/Math.max(result.total,1)*100):0;

  if(!questions.length)return <div className="empty">بانک سؤال فعلاً خالی است؛ معلم می‌تواند از بخش مدیریت، سؤال‌های تازه اضافه کند.</div>;
  return <div>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",gap:12,marginBottom:15,flexWrap:"wrap"}}>
      <div style={{fontSize:11,color:"var(--muted)"}}>آزمون تعاملی · حداکثر ۲۰ سؤال · ۲۵ دقیقه</div>
      {started&&!result&&<div className="tag" style={{display:"inline-flex",alignItems:"center",gap:6,color:secondsLeft<60?"#ffab9c":"var(--mint)"}}><Clock3 size={14}/>{minutes}:{seconds} زمان باقی‌مانده</div>}
      {result&&<div className="tag">نتیجه: {result.correct.toLocaleString("fa-IR")} از {result.total.toLocaleString("fa-IR")}</div>}
    </div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:9,marginBottom:16}}>
      <select aria-label="فیلتر مبحث" value={topicFilter} disabled={started||Boolean(result)} onChange={e=>setTopicFilter(e.target.value)} style={{background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:10,borderRadius:9,fontSize:11}}>{topics.map(t=><option key={t} value={t}>{t}</option>)}</select>
      <select aria-label="فیلتر پایه" value={gradeFilter} disabled={started||Boolean(result)} onChange={e=>setGradeFilter(e.target.value)} style={{background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:10,borderRadius:9,fontSize:11}}>{grades.map(g=><option key={g} value={g}>{g}</option>)}</select>
    </div>
    {!started&&!result&&<div className="empty" style={{marginBottom:14}}>پس از انتخاب مبحث و پایه، آزمون را شروع کن. با شروع آزمون، زمان‌سنج ۲۵ دقیقه‌ای فعال می‌شود.</div>}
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
            return <button key={index} type="button" disabled={!started||Boolean(result)||busy} onClick={()=>setAnswers(prev=>({...prev,[q.id]:index}))}
              style={{display:"flex",alignItems:"center",gap:9,textAlign:"right",padding:"10px 12px",borderRadius:10,border:"1px solid "+(detail?(correct?"rgba(99,245,194,.6)":chosen&&!detail.isCorrect?"rgba(255,135,135,.5)":"var(--line)"):chosen?"rgba(99,245,194,.55)":"var(--line)"),background:detail&&correct?"rgba(99,245,194,.1)":chosen?"rgba(99,245,194,.08)":"rgba(255,255,255,.025)",color:"#dce8f3",cursor:!started||result?"default":"pointer",fontSize:11}}>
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
      {!started&&!result?<button className="btn btn-primary" onClick={start} disabled={!visible.length}>شروع آزمون <Clock3 size={15}/></button>:!result?<button className="btn btn-primary" onClick={submit} disabled={busy}>{busy?"در حال تصحیح…":secondsLeft===0?"ارسال پاسخ‌ها":"ثبت پاسخ‌ها و پایان آزمون"} <Send size={15}/></button>:<button className="btn btn-outline" onClick={reset}>آزمون دوباره <RotateCcw size={15}/></button>}
      {result&&<span className="success-text" style={{display:"inline-flex",alignItems:"center",gap:6}}><Sparkles size={15}/> درصد پاسخ صحیح: {average.toLocaleString("fa-IR")}٪</span>}
    </div>
  </div>;
}
