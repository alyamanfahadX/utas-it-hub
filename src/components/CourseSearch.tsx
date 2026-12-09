"use client";
import Link from "next/link";
import { useState } from "react";

type Item = { code: string; en: string; ar: string };

export default function CourseSearch({ items, lang, placeholder, noResults }: {
  items: Item[]; lang: "ar" | "en"; placeholder: string; noResults: string;
}) {
  const [q, setQ] = useState("");
  const query = q.trim().toLowerCase();
  const hits = query
    ? items.filter((c) => c.code.toLowerCase().includes(query) || c.en.toLowerCase().includes(query) || c.ar.includes(q.trim())).slice(0, 8)
    : [];
  return (
    <div className="relative">
      <input
        value={q}
        onChange={(e) => setQ(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border bg-white px-4 py-3 shadow-sm outline-none focus:ring-2 focus:ring-indigo-400"
      />
      {query && (
        <ul className="absolute z-10 mt-1 w-full overflow-hidden rounded-xl border bg-white shadow-lg">
          {hits.length === 0 && <li className="px-4 py-3 text-slate-500">{noResults}</li>}
          {hits.map((c) => (
            <li key={c.code}>
              <Link href={`/${lang}/course/${c.code}`} className="flex justify-between gap-4 px-4 py-2 hover:bg-indigo-50">
                <span>{lang === "ar" ? c.ar : c.en}</span>
                <span dir="ltr" className="font-mono text-sm text-slate-500">{c.code}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
