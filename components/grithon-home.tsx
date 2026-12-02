"use client";

import { useState } from "react";
import Link from "next/link";
import { Atom, ArrowLeft, ArrowUpLeft, BookOpen, BrainCircuit, Check, ChevronLeft, CircleHelp, FlaskConical, GraduationCap, Layers3, Menu, PlayCircle, ShieldCheck, Sparkles, Target, TimerReset, Users, Video, X } from "lucide-react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import MolarCalculator from "@/components/molar-calculator";
import PhLab from "@/components/ph-lab";
import { plans as paidPlans } from "@/lib/plans";

const elements = [
  {s:"H",n:"هیدروژن",z:1,m:"۱٫۰۰۸",g:"نافلز",d:"سبک‌ترین عنصر جدول تناوبی؛ در ستاره‌ها و مولکول آب حضور دارد."},
  {s:"He",n:"هلیم",z:2,m:"۴٫۰۰۳",g:"گاز نجیب",d:"گازی نجیب و بسیار کم‌واکنش که در بادکنک‌های شناور کاربرد دارد."},
  {s:"Li",n:"لیتیم",z:3,m:"۶٫۹۴",g:"فلز قلیایی",d:"فلزی سبک که در باتری‌های قابل شارژ استفاده می‌شود."},
  {s:"Be",n:"بریلیم",z:4,m:"۹٫۰۱۲",g:"فلز قلیایی خاکی",d:"فلزی سبک و سخت با کاربردهای تخصصی در صنایع."},
  {s:"B",n:"بور",z:5,m:"۱۰٫۸۱",g:"شبه‌فلز",d:"شبه‌فلزی مهم در شیشه‌های مقاوم و ترکیبات بوراتی."},
  {s:"C",n:"کربن",z:6,m:"۱۲٫۰۱۱",g:"نافلز",d:"عنصر پایه شیمی آلی و ساختار اصلی بسیاری از مواد زنده."},
  {s:"N",n:"نیتروژن",z:7,m:"۱۴٫۰۰۷",g:"نافلز",d:"بخش عمده جو زمین را تشکیل می‌دهد و در پروتئین‌ها حضور دارد."},
  {s:"O",n:"اکسیژن",z:8,m:"۱۵٫۹۹۹",g:"نافلز",d:"برای تنفس سلولی و بسیاری از واکنش‌های اکسایش ضروری است."},
  {s:"F",n:"فلوئور",z:9,m:"۱۸٫۹۹۸",g:"هالوژن",d:"واکنش‌پذیرترین نافلز؛ در ترکیبات کنترل‌شده کاربردهای صنعتی دارد."},
  {s:"Ne",n:"نئون",z:10,m:"۲۰٫۱۸۰",g:"گاز نجیب",d:"گازی نجیب که در لامپ‌های تخلیه الکتریکی نورانی دیده می‌شود."},
  {s:"Na",n:"سدیم",z:11,m:"۲۲٫۹۹۰",g:"فلز قلیایی",d:"فلزی واکنش‌پذیر؛ یون سدیم در تعادل مایعات بدن نقش دارد."},
  {s:"Mg",n:"منیزیم",z:12,m:"۲۴٫۳۰۵",g:"فلز قلیایی خاکی",d:"فلزی سبک و از عناصر مهم در کلروفیل گیاهان."},
  {s:"Al",n:"آلومینیوم",z:13,m:"۲۶٫۹۸۲",g:"فلز پس‌واسطه",d:"فلزی سبک، شکل‌پذیر و مقاوم در برابر خوردگی."},
  {s:"Si",n:"سیلیسیم",z:14,m:"۲۸٫۰۸۵",g:"شبه‌فلز",d:"ماده‌ای کلیدی در نیمه‌رساناها و صنعت تراشه."},
  {s:"P",n:"فسفر",z:15,m:"۳۰٫۹۷۴",g:"نافلز",d:"در DNA، ATP و ساختار استخوان‌ها اهمیت زیستی دارد."},
  {s:"S",n:"گوگرد",z:16,m:"۳۲٫۰۶",g:"نافلز",d:"در اسیدهای آمینه و فرایندهای صنعتی مانند تولید اسید سولفوریک کاربرد دارد."},
  {s:"Cl",n:"کلر",z:17,m:"۳۵٫۴۵",g:"هالوژن",d:"در شکل یونی برای تعادل الکترولیت‌ها و در تصفیه آب کاربرد دارد."},
  {s:"Ar",n:"آرگون",z:18,m:"۳۹٫۹۴۸",g:"گاز نجیب",d:"گازی بی‌اثر که برای ایجاد محیط محافظ در جوشکاری استفاده می‌شود."},
];
const featureCards = [
  {icon:Video,title:"کلاس ویدئویی هوشمند",desc:"درس‌ها را فصل‌به‌فصل ببین، نشانک بگذار و مسیر یادگیری‌ات را ادامه بده."},
  {icon:Target,title:"بانک تست هدفمند",desc:"سؤال‌ها بر اساس پایه، فصل و سطح دشواری دسته‌بندی شده‌اند."},
  {icon:FlaskConical,title:"آزمایشگاه تعاملی",desc:"مفاهیم شیمی را با ابزارهای دیداری و شبیه‌سازی‌های آموزشی کشف کن."},
  {icon:BrainCircuit,title:"آزمون و تحلیل",desc:"آزمون زمان‌دار، کارنامه، تحلیل نقاط ضعف و پیشنهاد تمرین بعدی."},
  {icon:Layers3,title:"جزوه و فایل‌ها",desc:"جزوه‌ها، فرمول‌نامه‌ها و منابع کلاس در یک کتابخانه مرتب."},
  {icon:TimerReset,title:"برنامه مطالعه",desc:"هدف روزانه تنظیم کن و روند مطالعه و پیشرفت خودت را ببین."},
  {icon:CircleHelp,title:"پشتیبانی آموزشی",desc:"سؤال بپرس، تیکت بساز و پاسخ معلم را در پنل دنبال کن."},
  {icon:ShieldCheck,title:"پنل اختصاصی معلم",desc:"مدیریت دوره، ویدئو، آزمون، فایل، دانش‌آموز و اشتراک‌ها."},
];
const plans = [
  {id:"free",name:"شروع",price:"رایگان",period:"برای آشنایی با آکادمی",items:["دسترسی به محتوای رایگان","نمونه سؤال‌های منتخب","ابزارهای پایه شیمی"],featured:false},
  {id:"monthly",name:"نقره‌ای",price:paidPlans.monthly.amountToman.toLocaleString("fa-IR"),period:"تومان / ماهانه",items:["تمام ویدئوهای دوره‌ها","بانک تست کامل و آزمون‌ها","تحلیل عملکرد و پیشرفت","جزوه‌ها و فایل‌های تکمیلی"],featured:true},
  {id:"quarterly",name:"طلایی",price:paidPlans.quarterly.amountToman.toLocaleString("fa-IR"),period:"تومان / سه ماه",items:["تمام امکانات نقره‌ای","آزمون‌های شبیه‌ساز ویژه","اولویت در پشتیبانی آموزشی","برنامه مطالعه شخصی"],featured:false},
];

export default function GrithonHome(){
  const [selected,setSelected]=useState(7);
  const [busy,setBusy]=useState("");
  const [notice,setNotice]=useState("");
  const el=elements[selected];
  async function checkout(planId:string){
    if(planId==="free"){location.href="/login";return;}
    if(!isSupabaseConfigured){setNotice("برای فعال‌شدن پرداخت، ابتدا Supabase و تنظیمات درگاه را طبق راهنمای مخزن پیکربندی کن.");return;}
    setBusy(planId);setNotice("");
    try{
      const {data}=await getSupabase().auth.getSession();
      if(!data.session){location.href="/login?next=checkout&plan="+planId;return;}
      const res=await fetch("/api/payments/zarinpal",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+data.session.access_token},body:JSON.stringify({planId})});
      const json=await res.json();
      if(!res.ok)throw new Error(json.error||"ساخت درخواست پرداخت ناموفق بود.");
      location.assign(json.url);
    }catch(e){setNotice(e instanceof Error?e.message:"خطای ناشناخته در پرداخت.");}
    finally{setBusy("");}
  }
  return <main>
    <header className="topbar"><div className="container" style={{display:"flex",alignItems:"center",justifyContent:"space-between",height:"100%"}}>
      <Link href="/" className="brand"><span className="brand-mark"><Atom size={25}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link>
      <nav className="navlinks"><a href="#features">امکانات</a><a href="#academy">مسیر یادگیری</a><a href="#periodic">جدول تناوبی</a><a href="#calculator">محاسبه‌گر</a><a href="#ph-lab">آزمایشگاه pH</a><a href="#pricing">اشتراک‌ها</a><a href="#support">پشتیبانی</a></nav>
      <div style={{display:"flex",gap:8}}><Link className="btn btn-outline mobile-menu" href="/login"><Menu size={17}/></Link><Link href="/login" className="btn btn-outline">ورود دانش‌آموز</Link><Link href="/dashboard" className="btn btn-primary">پنل من <ArrowLeft size={15}/></Link></div>
    </div></header>
    <section className="container hero">
      <div style={{position:"relative",zIndex:2}}>
        <div className="eyebrow"><span className="pulse"/> آکادمی هوشمند آموزش شیمی</div>
        <h1>شیمی را فقط<br/><span className="gradient-text">حفظ نکن؛ کشفش کن.</span></h1>
        <p className="hero-copy">یک فضای آموزشی کامل برای یادگیری عمیق شیمی؛ از کلاس‌های ویدئویی و بانک تست تا آزمون‌های تحلیلی، آزمایشگاه تعاملی و ارتباط مستقیم با معلم.</p>
        <div className="hero-actions"><Link href="/login" className="btn btn-primary">شروع یادگیری <ArrowLeft size={16}/></Link><a href="#academy" className="btn btn-outline"><PlayCircle size={16}/> کشف امکانات</a></div>
        <div className="hero-meta"><span><ShieldCheck size={15}/> مسیر یادگیری منظم</span><span><Users size={15}/> پنل دانش‌آموز و معلم</span><span><Sparkles size={15}/> تجربه فارسی و واکنش‌گرا</span></div>
      </div>
      <div className="hero-art" aria-label="تصویر گرافیکی اتم"><div className="orbit one"/><div className="orbit two"/><div className="orbit three"/><div className="atom-core"><span>Gh</span></div><i className="electron e1"/><i className="electron e2"/>
        <div className="float-card glass a">میزان پیشرفت<b>۷۸٪ <span style={{color:"var(--mint)",fontSize:10}}>↑ عالی</span></b></div>
        <div className="float-card glass b">آزمون امروز<b>۲۰ سؤال · ۲۵ دقیقه</b></div>
        <div className="float-card glass c">فصل پیشنهادی<b>ساختار اتم</b></div>
      </div>
    </section>
    <section className="section" id="features"><div className="container">
      <div className="section-head"><div><div className="kicker">همه‌چیز در یک محیط</div><h2>ابزارهایی برای یک یادگیری واقعی</h2><p className="section-desc">گریتون شیمی فقط یک سایت ویدئو نیست؛ یک محیط یکپارچه برای آموزش، تمرین، ارزیابی و مدیریت کلاس است.</p></div><Link href="/dashboard" className="btn btn-outline">ورود به پنل <ArrowLeft size={15}/></Link></div>
      <div className="feature-grid">{featureCards.map(({icon:Icon,title,desc})=><article className="feature-card glass" key={title}><div className="iconbox"><Icon size={21}/></div><h3>{title}</h3><p>{desc}</p></article>)}</div>
    </div></section>
    <section className="section" id="academy" style={{background:"linear-gradient(180deg,transparent,rgba(15,27,42,.48),transparent)"}}><div className="container">
      <div className="section-head"><div><div className="kicker">مسیر یادگیری</div><h2>از اولین مفهوم تا تسلط</h2><p className="section-desc">هر مرحله یک هدف روشن دارد؛ محتوا ببین، تمرین کن، نتیجه را تحلیل کن و قدم بعدی را بردار.</p></div></div>
      <div className="path-grid">
        <article className="path-card glass"><div className="path-number">مرحله ۰۱ / یادگیری</div><BookOpen color="#63f5c2" size={25} style={{marginTop:18}}/><h3>مفهوم را عمیق بفهم</h3><p>ویدئوهای کوتاه و منظم، جزوه‌های خلاصه و نکته‌های مفهومی برای هر فصل.</p><Link className="path-link" href="/dashboard">مشاهده درس‌ها <ChevronLeft size={14}/></Link></article>
        <article className="path-card glass"><div className="path-number">مرحله ۰۲ / تمرین</div><Target color="#66d9ff" size={25} style={{marginTop:18}}/><h3>دانسته‌ها را محک بزن</h3><p>بانک تست طبقه‌بندی‌شده، سؤال‌های سطح‌بندی‌شده و آزمون‌های زمان‌دار.</p><Link className="path-link" href="/dashboard">رفتن به بانک تست <ChevronLeft size={14}/></Link></article>
        <article className="path-card glass"><div className="path-number">مرحله ۰۳ / تحلیل</div><BrainCircuit color="#a99bff" size={25} style={{marginTop:18}}/><h3>پیشرفتت را اندازه بگیر</h3><p>کارنامه، تاریخچه آزمون‌ها و تحلیل نقاط قوت و موضوعاتی که نیاز به تمرین دارند.</p><Link className="path-link" href="/dashboard">دیدن داشبورد <ChevronLeft size={14}/></Link></article>
      </div>
    </div></section>
    <section className="section" id="periodic"><div className="container">
      <div className="section-head"><div><div className="kicker">ابزار تعاملی</div><h2>جدول تناوبی را زنده تجربه کن</h2><p className="section-desc">روی هر عنصر بزن تا مشخصات پایه و یک توضیح کوتاه آموزشی را ببینی.</p></div><span className="tag">نسخه نمایشی · ۱۸ عنصر نخست</span></div>
      <div className="periodic-wrap"><div className="periodic-grid glass">{elements.map((e,i)=><button onClick={()=>setSelected(i)} className={"element "+(selected===i?"active":"")} key={e.s}><small>{e.z}</small><b>{e.s}</b><em>{e.n}</em></button>)}</div>
        <aside className="element-info glass"><div><div className="kicker">ELEMENT / {String(el.z).padStart(2,"0")}</div><div className="symbol">{el.s}</div><h3>{el.n}</h3><p>{el.d}</p><span className="tag">{el.g}</span></div><div className="element-specs"><div className="spec"><small>عدد اتمی</small><b>{el.z}</b></div><div className="spec"><small>جرم اتمی نسبی</small><b>{el.m}</b></div></div></aside>
      </div>
    </div></section>
    <section className="section" id="calculator"><div className="container">
      <div className="section-head"><div><div className="kicker">ابزار محاسباتی</div><h2>جرم مولی را در چند ثانیه حساب کن</h2><p className="section-desc">از فرمول‌های ساده تا ترکیب‌های دارای پرانتز؛ سهم هر عنصر را در جرم نهایی ببین و محاسباتت را سریع‌تر بررسی کن.</p></div><span className="tag">آزمایشگاه محاسباتی</span></div>
      <MolarCalculator/>
    </div></section>
    <section className="section" id="ph-lab"><div className="container">
      <div className="section-head"><div><div className="kicker">شبیه‌ساز آموزشی</div><h2>یک مقیاس اسیدی و بازی؛ کلی کشف تازه</h2><p className="section-desc">مقدار pH را تغییر بده و نسبت غلظت یون‌های هیدروژن و هیدروکسید را به‌صورت زنده بررسی کن.</p></div><span className="tag">محیط تعاملی</span></div>
      <PhLab/>
    </div></section>
    <section className="section" id="pricing" style={{background:"linear-gradient(180deg,transparent,rgba(18,30,46,.55),transparent)"}}><div className="container">
      <div className="section-head"><div><div className="kicker">پلن‌های عضویت</div><h2>با مسیر خودت جلو برو</h2><p className="section-desc">اشتراک‌ها قابل مدیریت‌اند و پس از اتصال درگاه، پرداخت و فعال‌سازی به‌صورت خودکار ثبت می‌شود.</p></div></div>
      <div className="pricing-grid">{plans.map(p=><article key={p.id} className={"price-card glass "+(p.featured?"featured":"")}>{p.featured&&<span className="price-badge">پیشنهاد محبوب</span>}<h3>{p.name}</h3><div className="price">{p.price}</div><div className="unit">{p.period}</div><ul>{p.items.map(it=><li key={it}><Check size={15}/>{it}</li>)}</ul><button className={"btn "+(p.featured?"btn-primary":"btn-outline")} disabled={busy===p.id} onClick={()=>checkout(p.id)}>{busy===p.id?"در حال انتقال…":p.id==="free"?"ساخت حساب رایگان":"خرید اشتراک"} <ArrowLeft size={15}/></button></article>)}</div>
      {notice&&<p className="error-text">{notice}</p>}
      <p style={{fontSize:10,color:"var(--muted)",textAlign:"center",marginTop:20}}>مبالغ نمایشی هستند؛ قیمت نهایی و واحد پول را پیش از انتشار در پنل مدیریت تنظیم کن.</p>
    </div></section>
    <section className="section" id="support"><div className="container"><div className="cta"><div><div className="kicker">آماده‌ای شروع کنی؟</div><h2>قدم بعدی در شیمی، همین‌جاست.</h2><p>حساب بساز، مسیر یادگیری‌ات را انتخاب کن و از پنل اختصاصی خودت استفاده کن.</p></div><Link href="/login" className="btn btn-primary">ساخت حساب کاربری <ArrowUpLeft size={17}/></Link></div></div></section>
    <footer className="footer"><div className="container footer-inner"><Link href="/" className="brand"><span className="brand-mark"><Atom size={22}/></span><span>گریتون شیمی<small>GRITHON SHIMI</small></span></Link><span>طراحی‌شده برای یادگیری عمیق‌تر شیمی</span><span>© {new Date().getFullYear()} Grithon Shimi</span></div></footer>
  </main>;
}
