import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "گریتون شیمی | شیمی را کشف کن",
  description: "آکادمی هوشمند شیمی؛ آموزش ویدئویی، بانک تست، آزمون، آزمایشگاه تعاملی و مسیر یادگیری شخصی.",
  applicationName: "Grithon Shimi",
  keywords: ["شیمی", "آموزش شیمی", "بانک تست", "آزمون شیمی", "گریتون شیمی"],
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return <html lang="fa" dir="rtl"><body>{children}</body></html>;
}
