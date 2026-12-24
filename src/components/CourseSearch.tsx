"use client";
import { useRouter } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { SearchIcon } from "@/components/icons";
import { familyOf } from "@/lib/family";

export type SearchItem = { code: string; en: string; ar: string; year: number };

/** Course search. "/" focuses it from anywhere; arrows and Enter pick a result. */
export default function CourseSearch({ items, lang, label, placeholder, noResults, yearLabel, large = false, autoFocus = false, onGo }: {
  items: SearchItem[]; lang: string; label: string; placeholder: string; noResults: string; yearLabel: string; large?: boolean; autoFocus?: boolean; onGo?: () => void;
}) {
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const id = useId();

  const raw = q.trim();
  const words = raw.toLowerCase().split(/\s+/).filter(Boolean);
  const hits = words.length
    ? items.filter((c) => { const hay = `${c.code} ${c.en} ${c.ar}`.toLowerCase(); return words.every((w) => hay.includes(w)); }).slice(0, 8)
    : [];
  const shown = open && words.length > 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement;
      if (e.key !== "/" || e.ctrlKey || e.metaKey || el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)) return;
      const box = input.current;
      if (!box || box.offsetParent === null) return;
      e.preventDefault();
      box.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  function go(code: string) {
    setQ("");
    setOpen(false);
    input.current?.blur();
    onGo?.();
    router.push(`/${lang}/course/${code}`);
  }

  function onKeyDown(e: React.KeyboardEvent) {
    if (e.key === "Escape") { setQ(""); setOpen(false); return; }
    if (!hits.length) return;
    if (e.key === "ArrowDown") { e.preventDefault(); setActive((a) => (a + 1) % hits.length); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setActive((a) => (a - 1 + hits.length) % hits.length); }
    else if (e.key === "Enter") { e.preventDefault(); go(hits[Math.min(active, hits.length - 1)].code); }
  }

  return (
    <div role="search" className="relative w-full" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <SearchIcon className="pointer-events-none absolute start-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-soft" />
      <input
        ref={input} value={q} type="text" autoFocus={autoFocus} inputMode="search" autoComplete="off" spellCheck={false}
        onChange={(e) => { setQ(e.target.value); setActive(0); setOpen(true); }}
        onFocus={() => setOpen(true)} onKeyDown={onKeyDown}
        placeholder={placeholder} aria-label={label} role="combobox" aria-autocomplete="list"
        aria-expanded={shown} aria-controls={`${id}-list`} aria-activedescendant={shown && hits.length ? `${id}-${active}` : undefined}
        className={`peer field border-white ps-11 ${large ? "min-h-15 text-lg" : ""}`}
      />
      <kbd aria-hidden className="pointer-events-none absolute end-3.5 top-1/2 hidden h-7 w-7 -translate-y-1/2 items-center justify-center rounded-md border-[1.5px] border-line-2 font-sans text-sm leading-none text-soft peer-focus:hidden [@media(hover:hover)]:lg:flex">/</kbd>
      {shown && (
        <ul id={`${id}-list`} role="listbox" aria-label={label}
          className="open-down absolute inset-x-0 z-50 mt-1.5 overflow-hidden rounded-lg bg-white py-1.5 text-start shadow-float">
          {hits.length === 0 && <li className="px-4 py-2.5 text-soft">{noResults}</li>}
          {hits.map((c, i) => (
            <li key={c.code} id={`${id}-${i}`} role="option" aria-selected={i === active} data-fam={familyOf(c.code)}
              onPointerMove={() => setActive(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => go(c.code)}
              className={`flex cursor-pointer items-center gap-3 px-4 py-2 ${i === active ? "bg-wash" : ""}`}>
              <span className="notebook h-7 w-5.5 shrink-0 bg-cover" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium leading-snug"><bdi lang="en">{c.en}</bdi></span>
                <span className="block text-sm leading-snug text-soft"><bdi lang="en">{c.code}</bdi>{lang === "ar" ? "، " : ", "}{yearLabel} {c.year}</span>
              </span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
