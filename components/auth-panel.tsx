"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Atom, ArrowRight, Eye, EyeOff, LockKeyhole, Mail, UserRound } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export default function AuthPanel(){
  const [mode,setMode]=useState<"login"|"signup">("login");
  const [name,setName]=useState("");
  const [email,setEmail]=useState("");
  const [password,setPassword]=useState("");
  const [show,setShow]=useState(false);
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const router=useRouter();
  const params=useSearchParams();
  async function requestPasswordReset(){
    setError("");setSuccess("");
    if(!email.trim()){setError("ابتدا ایمیل حساب خود را وارد کن.");return;}
    if(!isSupabaseConfigured){setError("اتصال پایگاه داده تنظیم نشده است.");return;}
    setBusy(true);
    try{
      const {error:err}=await getSupabase().auth.resetPasswordForEmail(email,{redirectTo:window.location.origin+"/reset-password"});
      if(err)throw err;
      setSuccess("اگر این ایمیل در سامانه ثبت شده باشد، پیوند بازیابی برای آن ارسال می‌شود.");
    }catch(e){setError(e instanceof Error?e.message:"ارسال پیوند بازیابی ناموفق بود.");}
    finally{setBusy(false);}
  }
  async function continueAfterAuth(accessToken:string){
    if(params.get("next")==="checkout"){
      const planId=params.get("plan");
      if(planId==="monthly"||planId==="quarterly"){
        const response=await fetch("/api/payments/zarinpal",{
          method:"POST",
          headers:{"Content-Type":"application/json","Authorization":"Bearer "+accessToken},
          body:JSON.stringify({planId})
        });
        const payload=await response.json();
        if(!response.ok)throw new Error(payload.error||"ساخت درخواست پرداخت ناموفق بود.");
        window.location.assign(payload.url);
        return;
      }
    }
    router.push("/dashboard");
  }
  async function submit(e:FormEvent<HTMLFormElement>){
    e.preventDefault();setError("");setSuccess("");
    if(!isSupabaseConfigured){setError("اتصال پایگاه داده تنظیم نشده است. مراحل README را انجام بده.");return;}
    if(password.length<8){setError("گذرواژه باید دست‌کم ۸ نویسه داشته باشد.");return;}
    setBusy(true);
    try{
      const sb=getSupabase();
      if(mode==="signup"){
        const {data,error:err}=await sb.auth.signUp({email,password,options:{data:{full_name:name}}});
        if(err)throw err;
        if(!data.session){setSuccess("حساب ساخته شد. ایمیل خود را برای تأیید حساب بررسی کن؛ سپس وارد شو.");setMode("login");}
        else await continueAfterAuth(data.session.access_token);
      }else{
        const {data,error:err}=await sb.auth.signInWithPassword({email,password});
        if(err)throw err;
        await continueAfterAuth(data.session.access_token);
      }
    }catch(e){setError(e instanceof Error?e.message:"ورود ناموفق بود.");}
    finally{setBusy(false);}
  }
  return <main className="auth-shell"><div style={{width:"min(460px,100%)"}}>
    <Link href="/" className="brand" style={{justifyContent:"center",marginBottom:22}}><span className="brand-mark"><Atom size={25}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link>
    <section className="auth-card glass">
      <div style={{textAlign:"center"}}><div className="eyebrow"><span className="pulse"/> فضای یادگیری اختصاصی</div><h1 style={{fontSize:25,margin:"15px 0 5px"}}>{mode==="login"?"خوش برگشتی!":"به گریتون خوش آمدی"}</h1><p style={{color:"var(--muted)",fontSize:12,margin:0}}>برای ادامه مسیر شیمی وارد حساب خودت شو.</p></div>
      <div className="auth-tabs"><button type="button" className={mode==="login"?"active":""} onClick={()=>{setMode("login");setError("");}}>ورود</button><button type="button" className={mode==="signup"?"active":""} onClick={()=>{setMode("signup");setError("");}}>ساخت حساب</button></div>
      <form onSubmit={submit}>
        {mode==="signup"&&<div className="field"><label>نام و نام خانوادگی</label><div style={{position:"relative"}}><UserRound size={16} style={{position:"absolute",right:13,top:14,color:"var(--muted)"}}/><input required value={name} onChange={e=>setName(e.target.value)} placeholder="مثلاً آرش محمدی" style={{paddingRight:39}}/></div></div>}
        <div className="field"><label>ایمیل</label><div style={{position:"relative"}}><Mail size={16} style={{position:"absolute",right:13,top:14,color:"var(--muted)"}}/><input required type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} placeholder="name@example.com" style={{paddingRight:39}}/></div></div>
        <div className="field"><label>گذرواژه</label><div style={{position:"relative"}}><LockKeyhole size={16} style={{position:"absolute",right:13,top:14,color:"var(--muted)"}}/><input required minLength={8} type={show?"text":"password"} autoComplete={mode==="login"?"current-password":"new-password"} value={password} onChange={e=>setPassword(e.target.value)} placeholder="حداقل ۸ نویسه" style={{paddingRight:39,paddingLeft:42}}/><button type="button" aria-label="نمایش گذرواژه" onClick={()=>setShow(!show)} style={{position:"absolute",left:10,top:10,border:0,color:"var(--muted)",background:"transparent",padding:4}}>{show?<EyeOff size={17}/>:<Eye size={17}/>}</button></div></div>
        {mode==="login"&&<button type="button" className="btn btn-quiet" onClick={requestPasswordReset} disabled={busy} style={{fontSize:10,padding:"7px 0",marginTop:0}}>گذرواژه‌ات را فراموش کرده‌ای؟ ارسال پیوند بازیابی</button>}
        {error&&<p className="error-text">{error}</p>}{success&&<p className="success-text">{success}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy} style={{width:"100%",marginTop:12}}>{busy?"در حال بررسی…":mode==="login"?"ورود به حساب":"ساخت حساب کاربری"} <ArrowRight size={16}/></button>
      </form>
      <p style={{fontSize:10,color:"var(--muted)",lineHeight:2,textAlign:"center",marginTop:18}}>با ساخت حساب، قوانین استفاده و سیاست حفظ حریم خصوصی سامانه را می‌پذیری.</p>
    </section>
    <Link href="/" style={{display:"flex",justifyContent:"center",alignItems:"center",gap:6,color:"var(--muted)",fontSize:11,marginTop:18}}>بازگشت به صفحه اصلی</Link>
  </div></main>;
}
