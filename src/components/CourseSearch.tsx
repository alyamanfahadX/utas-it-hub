"use client";
import Link from "next/link";
import { useState } from "react";
import { ArrowIcon, SearchIcon } from "@/components/icons";

type Item = { code: string; en: string; ar: string };

export default function CourseSearch({ items, lang, placeholder, noResults }: {
  items: Item[]; lang: "ar" | "en"; placeholder: string; noResults: string;
}) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const hits = query
    ? items.filter((c) => c.code.toLowerCase().includes(query) || c.en.toLowerCase().includes(query) || c.ar.includes(q.trim())).slice(0, 7)
    : [];
  return (
    <div className="relative">
      <div className="flex items-center gap-3 rounded-2xl bg-white px-5 py-4 shadow-2xl shadow-brand-900/30 ring-1 ring-white/20 focus-within:ring-4 focus-within:ring-white/30">
        <SearchIcon className="h-5 w-5 shrink-0 text-slate-400" />
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          placeholder={placeholder}
          className="w-full bg-transparent text-base text-slate-800 outline-none placeholder:text-slate-400"
        />
      </div>
      {query && (
        <ul className="absolute z-30 mt-2 w-full overflow-hidden rounded-2xl border border-slate-200 bg-white p-1.5 text-start shadow-2xl">
          {hits.length === 0 && <li className="px-4 py-3 text-slate-500">{noResults}</li>}
          {hits.map((c) => (
            <li key={c.code}>
              <Link href={`/${lang}/course/${c.code}`} className="group flex items-center justify-between gap-4 rounded-xl px-4 py-3 text-slate-700 hover:bg-brand-50">
                <span className="flex items-center gap-3">
                  <span dir="ltr" className="rounded-lg bg-slate-100 px-2 py-1 font-mono text-xs text-slate-600 group-hover:bg-white">{c.code}</span>
                  <span className="font-medium">{lang === "ar" ? c.ar : c.en}</span>
                </span>
                <ArrowIcon className="h-4 w-4 text-slate-300 group-hover:text-brand-600" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
