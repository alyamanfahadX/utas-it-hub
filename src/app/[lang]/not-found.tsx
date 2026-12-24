"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import BlockNumber from "@/components/BlockNumber";
import DeskEnd from "@/components/DeskEnd";
import { getDict } from "@/lib/i18n";

export default function NotFound() {
  const lang = useParams<{ lang?: string }>()?.lang === "en" ? "en" : "ar";
  const t = getDict(lang);
  return (
    <>
      <div className="page pb-10 pt-14 sm:pt-24">
        <BlockNumber value={404} className="h-24 sm:h-44" />
        <h1 className="mt-10 text-3xl">{t.notFoundTitle}</h1>
        <p className="mt-3 max-w-lg text-lg text-haze">{t.notFoundText}</p>
        <Link href={`/${lang}`} className="btn mt-7 bg-white text-ink hover:bg-haze">{t.backToPlan}</Link>
      </div>
      <DeskEnd />
    </>
  );
}
