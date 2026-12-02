"use client";

import { useCallback, useEffect, useState, type FormEvent, type ChangeEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Activity, Atom, BookMarked, BookOpen, CheckCircle2, CircleHelp, ClipboardList, CreditCard, FileQuestion, GraduationCap, Headphones, LayoutDashboard, Library, LogOut, Plus, Search, Settings, ShieldCheck, Sparkles, UploadCloud, UsersRound, Video } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import PracticeQuiz from "@/components/practice-quiz";

type Row = Record<string, any>;
type QuestionRow = Row & { id: string; topic: string; grade: string; question_text: string; options: string[]; explanation?: string };
type Tab = "overview" | "courses" | "questions" | "library" | "support" | "subscription" | "manage" | "users";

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
  const [users,setUsers]=useState<Row[]>([]);
  const [lessons,setLessons]=useState<Row[]>([]);
  const [payments,setPayments]=useState<Row[]>([]);
  const [questions,setQuestions]=useState<QuestionRow[]>([]);
  const [quizAttempts,setQuizAttempts]=useState<Row[]>([]);
  const [tickets,setTickets]=useState<Row[]>([]);
  const [files,setFiles]=useState<Row[]>([]);
  const [subscription,setSubscription]=useState<Row|null>(null);
  const [loading,setLoading]=useState(true);
  const [busy,setBusy]=useState(false);
  const [message,setMessage]=useState("");
  const [error,setError]=useState("");
  const [courseTitle,setCourseTitle]=useState("");
  const [courseDesc,setCourseDesc]=useState("");
  const [coursePremium,setCoursePremium]=useState(true);
  const [lessonTitle,setLessonTitle]=useState("");
  const [lessonCourseId,setLessonCourseId]=useState("");
  const [grade,setGrade]=useState("دهم");
  const [qTopic,setQTopic]=useState("ساختار اتم");
  const [qText,setQText]=useState("");
  const [qOptions,setQOptions]=useState("گزینه اول\nگزینه دوم\nگزینه سوم\nگزینه چهارم");
  const [qCorrect,setQCorrect]=useState("0");
  const [qExplanation,setQExplanation]=useState("");
  const [ticketSubject,setTicketSubject]=useState("");
  const [ticketMessage,setTicketMessage]=useState("");
  const [fileTitle,setFileTitle]=useState("");
  const [filePremium,setFilePremium]=useState(true);
  const [replyDraft,setReplyDraft]=useState<Record<string,string>>({});

  const isAdmin=profile?.role==="admin"||profile?.role==="teacher";
  const displayName=profile?.full_name||user?.user_metadata?.full_name||user?.email?.split("@")[0]||"دانش‌آموز";

  const loadData=useCallback(async(uid:string)=>{
    const sb=getSupabase();
    const [pr,co,le,qu,ti,fi,su,pa,qa]=await Promise.all([
      sb.from("profiles").select("*").eq("id",uid).maybeSingle(),
      sb.from("courses").select("*").order("created_at",{ascending:false}).limit(30),
      sb.from("lessons").select("*").order("position",{ascending:true}).limit(100),
      sb.from("questions_public").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("support_tickets").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("library_files").select("*").order("created_at",{ascending:false}).limit(50),
      sb.from("subscriptions").select("*").eq("user_id",uid).order("ends_at",{ascending:false}).limit(1).maybeSingle(),
      sb.from("payments").select("*").order("created_at",{ascending:false}).limit(30),
      sb.from("quiz_attempts").select("*").eq("user_id",uid).order("created_at",{ascending:false}).limit(10)
    ]);
    if(pr.data)setProfile(pr.data);
    if(pr.data?.role==="admin"){
      const {data:allProfiles,error:profilesError}=await sb.from("profiles").select("id,full_name,role,created_at").order("created_at",{ascending:false}).limit(300);
      setUsers(allProfiles||[]);
      if(profilesError)setError("فهرست کاربران دریافت نشد؛ دسترسی مدیر را بررسی کن.");
    }else setUsers([]);
    setCourses(co.data||[]);setLessons(le.data||[]);setQuestions(qu.data||[]);setTickets(ti.data||[]);setFiles(fi.data||[]);setSubscription(su.data||null);setPayments(pa.data||[]);setQuizAttempts(qa.data||[]);
    if(pr.error||co.error||le.error||qu.error||ti.error||fi.error||pa.error||qa.error)setError("بعضی داده‌ها بارگذاری نشدند؛ تنظیمات RLS و فایل schema.sql را بررسی کن.");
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
    const {error:err}=await getSupabase().from("courses").insert({title:courseTitle,description:courseDesc,grade,is_published:false,is_premium:coursePremium,teacher_id:user.id});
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
    let dbError: {message:string}|null=null;
    const isLessonVideo=file.type.startsWith("video/")&&Boolean(lessonCourseId)&&Boolean(lessonTitle.trim());
    if(isLessonVideo){
      const result=await sb.from("lessons").insert({course_id:lessonCourseId,title:lessonTitle,description:"",video_path:path,position:lessons.filter(l=>l.course_id===lessonCourseId).length,is_published:false});
      dbError=result.error;
    }else{
      const result=await sb.from("library_files").insert({owner_id:user.id,title:fileTitle||file.name,file_path:path,file_type:file.type,category:"resource",is_premium:filePremium});
      dbError=result.error;
    }
    setBusy(false);
    if(dbError)setError(dbError.message);else{setMessage(isLessonVideo?"ویدئو به‌عنوان جلسه پیش‌نویس به دوره اضافه شد.":"فایل در کتابخانه ثبت شد.");setFileTitle("");setLessonTitle("");await refresh();}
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
  async function replyTicket(id:string){const reply=(replyDraft[id]||"").trim();if(!reply){setError("متن پاسخ را وارد کن.");return;}const {error:err}=await getSupabase().from("support_tickets").update({reply,status:"answered"}).eq("id",id);if(err)setError(err.message);else{setReplyDraft(prev=>({...prev,[id]:""}));setMessage("پاسخ برای دانش‌آموز ثبت شد.");await refresh();}}
  async function updateUserRole(id:string,role:"student"|"teacher"|"admin"){
    if(profile?.role!=="admin"||id===user?.id)return;
    setBusy(true);setError("");
    const {error:err}=await getSupabase().from("profiles").update({role}).eq("id",id);
    setBusy(false);if(err)setError(err.message);else{setMessage("نقش کاربر به‌روزرسانی شد.");await refresh();}
  }
  async function toggleCourse(course:Row){const {error:err}=await getSupabase().from("courses").update({is_published:!course.is_published}).eq("id",course.id);if(err)setError(err.message);else await refresh();}
  async function toggleLesson(lesson:Row){const {error:err}=await getSupabase().from("lessons").update({is_published:!lesson.is_published}).eq("id",lesson.id);if(err)setError(err.message);else await refresh();}
  async function logout(){await getSupabase().auth.signOut();router.push("/");}

  if(!isSupabaseConfigured)return <main className="auth-shell"><section className="auth-card glass"><div className="brand"><span className="brand-mark"><Atom/></span> گریتون شیمی</div><h1>پنل هنوز به پایگاه داده متصل نیست</h1><p className="section-desc">برای ورود واقعی، متغیرهای Supabase را در <code>.env.local</code> قرار بده و اسکریپت <code>supabase/schema.sql</code> را اجرا کن.</p><Link className="btn btn-primary" href="/">بازگشت به سایت</Link></section></main>;
  if(loading)return <main className="auth-shell"><div className="eyebrow"><span className="pulse"/> در حال آماده‌سازی فضای یادگیری…</div></main>;
  return <main className="portal">
    <aside className="sidebar">
      <Link href="/" className="brand"><span className="brand-mark"><Atom size={22}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link>
      <div style={{margin:"26px 8px 10px",fontSize:9,color:"var(--muted)",letterSpacing:1}}>فضای کاربری</div>
      <div className="side-items">{nav.map(({id,label,icon:Icon})=><button key={id} onClick={()=>setTab(id)} className={"side-link "+(tab===id?"active":"")}><Icon size={17}/>{label}</button>)}
      {isAdmin&&<button onClick={()=>setTab("manage")} className={"side-link "+(tab==="manage"?"active":"")}><Settings size={17}/>مدیریت معلم</button>}
      {profile?.role==="admin"&&<button onClick={()=>setTab("users")} className={"side-link "+(tab==="users"?"active":"")}><UsersRound size={17}/>مدیریت کاربران</button>}</div>
      <div style={{position:"absolute",bottom:20,right:16,left:16}}><div className="glass" style={{padding:13,borderRadius:13,marginBottom:12}}><div style={{display:"flex",gap:9,alignItems:"center"}}><div className="brand-mark" style={{width:32,height:32,borderRadius:10}}><GraduationCap size={17}/></div><div style={{minWidth:0}}><b style={{fontSize:11,display:"block",overflow:"hidden",textOverflow:"ellipsis"}}>{displayName}</b><small style={{color:"var(--muted)",fontSize:9}}>{isAdmin?"مدیر / معلم":"دانش‌آموز"}</small></div></div></div><button className="side-link" onClick={logout}><LogOut size={16}/>خروج از حساب</button></div>
    </aside>
    <section className="portal-main">
      <header className="portal-header"><div><h1 className="portal-title">{tab==="overview"?"داشبورد یادگیری":tab==="users"?"مدیریت کاربران":nav.find(x=>x.id===tab)?.label||"مدیریت معلم"}</h1><div className="portal-sub">سلام {displayName}، امروز یک قدم به تسلط نزدیک‌تر شو.</div></div><div style={{display:"flex",gap:9,alignItems:"center"}}><span className="tag">{isAdmin?"پنل مدیریت":"حساب دانش‌آموز"}</span><button className="btn btn-outline" onClick={refresh}><Activity size={15}/> بروزرسانی</button></div></header>
      {message&&<div className="success-text">{message}</div>}{error&&<div className="error-text">{error}</div>}
      {tab==="overview"&&<><div className="portal-grid">
        <div className="stat-card"><small>دوره‌های در دسترس</small><b>{courses.length.toLocaleString("fa-IR")}</b><span className="tag">آموزش</span></div>
        <div className="stat-card"><small>سؤال‌های بانک</small><b>{questions.length.toLocaleString("fa-IR")}</b><span className="tag">تمرین</span></div>
        <div className="stat-card"><small>درخواست‌های پشتیبانی</small><b>{tickets.filter(t=>t.status!=="closed").length.toLocaleString("fa-IR")}</b><span className="tag">ارتباط</span></div>
        <div className="stat-card"><small>وضعیت اشتراک</small><b style={{fontSize:16}}>{subscription?.status==="active"&&new Date(subscription.ends_at)>new Date()?"فعال":subscription?"منقضی":"رایگان"}</b><span className="tag">عضویت</span></div>
        <div className="stat-card"><small>میانگین آزمون‌های من</small><b>{quizAttempts.length?Math.round(quizAttempts.reduce((sum,a)=>sum+(Number(a.correct_answers)/Math.max(Number(a.total_questions),1))*100,0)/quizAttempts.length).toLocaleString("fa-IR")+"٪":"—"}</b><span className="tag">{quizAttempts.length.toLocaleString("fa-IR")} آزمون ثبت‌شده</span></div>
      </div>
      <div className="portal-panel"><h3>شروع سریع</h3><div className="path-grid">
        <button className="path-card glass" onClick={()=>setTab("courses")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><BookOpen color="#63f5c2"/><h3>ادامه آموزش</h3><p>دوره‌ها و درس‌های منتشرشده را ببین.</p></button>
        <button className="path-card glass" onClick={()=>setTab("questions")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><FileQuestion color="#66d9ff"/><h3>تمرین شیمی</h3><p>سؤال‌های بانک را مرور و حل کن.</p></button>
        <button className="path-card glass" onClick={()=>setTab("support")} style={{textAlign:"right",color:"inherit",cursor:"pointer"}}><Headphones color="#a99bff"/><h3>ارتباط با معلم</h3><p>برای پرسش یا مشکل تیکت ثبت کن.</p></button>
      </div></div>
      <div className="portal-panel"><h3>دوره‌های تازه</h3>{courses.length? <div className="data-list">{courses.slice(0,5).map(c=><div className="data-row" key={c.id}><span>{c.title}</span><span className="tag">{c.grade||"شیمی"}</span></div>)}</div>:<div className="empty">هنوز دوره‌ای منتشر نشده است.</div>}</div>
      <div className="portal-panel"><h3>تاریخچه آزمون‌های اخیر</h3>{quizAttempts.length?<div className="data-list">{quizAttempts.slice(0,5).map(a=><div className="data-row" key={a.id}><div><b>{a.topic||"آزمون شیمی"}</b><div style={{fontSize:10,color:"var(--muted)",marginTop:4}}>{new Date(a.created_at).toLocaleDateString("fa-IR")}</div></div><div style={{textAlign:"left"}}><b>{Number(a.correct_answers).toLocaleString("fa-IR")} از {Number(a.total_questions).toLocaleString("fa-IR")}</b><div className="tag">{Math.round(Number(a.correct_answers)/Math.max(Number(a.total_questions),1)*100).toLocaleString("fa-IR")}٪ پاسخ صحیح</div></div></div>)}</div>:<div className="empty">پس از حل اولین آزمون، نتیجه و روند پیشرفتت اینجا نمایش داده می‌شود.</div>}</div></>}
      {tab==="courses"&&<div className="portal-panel"><h3>دوره‌های آموزشی</h3>{courses.length?<div className="data-list">{courses.map(c=><div className="glass" style={{padding:14,borderRadius:12}} key={c.id}><div className="data-row" style={{border:0,padding:0,background:"transparent"}}><div><b>{c.title}</b><div style={{color:"var(--muted)",marginTop:4}}>{c.description||"توضیحی ثبت نشده"} · {c.grade}</div></div><div style={{display:"flex",gap:7,alignItems:"center",flexWrap:"wrap"}}><span className="tag">{c.is_premium?"اشتراکی":"رایگان"}</span><span className="tag">{c.is_published?"منتشرشده":"پیش‌نویس"}</span>{isAdmin&&<button className="btn btn-outline" onClick={()=>toggleCourse(c)}>{c.is_published?"لغو انتشار":"انتشار"}</button>}</div></div>{lessons.filter(l=>l.course_id===c.id).map(l=><div className="data-row" key={l.id} style={{marginTop:8}}><span><Video size={14} style={{verticalAlign:"middle",marginLeft:6}}/>{l.title}</span><div style={{display:"flex",gap:7,alignItems:"center"}}><span className="tag">{l.is_published?"منتشرشده":"پیش‌نویس"}</span>{isAdmin&&<button className="btn btn-outline" onClick={()=>toggleLesson(l)}>{l.is_published?"مخفی":"انتشار"}</button>}<button className="btn btn-outline" onClick={()=>openFile(l.video_path)}>پخش ویدئو</button></div></div>)}</div>)}</div>:<div className="empty">فعلاً دوره‌ای برای نمایش وجود ندارد.</div>}</div>}
      {tab==="questions"&&<div className="portal-panel"><h3>بانک سؤال شیمی</h3><PracticeQuiz questions={questions}/></div>}
      {tab==="library"&&<div className="portal-panel"><h3>کتابخانه فایل‌ها</h3>{files.length?<div className="data-list">{files.map(f=><div className="data-row" key={f.id}><span>{f.title} <small className="tag" style={{marginRight:8}}>{f.is_premium?"اشتراکی":"رایگان"}</small></span><button className="btn btn-outline" onClick={()=>openFile(f.file_path)}>باز کردن فایل</button></div>)}</div>:<div className="empty">کتابخانه هنوز خالی است.</div>}</div>}
      {tab==="support"&&<><div className="portal-panel"><h3>ثبت درخواست جدید</h3><form onSubmit={sendTicket} className="portal-form"><div className="field"><label>موضوع</label><input required value={ticketSubject} onChange={e=>setTicketSubject(e.target.value)} placeholder="مثلاً اشکال در یک درس"/></div><div className="field wide"><label>شرح درخواست</label><textarea required rows={3} value={ticketMessage} onChange={e=>setTicketMessage(e.target.value)} placeholder="سؤالت را کامل توضیح بده…"/></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ثبت تیکت <Plus size={15}/></button></div></form></div><div className="portal-panel"><h3>پیگیری درخواست‌ها</h3>{tickets.filter(t=>isAdmin||t.user_id===user?.id).length?<div className="data-list">{tickets.filter(t=>isAdmin||t.user_id===user?.id).map(t=><div className="data-row" key={t.id}><div><b>{t.subject}</b><div style={{color:"var(--muted)",marginTop:4}}>{t.message}</div>{t.reply&&<div style={{color:"var(--mint)",marginTop:7}}>پاسخ معلم: {t.reply}</div>}</div><span className="tag">{t.status==="closed"?"بسته":t.status==="answered"?"پاسخ داده شد":"در انتظار"}</span></div>)}</div>:<div className="empty">درخواستی ثبت نکرده‌ای.</div>}</div></>}
      {tab==="subscription"&&<><div className="portal-panel"><h3>اشتراک فعلی</h3>{subscription?<div className="data-row"><b>{subscription.plan_id==="quarterly"?"اشتراک طلایی":subscription.plan_id==="monthly"?"اشتراک نقره‌ای":"اشتراک رایگان"}</b><span className="tag">{subscription.status==="active"&&new Date(subscription.ends_at)>new Date()?"فعال":"منقضی"}</span><span>تا {subscription.ends_at?new Date(subscription.ends_at).toLocaleDateString("fa-IR"):"—"}</span></div>:<div className="empty">در حال حاضر اشتراک فعالی ثبت نشده است.</div>}<Link href="/#pricing" className="btn btn-primary" style={{marginTop:16}}>مشاهده پلن‌ها <CreditCard size={15}/></Link></div><div className="portal-panel"><h3>تاریخچه پرداخت‌ها</h3>{payments.length?<div className="data-list">{payments.map(payment=><div className="data-row" key={payment.id}><div><b>{payment.plan_id==="quarterly"?"اشتراک طلایی":"اشتراک نقره‌ای"}</b><div style={{color:"var(--muted)",marginTop:4}}>{new Date(payment.created_at).toLocaleDateString("fa-IR")} · شناسه پیگیری: {payment.ref_id||"—"}</div></div><div style={{textAlign:"left"}}><b>{Math.round(Number(payment.amount_irr)/10).toLocaleString("fa-IR")} تومان</b><div className="tag">{payment.status==="paid"?"پرداخت‌شده":payment.status==="pending"?"در انتظار":"ناموفق"}</div></div></div>)}</div>:<div className="empty">تراکنشی ثبت نشده است.</div>}</div></>}
      {tab==="manage"&&isAdmin&&<><div className="portal-panel"><h3><Plus size={17} style={{verticalAlign:"middle"}}/> ساخت دوره آموزشی</h3><form onSubmit={createCourse} className="portal-form"><div className="field"><label>عنوان دوره</label><input required value={courseTitle} onChange={e=>setCourseTitle(e.target.value)} placeholder="مثلاً شیمی دهم؛ فصل اول"/></div><div className="field"><label>پایه</label><select value={grade} onChange={e=>setGrade(e.target.value)}><option>دهم</option><option>یازدهم</option><option>دوازدهم</option><option>کنکور</option></select></div><div className="field"><label>نوع دسترسی</label><select value={coursePremium?"premium":"free"} onChange={e=>setCoursePremium(e.target.value==="premium")}><option value="premium">ویژه مشترک‌ها</option><option value="free">رایگان</option></select></div><div className="field wide"><label>توضیحات</label><textarea rows={2} value={courseDesc} onChange={e=>setCourseDesc(e.target.value)} placeholder="توضیح کوتاه درباره دوره…"/></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ایجاد دوره</button></div></form></div>
        <div className="portal-panel"><h3><FileQuestion size={17} style={{verticalAlign:"middle"}}/> افزودن سؤال به بانک</h3><form onSubmit={createQuestion} className="portal-form"><div className="field"><label>مبحث</label><input value={qTopic} onChange={e=>setQTopic(e.target.value)} required/></div><div className="field"><label>پایه</label><select value={grade} onChange={e=>setGrade(e.target.value)}><option>دهم</option><option>یازدهم</option><option>دوازدهم</option><option>کنکور</option></select></div><div className="field wide"><label>متن سؤال</label><textarea required rows={3} value={qText} onChange={e=>setQText(e.target.value)} placeholder="صورت سؤال را وارد کن…"/></div><div className="field"><label>گزینه‌ها (هر گزینه در یک خط)</label><textarea rows={5} value={qOptions} onChange={e=>setQOptions(e.target.value)}/></div><div><div className="field"><label>شماره گزینه صحیح (از صفر)</label><select value={qCorrect} onChange={e=>setQCorrect(e.target.value)}><option value="0">گزینه اول</option><option value="1">گزینه دوم</option><option value="2">گزینه سوم</option><option value="3">گزینه چهارم</option></select></div><div className="field"><label>توضیح پاسخ</label><textarea rows={2} value={qExplanation} onChange={e=>setQExplanation(e.target.value)}/></div></div><div className="wide"><button className="btn btn-primary" disabled={busy}>ثبت سؤال</button></div></form></div>
        <div className="portal-panel"><h3><UploadCloud size={17} style={{verticalAlign:"middle"}}/> بارگذاری فایل و ساخت جلسه ویدئویی</h3><p className="section-desc" style={{marginBottom:15}}>فایل‌ها در فضای خصوصی ذخیره می‌شوند. برای ساخت جلسه، یک فایل ویدئویی و دوره مربوط را انتخاب کن؛ جلسه ابتدا به‌صورت پیش‌نویس ثبت می‌شود.</p><div className="portal-form"><div className="field"><label>عنوان فایل / جزوه</label><input value={fileTitle} onChange={e=>setFileTitle(e.target.value)} placeholder="مثلاً فرمول‌نامه فصل اول"/></div><div className="field"><label>دوره مربوط به ویدئو</label><select value={lessonCourseId} onChange={e=>setLessonCourseId(e.target.value)}><option value="">فایل عمومی کتابخانه</option>{courses.map(c=><option key={c.id} value={c.id}>{c.title}</option>)}</select></div><div className="field"><label>دسترسی فایل</label><select value={filePremium?"premium":"free"} onChange={e=>setFilePremium(e.target.value==="premium")}><option value="premium">ویژه مشترک‌ها</option><option value="free">رایگان</option></select></div><div className="field wide"><label>عنوان جلسه ویدئویی (برای فایل ویدئو)</label><input value={lessonTitle} onChange={e=>setLessonTitle(e.target.value)} placeholder="مثلاً جلسه اول: ساختار اتم"/></div></div><label className="btn btn-outline" style={{cursor:"pointer"}}><UploadCloud size={16}/> انتخاب فایل (PDF / MP4 / WebM / تصویر)<input type="file" hidden accept=".pdf,.mp4,.webm,.png,.jpg,.jpeg,.webp,.zip" onChange={uploadFile}/></label></div>
        <div className="portal-panel"><h3><Headphones size={17} style={{verticalAlign:"middle"}}/> مدیریت تیکت‌ها</h3>{tickets.length?<div className="data-list">{tickets.map(t=><div className="data-row" key={t.id}><div style={{flex:1,minWidth:0}}><b>{t.subject}</b><div style={{color:"var(--muted)",marginTop:4}}>{t.message}</div><div style={{display:"flex",gap:7,marginTop:9}}><input aria-label="پاسخ معلم" value={replyDraft[t.id]??t.reply??""} onChange={e=>setReplyDraft(prev=>({...prev,[t.id]:e.target.value}))} placeholder="پاسخ معلم را بنویس…" style={{minWidth:0,flex:1,background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:8,borderRadius:8,fontSize:11}}/><button className="btn btn-outline" onClick={()=>replyTicket(t.id)}>ارسال پاسخ</button></div></div><select aria-label="وضعیت تیکت" value={t.status} onChange={e=>updateTicket(t.id,e.target.value)} style={{background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:7,borderRadius:8}}><option value="open">در انتظار</option><option value="answered">پاسخ داده شد</option><option value="closed">بسته</option></select></div>)}</div>:<div className="empty">تیکتی ثبت نشده است.</div>}</div></>}
      {tab==="users"&&profile?.role==="admin"&&<div className="portal-panel"><h3>مدیریت حساب‌های کاربری</h3><p className="section-desc" style={{marginBottom:15}}>نقش‌ها را از این قسمت مدیریت کن. دسترسی مدیر فقط توسط مدیر اصلی قابل واگذاری است.</p><div className="data-list">{users.map(account=><div className="data-row" key={account.id}><div style={{minWidth:0}}><b>{account.full_name||"بدون نام"}</b><div style={{fontSize:9,color:"var(--muted)",marginTop:4,direction:"ltr",textAlign:"right"}}>{String(account.id).slice(0,8)}…</div></div><select aria-label="نقش کاربر" disabled={busy||account.id===user?.id} value={account.role} onChange={e=>updateUserRole(account.id,e.target.value as "student"|"teacher"|"admin")} style={{background:"#0b1421",color:"white",border:"1px solid var(--line)",padding:8,borderRadius:8,fontSize:11}}><option value="student">دانش‌آموز</option><option value="teacher">معلم</option><option value="admin">مدیر</option></select></div>)}</div>{!users.length&&<div className="empty">کاربری برای نمایش وجود ندارد.</div>}<div className="tag" style={{display:"inline-block",marginTop:16}}>{users.length.toLocaleString("fa-IR")} حساب ثبت‌شده</div></div>}
      {tab==="manage"&&!isAdmin&&<div className="portal-panel"><div className="empty">این بخش فقط برای حساب معلم یا مدیر فعال است.</div></div>}
      <footer style={{color:"var(--muted)",fontSize:10,padding:"18px 0"}}>گریتون شیمی · فضای اختصاصی یادگیری و مدیریت کلاس</footer>
    </section>
  </main>;
}
