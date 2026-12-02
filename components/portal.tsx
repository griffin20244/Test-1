"use client";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Atom, BookMarked, BookOpen, CheckCircle2, CircleHelp, ClipboardList, CreditCard, FileQuestion, GraduationCap, Headphones, LayoutDashboard, Library, LogOut, Plus, Search, Settings, ShieldCheck, Sparkles, UploadCloud, UsersRound, Video } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

type Row = Record<string, any>;
type Tab = "overview" | "courses" | "questions" | "library" | "support" | "subscription" | "manage";

const nav = [
  {id:"overview",label:"نمای کلی",icon:LayoutDashboard},
  {id:"courses",label:"دوره‌های من",icon:BookOpen},
  {id:"questions",label:"بانک سؤال",icon:FileQuestion},
  {id:"library",label:"کتابخانه فایل",icon:Library},
  {id:"support",label:"پشتیبانی",icon:Headphones},
  {id:"subscription",label:"اشتراک و پرداخت",icon:CreditCard},
] as const;

export default function Portal(){
  const router=useRouter();
  const [user,setUser]=useState<Row|null>(null);
  const [profile,setProfile]=useState<Row|null>(null);
  const [tab,setTab]=useState<Tab>("overview");
  const [courses,setCourses]=useState<Row[]>([]);
  const [questions,setQuestions]=useState<Row[]>([]);
  const [tickets,setTickets]=useState<Row[]>([]);
  const [files,setFiles]=useState<Row[]>([]);
  const [subscription,setSubscription]=useState<Row|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [courseTitle,setCourseTitle]=useState("");
  const [courseDesc,setCourseDesc]=useState("");
  const [grade,setGrade]=useState("دهم");
  const [qTopic,setQTopic]=useState("ساختار اتم");
  const [qText,setQText]=useState("");
  const [qOptions,setQOptions]=useState("گزینه اول\nگزینه دوم\nگزینه سوم\nگزینه چهارم");
  const [qCorrect,setQCorrect]=useState("0");
  const [qExplanation,setQExplanation]=useState("");
  const [ticketSubject,setTicketSubject]=useState("");
  const [ticketMessage,setTicketMessage]=useState("");
  const [fileTitle,setFileTitle]=useState("");

  const isAdmin=profile?.role==="admin"||profile?.role==="teacher";
  const displayName=profile?.full_name||user?.user_metadata?.full_name||user?.email?.split("@")[0]||"دانش‌آموز";

  const loadData=useCallback(async(uid:string)=>{
    const sb=getSupabase();
    const [pr,co,qu,ti,fi,su]=await Promise.all([
      sb.from("profiles").select("*").eq("id",uid).maybeSingle(),
      sb.from("courses").select("*").order("created_at",{ascending:false}).limit(30),
      sb.from("questions").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("support_tickets").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("library_files").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("subscriptions").select("*").eq("user_id",uid).order("ends_at",{ascending:false}).limit(1).maybeSingle()
    ]);
    if(pr.data)setProfile(pr.data);
    setCourses(co.data||[]);setQuestions(qu.data||[]);setTickets(ti.data||[]);setFiles(fi.data||[]);setSubscription(su.data||null);
    if(pr.error||co.error||qu.error||ti.error||fi.error)setError("بعضی داده‌ها بارگذاری نشدند؛ تنظیمات RLS و فایل schema.sql را بررسی کن.");
  },[]);

  useEffect(()=>{
    if(!isSupabaseConfigured){setLoading(false);return;}
    const sb=getSupabase();
    sb.auth.getSession().then(({data})=>{
      if(!data.session){router.replace("/login");return;}
      setUser(data.session.user as unknown as Row);
      loadData(data.session.user.id).finally(()=>setLoading(false));
    }).catch(()=>setLoading(false));
    const {data:{subscription:authSub}}=sb.auth.onAuthStateChange((_event,session)=>{
      if(!session){router.replace("/login");return;}
      setUser(session.user as unknown as Row);
    });
    return ()=>authSub.unsubscribe();
  },[router,loadData]);

  async function refresh(){if(user?.id)await loadData(user.id);}
  async function createCourse(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");setMessage("");if(!isAdmin||!user)return;
    setBusy(true);
    const {error:err}=await getSupabase().from("courses").insert({title:courseTitle,description:courseDesc,grade,is_published:false,teacher_id:user.id});
    setBusy(false);if(err)setError(err.message);else{setMessage("دوره به پیش‌نویس‌ها اضافه شد.");setCourseTitle("");setCourseDesc("");await refresh();}
  }
  async function createQuestion(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");setMessage("");if(!isAdmin||!user)return;
    const options=qOptions.split("\n").map(x=>x.trim()).filter(Boolean);
    const correct=Number(qCorrect);
    if(options.length<2||correct<0||correct>=options.length){setError("حداقل دو گزینه وارد کن و پاسخ صحیح را درست انتخاب کن.");return;}
    setBusy(true);
    const {error:err}=await getSupabase().from("questions").insert({topic:qTopic,grade,difficulty:"medium",question_text:qText,options,correct_index:correct,explanation:qExplanation,created_by:user.id});
    setBusy(false);if(err)setError(err.message);else{setMessage("سؤال با موفقیت به بانک اضافه شد.");setQText("");setQExplanation("");await refresh();}
  }
  async function sendTicket(e:FormEvent<HTMLFormElement>){
    e.preventDefault();if(!user)return;setBusy(true);setError("");setMessage("");
    const {error:err}=await getSupabase().from("support_tickets").insert({user_id:user.id,subject:ticketSubject,message:ticketMessage,status:"open"});
    setBusy(false);if(err)setError(err.message);else{setMessage("درخواست پشتیبانی ثبت شد.");setTicketSubject("");setTicketMessage("");await refresh();}
  }
  async function uploadFile(e:ChangeEvent<HTMLInputElement>){
    const file=e.target.files?.[0];if(!file||!user||!isAdmin)return;
    setBusy(true);setError("");setMessage("");
    const safeName=file.name.replace(/[^\p{L}\p{N}._-]/gu,"-");
    const path=user.id+"/"+Date.now()+"-"+safeName;
    const sb=getSupabase();
    const {error:uploadError}=await sb.storage.from("course-assets").upload(path,file,{contentType:file.type,upsert:false});
    if(uploadError){setError(uploadError.message);setBusy(false);return;}
    const {error:dbError}=await sb.from("library_files").insert({owner_id:user.id,title:fileTitle||file.name,file_path:path,file_type:file.type,category:"resource"});
    setBusy(false);
    if(dbError)setError(dbError.message);else{setMessage("فایل در کتابخانه ثبت شد.");setFileTitle("");await refresh();}
    e.target.value="";
  }
  async function openFile(path:string){
    const {data,error:err}=await getSupabase().storage.from("course-assets").createSignedUrl(path,3600);
    if(err){setError(err.message);return;}if(data?.signedUrl)window.open(data.signedUrl,"_blank","noopener,noreferrer");
  }
  async function updateTicket(id:string,status:string){
    const {error:err}=await getSupabase().from("support_tickets").update({status}).eq("id",id);
    if(err)setError(err.message);else await refresh();
  }
  async function logout(){await getSupabase().auth.signOut();router.push("/");}

  if(!isSupabaseConfigured)return <main className="auth-shell"><section className="auth-card glass"><div className="brand"><span className="brand-mark"><Atom/></span> گریتون شیمی</div><h1>پنل هنوز به پایگاه داده متصل نیست</h1><p className="section-desc">برای ورود واقعی، متغیرهای Supabase را در <code>.env.local</code> قرار بده و اسکریپت <code>supabase/schema.sql</code> را اجرا کن.</p><Link className="btn btn-primary" href="/">بازگشت به سایت</Link></section></main>;
  if(loading)return <main className="auth-shell"><div className="eyebrow"><span className="pulse"/> در حال آماده‌سازی فضای یادگیری…</div></main>;
  return <main className="portal">
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><Atom size={22}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link>
      <div style={{margin:"26px 8px 10px",fontSize:9,color:"var(--muted)",letterSpacing:1}}>فضای کاربری</div>
      <div className="side-items">{nav.map(({id,label,icon:Icon})=><button key={id} onClick={()=>setTab(id)} className={"side-link "+(tab===id?"active":"")}><Icon size={17}/>{label}</button>)}
      {isAdmin&&<button onClick={()=>setTab("manage")} className={"side-link "+(tab==="manage"?"active":"")}><Settings size={17}/>مدیریت معلم</button>}</div>
      <div style={{position:"absolute",bottom:20,right:16,left:16}}><div className="glass" style={{padding:13,borderRadius:13,marginBottom:12}}><div style={{display:"flex",gap:9,alignItems:"center"}}><div className="brand-mark" style={{width:32,height:32,borderRadius:10}}><GraduationCap size={17}/></div><div style={{minWidth:0}}><b style={{fontSize:11,display:"block",overflow:"hidden",textOverflow:"ellipsis"}}>{displayName}</b><small style={{color:"var(--muted)",fontSize:9}}>{isAdmin?"مدیر / معلم":"دانش‌آموز"}</small></div></div></div><button className="side-link" onClick={logout}><LogOut size={16}/>خروج از حساب</button></div>
    </aside>
    <section className="portal-main">
      <header className="portal-header"><div><h1 className="portal-title">{tab==="overview"?"داشبورد یادگیری":nav.find(x=>x.id===tab)?.label||"مدیریت معلم"}</h1><div className="portal-sub">سلام {displayName}، امروز یک قدم به تسلط نزدیک‌تر شو.</div></div><div style={{display:"flex",gap:9,alignItems:"center"}}><span className="tag">{isAdmin?"پنل مدیریت":"حساب دانش‌آموز"}</span><button className="btn btn-outline" onClick={refresh}><Activity size={15}/> بروزرسانی</button></div></header>
      {message&&<div className="success-text">{message}</div>}{error&&<div className="error-text">{error}</div>}
      {tab==="overview"&&<><div className="portal-grid">
        <div className="stat-card"><small>دوره‌های در دسترس</small><b>{courses.length.toLocaleString("fa-IR")}</b><span className="tag">آموزش</span></div>
        <div className="stat-card"><small>سؤال‌های بانک</small><b>{questions.length.toLocaleString("fa-IR")}</b><span className="tag">تمرین</span></div>
        <div className="stat-card"><small>درخواست‌های پشتیبانی</small><b>{tickets.filter(t=>t.status!=="closed").length.toLocaleString("fa-IR")}</b><span className="tag">ارتباط</span></div>
        <div className="stat-card"><small>وضعیت اشتراک</small><b style={{fontSize:16}}>{subscription?.status==="active"?"فعال":"رایگان"}</b><span className="tag">عضویت</span></div>
      </div>
      <div className="portal-panel"><h3>شروع سریع</h3><div className="path-grid">
        <button className="path-card glass" onClick={()=>setTab("courses")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><BookOpen color="#63f5c2"/><h3>ادامه آموزش</h3><p>دوره‌ها و درس‌های منتشرشده را ببین.</p></button>
        <button className="path-card glass" onClick={()=>setTab("questions")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><FileQuestion color="#66d9ff"/><h3>تمرین شیمی</h3><p>سؤال‌های بانک را مرور و حل کن.</p></button>
        <button className="path-card glass" onClick={()=>setTab("support")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><Headphones color="#a99bff"/><h3>ارتباط با معلم</h3><p>برای پرسش یا مشکل تیکت ثبت کن.</p></button>
      </div></div>
      <div className="portal-panel"><h3>دوره‌های تازه</h3>{courses.length? <div className="data-list">{courses.slice(0,5).map(c=><div className="data-row" key={c.id}><span>{c.title}</span><span className="tag">{c.grade||"شیمی"}</span></div>)}</div>:<div className="empty">هنوز دوره‌ای منتشر نشده است.</div>}</div></>}
      {tab==="courses"&&<div className="portal-panel"><h3>دوره‌های آموزشی</h3>{courses.length?<div className="data-list">{courses.map(c=><div className="data-row" key={c.id}><div><b>{c.title}</b><div style={{color:"var(--muted)",marginTop:4}}>{c.description||"توضیحی ثبت نشده"} · {c.grade}</div></div><span className="tag">{c.is_published?"منتشرشده":"پیش‌نویس"}</span></div>)}</div>:<div className="empty">فعلاً دوره‌ای برای نمایش وجود ندارد.</div>}</div>}
      {tab==="questions"&&<div className="portal-panel"><h3>بانک سؤال شیمی</h3>{questions.length?<div className="data-list">{questions.map((q,i)=><details className="data-row" style={{display:"block"}} key={q.id}><summary style={{cursor:"pointer"}}><b>{(i+1).toLocaleString("fa-IR")}.</b> {q.question_text}<span className="tag" style={{float:"left"}}>{q.topic}</span></summary><div style={{padding:"12px 10px",color:"var(--muted)",lineHeight:2}}>{Array.isArray(q.options)&&q.options.map((o:string,j:number)=><div key={j}>{(j+1).toLocaleString("fa-IR")}. {o}</div>)}{q.explanation&&<p style={{color:"var(--mint)"}}>نکته: {q.explanation}</p>}</div></details>)}</div>:<div className="empty">هنوز سؤالی در بانک ثبت نشده است.</div>}</div>}
      {tab==="library"&&<div className="portal-panel"><h3>کتابخانه فایل‌ها</h3>{files.length?<div className="data-list">{files.map(f=><div className="data-row" key={f.id}><span>{f.title}</span><button className="btn btn-outline" onClick={()=>openFile(f.file_path)}>باز کردن فایل</button></div>)}</div>:<div className="empty">کتابخانه هنوز خالی است.</div>}</div>}
      {tab==="support"&&<><div className="portal-panel"><h3>ثبت درخواست جدید</h3><form onSubmit={sendTicket} className="portal-form"><div className="field"><label>موضوع</label><input required value={ticketSubject} onChange={e=>setTicketSubject(e.target.value)} placeholder="مثلاً اشکال در یک درس"/></div><div className="field wide"><label>شرح درخواست</label><textarea required rows={3} value={ticketMessage} onChange={e=>setTicketMessage(e.target.value)} placeholder="سؤالت را کامل توضیح بده…"/></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ثبت تیکت <Plus size={15}/></button></div></form></div><div className="portal-panel"><h3>پیگیری درخواست‌ها</h3>{tickets.filter(t=>isAdmin||t.user_id===user?.id).length?<div className="data-list">{tickets.filter(t=>isAdmin||t.user_id===user?.id).map(t=><div className="data-row" key={t.id}><div><b>{t.subject}</b><div style={{color:"var(--muted)",marginTop:4}}>{t.message}</div>{t.reply&&<div style={{color:"var(--mint)",marginTop:7}}>پاسخ معلم: {t.reply}</div>}</div><span className="tag">{t.status==="closed"?"بسته":t.status==="answered"?"پاسخ داده شد":"در انتظار"}</span></div>)}</div>:<div className="empty">درخواستی ثبت نکرده‌ای.</div>}</div></>}
      {tab==="subscription"&&<div className="portal-panel"><h3>اشتراک فعلی</h3>{subscription?<div className="data-row"><b>{subscription.plan_id==="quarterly"?"اشتراک طلایی":subscription.plan_id==="monthly"?"اشتراک نقره‌ای":"اشتراک رایگان"}</b><span className="tag">{subscription.status}</span><span>تا {subscription.ends_at?new Date(subscription.ends_at).toLocaleDateString("fa-IR"):"—"}</span></div>:<div className="empty">در حال حاضر اشتراک فعالی ثبت نشده است.</div>}<Link href="/#pricing" className="btn btn-primary" style={{marginTop:16}}>مشاهده پلن‌ها <CreditCard size={15}/></Link></div>}
      {tab==="manage"&&isAdmin&&<><div className="portal-panel"><h3><Plus size={17} style={{verticalAlign:"middle"}}/> ساخت دوره آموزشی</h3><form onSubmit={createCourse} className="portal-form"><div className="field"><label>عنوان دوره</label><input required value={courseTitle} onChange={e=>setCourseTitle(e.target.value)} placeholder="مثلاً شیمی دهم؛ فصل اول"/></div><div className="field"><label>پایه</label><select value={grade} onChange={e=>setGrade(e.target.value)}><option>دهم</option><option>یازدهم</option><option>دوازدهم</option><option>کنکور</option></select></div><div className="field wide"><label>توضیحات</label><textarea rows={2} value={courseDesc} onChange={e=>setCourseDesc(e.target.value)} placeholder="توضیح کوتاه درباره دوره…"/></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ایجاد دوره</button></div></form></div>
        <div className="portal-panel"><h3><FileQuestion size={17} style={{verticalAlign:"middle"}}/> افزودن سؤال به بانک</h3><form onSubmit={createQuestion} className="portal-form"><div className="field"><label>مبحث</label><input value={qTopic} onChange={e=>setQTopic(e.target.value)} required/></div><div className="field"><label>پایه</label><select value={grade} onChange={e=>setGrade(e.target.value)}><option>دهم</option><option>یازدهم</option><option>دوازدهم</option><option>کنکور</option></select></div><div className="field wide"><label>متن سؤال</label><textarea required rows={3} value={qText} onChange={e=>setQText(e.target.value)} placeholder="صورت سؤال را وارد کن…"/></div><div className="field"><label>گزینه‌ها (هر گزینه در یک خط)</label><textarea rows={5} value={qOptions} onChange={e=>setQOptions(e.target.value)}/></div><div><div className="field"><label>شماره گزینه صحیح (از صفر)</label><select value={qCorrect} onChange={e=>setQCorrect(e.target.value)}><option value="0">گزینه اول</option><option value="1">گزینه دوم</option><option value="2">گزینه سوم</option><option value="3">گزینه چهارم</option></select></div><div className="field"><label>توضیح پاسخ</label><textarea rows={2} value={qExplanation} onChange={e=>setQExplanation(e.target.value)}/></div></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ثبت سؤال</button></div></form></div>
        <div className="portal-panel"><h3><UploadCloud size={17} style={{verticalAlign:"middle"}}/> بارگذاری فایل و ویدئو</h3><p className="section-desc" style={{marginBottom:15}}>فایل‌ها در فضای ذخیره‌سازی خصوصی بارگذاری می‌شوند. دسترسی با لینک امضاشده و زمان‌دار انجام می‌شود.</p><div className="field"><label>عنوان فایل</label><input value={fileTitle} onChange={e=>setFileTitle(e.target.value)} placeholder="مثلاً جزوه فصل اول"/></div><label className="btn btn-outline" style={{cursor:"pointer"}}><UploadCloud size={16}/> انتخاب فایل (PDF / ویدئو / تصویر)<input type="file" hidden onChange={uploadFile}/></label></div>
        <div className="portal-panel"><h3><Headphones size={17} style={{verticalAlign:"middle"}}/> مدیریت تیکت‌ها</h3>{tickets.length?<div className="data-list">{tickets.map(t=><div className="data-row" key={t.id}><div><b>{t.subject}</b><div style={{color:"var(--muted)",marginTop:4}}>{t.message}</div></div><select aria-label="وضعیت تیکت" value={t.status} onChange={e=>updateTicket(t.id,e.target.value)} style={{background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:7,borderRadius:8}}><option value="open">در انتظار</option><option value="answered">پاسخ داده شد</option><option value="closed">بسته</option></select></div>)}</div>:<div className="empty">تیکتی ثبت نشده است.</div>}</div></>}
      {tab==="manage"&&!isAdmin&&<div className="portal-panel"><div className="empty">این بخش فقط برای حساب معلم یا مدیر فعال است.</div></div>}
      <footer style={{color:"var(--muted)",fontSize:10,padding:"18px 0"}}>گریتون شیمی · فضای اختصاصی یادگیری و مدیریت کلاس</footer>
    </section>
  </main>;
}
