"use client";
import { useSearchParams } from "next/navigation";
import { useState } from "react";
import ContributeForm, { type CourseOption } from "@/components/ContributeForm";
import QuizBuilder from "@/components/QuizBuilder";
import { CheckIcon, UploadIcon } from "@/components/icons";
import type { Dict } from "@/lib/i18n";

export default function ContributeTabs({ t, courses }: { t: Dict; courses: CourseOption[] }) {
  const params = useSearchParams();
  const [tab, setTab] = useState<"file" | "quiz">(params.get("type") === "quiz" ? "quiz" : "file");
  const btn = (active: boolean) =>
    `flex flex-1 items-center justify-center gap-2 rounded-xl px-4 py-3 font-semibold transition ${active ? "bg-white text-brand-700 shadow" : "text-slate-500 hover:text-slate-700"}`;
  return (
    <div className="space-y-4">
      <div className="card flex gap-1 bg-slate-100 p-1.5">
        <button type="button" onClick={() => setTab("file")} className={btn(tab === "file")}><UploadIcon className="h-5 w-5" />{t.contributeFile}</button>
        <button type="button" onClick={() => setTab("quiz")} className={btn(tab === "quiz")}><CheckIcon className="h-5 w-5" />{t.contributeQuiz}</button>
      </div>
      {tab === "file" ? (
        <ContributeForm t={t} courses={courses} />
      ) : (
        <QuizBuilder t={t} courses={courses} defaultCourse={params.get("course") ?? undefined} mode="student" />
      )}
    </div>
  );
}
