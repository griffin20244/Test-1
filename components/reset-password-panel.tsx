"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Atom, CheckCircle2, LockKeyhole } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";

export default function ResetPasswordPanel(){
  const [password,setPassword]=useState("");
  const [confirmation,setConfirmation]=useState("");
  const [busy,setBusy]=useState(false);
  const [error,setError]=useState("");
  const [success,setSuccess]=useState("");
  const router=useRouter();
  async function submit(event:FormEvent<HTMLFormElement>){
    event.preventDefault();setError("");setSuccess("");
    if(!isSupabaseConfigured){setError("اتصال پایگاه داده تنظیم نشده است.");return;}
    if(password.length<8){setError("گذرواژه باید دست‌کم ۸ نویسه داشته باشد.");return;}
    if(password!==confirmation){setError("تکرار گذرواژه با گذرواژه جدید برابر نیست.");return;}
    setBusy(true);
    try{
      const {data:{session}}=await getSupabase().auth.getSession();
      if(!session)throw new Error("پیوند بازیابی منقضی یا نامعتبر است؛ دوباره درخواست بازیابی بده.");
      const {error:err}=await getSupabase().auth.updateUser({password});
      if(err)throw err;
      setSuccess("گذرواژه با موفقیت تغییر کرد. در حال انتقال به داشبورد…");
      window.setTimeout(()=>router.push("/dashboard"),900);
    }catch(e){setError(e instanceof Error?e.message:"تغییر گذرواژه ناموفق بود.");}
    finally{setBusy(false);}
  }
  return <main className="auth-shell"><div style={{width:"min(460px,100%)"}}>
    <Link href="/" className="brand" style={{justifyContent:"center",marginBottom:22}}><span className="brand-mark"><Atom size={25}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link>
    <section className="auth-card glass"><div style={{textAlign:"center"}}><div className="eyebrow"><span className="pulse"/> امنیت حساب کاربری</div><h1 style={{fontSize:24,margin:"15px 0 5px"}}>تنظیم گذرواژه جدید</h1><p style={{fontSize:12,color:"var(--muted)"}}>یک گذرواژه جدید و امن برای حساب خود انتخاب کن.</p></div>
      <form onSubmit={submit}>
        <div className="field"><label>گذرواژه جدید</label><div style={{position:"relative"}}><LockKeyhole size={16} style={{position:"absolute",right:13,top:14,color:"var(--muted)"}}/><input required type="password" minLength={8} autoComplete="new-password" value={password} onChange={e=>setPassword(e.target.value)} placeholder="حداقل ۸ نویسه" style={{paddingRight:39}}/></div></div>
        <div className="field"><label>تکرار گذرواژه</label><input required type="password" minLength={8} autoComplete="new-password" value={confirmation} onChange={e=>setConfirmation(e.target.value)} placeholder="گذرواژه را دوباره بنویس"/></div>
        {error&&<p className="error-text">{error}</p>}{success&&<p className="success-text"><CheckCircle2 size={14} style={{verticalAlign:"middle"}}/> {success}</p>}
        <button className="btn btn-primary" type="submit" disabled={busy} style={{width:"100%"}}>{busy?"در حال ذخیره…":"ذخیره گذرواژه جدید"}</button>
      </form>
    </section>
    <Link href="/login" style={{display:"flex",justifyContent:"center",marginTop:18,color:"var(--muted)",fontSize:11}}>بازگشت به ورود</Link>
  </div></main>;
}
