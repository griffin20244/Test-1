import { Suspense } from "react";
import AuthPanel from "@/components/auth-panel";

export default function LoginPage() {
  return <Suspense fallback={<main className="auth-shell"><div className="eyebrow"><span className="pulse"/> در حال آماده‌سازی…</div></main>}><AuthPanel /></Suspense>;
}
