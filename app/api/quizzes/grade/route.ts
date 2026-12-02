import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

export async function POST(request: Request) {
  try {
    const authorization = request.headers.get("authorization") || "";
    const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    if (!token || !url || !anonKey || !serviceKey) return NextResponse.json({ error: "نشست یا تنظیمات سرور معتبر نیست." }, { status: 401 });

    const authClient = createClient(url, anonKey, { auth: { persistSession: false } });
    const { data: { user }, error: authError } = await authClient.auth.getUser(token);
    if (authError || !user) return NextResponse.json({ error: "برای ثبت نتیجه باید وارد حساب شوی." }, { status: 401 });

    const body = await request.json() as { answers?: Record<string, number> };
    const entries = Object.entries(body.answers || {}).slice(0, 20);
    const valid = entries.filter(([id, answer]) => /^[0-9a-f-]{36}$/i.test(id) && Number.isInteger(answer) && answer >= 0 && answer <= 20);
    if (!valid.length) return NextResponse.json({ error: "پاسخ معتبری برای تصحیح ارسال نشده است." }, { status: 400 });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const ids = valid.map(([id]) => id);
    const { data: rows, error: queryError } = await admin.from("questions")
      .select("id,correct_index,explanation,topic").in("id", ids);
    if (queryError || !rows?.length) return NextResponse.json({ error: "سؤال‌های ارسالی در بانک پیدا نشدند." }, { status: 404 });

    const submitted = new Map(valid);
    const details = rows.map((row) => ({
      id: row.id as string,
      correctIndex: Number(row.correct_index),
      isCorrect: submitted.get(row.id as string) === Number(row.correct_index),
      explanation: (row.explanation as string) || ""
    }));
    const correct = details.filter((item) => item.isCorrect).length;
    await admin.from("quiz_attempts").insert({
      user_id: user.id,
      topic: rows.length === 1 ? String(rows[0].topic) : "آزمون ترکیبی",
      total_questions: details.length,
      correct_answers: correct,
      duration_seconds: 0
    });
    return NextResponse.json({ correct, total: details.length, details });
  } catch {
    return NextResponse.json({ error: "خطای داخلی در تصحیح آزمون." }, { status: 500 });
  }
}
