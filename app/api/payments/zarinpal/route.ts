import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { plans, type PaidPlanId } from "@/lib/plans";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const merchantId = process.env.ZARINPAL_MERCHANT_ID;
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL;
    if (!url || !anonKey || !serviceKey || !merchantId || !siteUrl) {
      return NextResponse.json({ error: "تنظیمات پایگاه داده، درگاه یا آدرس سایت ناقص است." }, { status: 503 });
    }
    if (!token) return NextResponse.json({ error: "ابتدا وارد حساب کاربری شو." }, { status: 401 });
    const authClient = createClient(url, anonKey, { auth: { persistSession: false } });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "نشست کاربری معتبر نیست." }, { status: 401 });

    const body = await request.json() as { planId?: string };
    const planId = body.planId as PaidPlanId;
    if (!Object.prototype.hasOwnProperty.call(plans, planId)) return NextResponse.json({ error: "پلن انتخاب‌شده معتبر نیست." }, { status: 400 });
    const plan = plans[planId];
    const amountRial = plan.amountToman * 10;
    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: payment, error: insertError } = await admin.from("payments").insert({
      user_id: user.id, plan_id: planId, amount_irr: amountRial, gateway: "zarinpal", status: "pending"
    }).select("id").single();
    if (insertError || !payment) return NextResponse.json({ error: "ثبت سفارش پرداخت ناموفق بود." }, { status: 500 });

    const sandbox = process.env.ZARINPAL_SANDBOX === "true";
    const base = sandbox ? "https://sandbox.zarinpal.com" : "https://api.zarinpal.com";
    const startPay = sandbox ? "https://sandbox.zarinpal.com/pg/StartPay/" : "https://www.zarinpal.com/pg/StartPay/";
    const callback = new URL("/api/payments/zarinpal/callback", siteUrl);
    const gatewayResponse = await fetch(base + "/pg/v4/payment/request.json", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({
        merchant_id: merchantId,
        amount: amountRial,
        callback_url: callback.toString(),
        description: "خرید " + plan.name + " در گریتون شیمی",
        metadata: { email: user.email || "", order_id: payment.id }
      }),
      cache: "no-store"
    });
    const payload = await gatewayResponse.json() as { data?: { code?: number; authority?: string }; errors?: unknown };
    const authority = payload.data?.authority;
    if (!gatewayResponse.ok || payload.data?.code !== 100 || !authority) {
      await admin.from("payments").update({ status: "failed" }).eq("id", payment.id);
      return NextResponse.json({ error: "درگاه نتوانست درخواست پرداخت را ایجاد کند. تنظیمات پذیرنده را بررسی کن." }, { status: 502 });
    }
    await admin.from("payments").update({ authority }).eq("id", payment.id);
    return NextResponse.json({ url: startPay + encodeURIComponent(authority) });
  } catch {
    return NextResponse.json({ error: "خطای داخلی در ایجاد پرداخت." }, { status: 500 });
  }
}
