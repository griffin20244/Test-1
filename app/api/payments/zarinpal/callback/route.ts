import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { plans, type PaidPlanId } from "@/lib/plans";

export const runtime = "nodejs";

export async function GET(request: Request) {
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || new URL(request.url).origin;
  const redirect = (result: string) => NextResponse.redirect(new URL("/dashboard?payment=" + result, siteUrl));
  const params = new URL(request.url).searchParams;
  const authority = params.get("Authority");
  const status = params.get("Status");
  if (!authority || status !== "OK") return redirect("cancelled");

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const merchantId = process.env.ZARINPAL_MERCHANT_ID;
  if (!url || !serviceKey || !merchantId) return redirect("configuration-error");

  const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data: payment } = await admin.from("payments").select("*").eq("authority", authority).maybeSingle();
  if (!payment || !payment.user_id || payment.status === "failed") return redirect("not-found");
  if (payment.status === "paid") return redirect("success");

  const sandbox = process.env.ZARINPAL_SANDBOX === "true";
  const base = sandbox ? "https://sandbox.zarinpal.com" : "https://api.zarinpal.com";
  try {
    const verifyResponse = await fetch(base + "/pg/v4/payment/verify.json", {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify({ merchant_id: merchantId, amount: payment.amount_irr, authority }),
      cache: "no-store"
    });
    const result = await verifyResponse.json() as { data?: { code?: number; ref_id?: number } };
    const code = result.data?.code;
    if (!verifyResponse.ok || (code !== 100 && code !== 101)) {
      await admin.from("payments").update({ status: "failed" }).eq("id", payment.id);
      return redirect("failed");
    }
    const plan = plans[payment.plan_id as PaidPlanId];
    if (!plan) return redirect("plan-error");
    const { data: current } = await admin.from("subscriptions").select("starts_at,ends_at,payment_id")
      .eq("user_id", payment.user_id).maybeSingle();
    if (current?.payment_id === payment.id) {
      await admin.from("payments").update({ status: "paid", ref_id: String(result.data?.ref_id || "") }).eq("id", payment.id);
      return redirect("success");
    }
    const now = new Date();
    const currentEnd = current?.ends_at ? new Date(current.ends_at) : now;
    const start = currentEnd > now ? currentEnd : now;
    const end = new Date(start.getTime() + plan.durationDays * 86400000);
    const { error } = await admin.from("subscriptions").upsert({
      user_id: payment.user_id, plan_id: payment.plan_id, status: "active",
      starts_at: currentEnd > now ? (current?.starts_at || now.toISOString()) : now.toISOString(), ends_at: end.toISOString(), payment_id: payment.id
    }, { onConflict: "user_id" });
    if (error) return redirect("activation-error");
    await admin.from("payments").update({ status: "paid", ref_id: String(result.data?.ref_id || "") }).eq("id", payment.id);
    return redirect("success");
  } catch {
    return redirect("verification-error");
  }
}
