"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { getDict } from "@/lib/i18n";

export default function NotFound() {
  const lang = useParams<{ lang?: string }>()?.lang === "en" ? "en" : "ar";
  const t = getDict(lang);
  return (
    <div className="page pt-12 sm:pt-20">
      <h1 className="text-3xl">{t.notFoundTitle}</h1>
      <p className="mt-3 max-w-lg text-lg text-soft">{t.notFoundText}</p>
      <Link href={`/${lang}`} className="btn btn-solid mt-7">{t.backToPlan}</Link>
    </div>
  );
}
