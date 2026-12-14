"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { SearchIcon } from "@/components/icons";

type Item = { code: string; en: string; ar: string };

/** Command-bar style course search. Press "/" anywhere to focus, arrows + Enter to pick. */
export default function CourseSearch({ items, lang, placeholder, noResults }: {
  items: Item[]; lang: "ar" | "en"; placeholder: string; noResults: string;
}) {
  const [q, setQ] = useState("");
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const query = q.trim().toLowerCase();
  const hits = query
    ? items.filter((c) => c.code.toLowerCase().includes(query) || c.en.toLowerCase().includes(query) || c.ar.includes(q.trim())).slice(0, 7)
    : [];

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key === "/" && !["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName)) { e.preventDefault(); input.current?.focus(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function onKeyDown(e: React.KeyboardEvent) {
    if (!hits.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % hits.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + hits.length) % hits.length); }
    else if (e.key === "Enter") { e.preventDefault(); router.push(`/${lang}/course/${hits[active].code}`); }
    else if (e.key === "Escape") setQ("");
  }

  return (
    <div className="relative">
      <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-[0_1px_2px_rgba(20,20,19,0.04)] transition-colors focus-within:border-slate-400">
        <SearchIcon className="h-[18px] w-[18px] shrink-0 text-slate-400" />
        <input
          ref={input}
          value={q}
          onChange={(e) => { setQ(e.target.value); setActive(0); }}
          onKeyDown={onKeyDown}
          placeholder={placeholder}
          aria-label={placeholder}
          role="combobox"
          aria-expanded={Boolean(query)}
          aria-controls="course-search-results"
          className="w-full bg-transparent text-[15px] text-slate-900 outline-none placeholder:text-slate-400"
        />
        <span className="kbd hidden sm:inline">/</span>
      </div>
      {query && (
        <ul id="course-search-results" role="listbox" className="absolute z-30 mt-2 w-full overflow-hidden rounded-xl border border-slate-200 bg-white p-1 text-start shadow-[0_12px_32px_-12px_rgba(20,20,19,0.18)]">
          {hits.length === 0 && <li className="px-3 py-3 text-sm text-slate-500">{noResults}</li>}
          {hits.map((c, i) => (
            <li key={c.code} role="option" aria-selected={i === active}>
              <Link href={`/${lang}/course/${c.code}`} onMouseEnter={() => setActive(i)}
                className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm ${i === active ? "bg-slate-100" : ""}`}>
                <span dir="ltr" className="w-20 shrink-0 font-mono text-xs text-slate-500">{c.code}</span>
                <span dir="ltr" className="min-w-0 flex-1 truncate font-medium text-slate-900 rtl:text-right">{c.en}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
