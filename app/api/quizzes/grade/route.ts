import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";

export const runtime = "nodejs";

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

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

    const body = await request.json() as { answers?: Record<string, number>; questionIds?: string[]; durationSeconds?: number };
    const entries = Object.entries(body.answers || {}).slice(0, 20);
    const validAnswers = entries.filter(([id, answer]) => UUID.test(id) && Number.isInteger(answer) && answer >= 0 && answer <= 20);
    const requestedIds = Array.isArray(body.questionIds) ? body.questionIds.slice(0, 20).filter((id) => typeof id === "string" && UUID.test(id)) : validAnswers.map(([id]) => id);
    const questionIds = Array.from(new Set(requestedIds));
    if (!questionIds.length) return NextResponse.json({ error: "آزمونی برای تصحیح ارسال نشده است." }, { status: 400 });

    const admin = createClient(url, serviceKey, { auth: { persistSession: false, autoRefreshToken: false } });
    const { data: rows, error: queryError } = await admin.from("questions")
      .select("id,correct_index,explanation,topic").in("id", questionIds);
    if (queryError || !rows?.length) return NextResponse.json({ error: "سؤال‌های ارسالی در بانک پیدا نشدند." }, { status: 404 });

    const submitted = new Map(validAnswers);
    const details = rows.map((row) => ({
      id: row.id as string,
      correctIndex: Number(row.correct_index),
      isCorrect: submitted.get(row.id as string) === Number(row.correct_index),
      explanation: (row.explanation as string) || ""
    }));
    const correct = details.filter((item) => item.isCorrect).length;
    const requestedDuration = Number(body.durationSeconds ?? 0);
    const durationSeconds = Number.isFinite(requestedDuration) ? Math.min(3600, Math.max(0, Math.floor(requestedDuration))) : 0;
    const { error: saveError } = await admin.from("quiz_attempts").insert({
      user_id: user.id,
      topic: rows.length === 1 ? String(rows[0].topic) : "آزمون ترکیبی",
      total_questions: details.length,
      correct_answers: correct,
      duration_seconds: durationSeconds
    });
    if (saveError) return NextResponse.json({ error: "نتیجه محاسبه شد، اما ذخیره آن با مشکل روبه‌رو شد." }, { status: 500 });
    return NextResponse.json({ correct, total: details.length, details });
  } catch {
    return NextResponse.json({ error: "خطای داخلی در تصحیح آزمون." }, { status: 500 });
  }
}
