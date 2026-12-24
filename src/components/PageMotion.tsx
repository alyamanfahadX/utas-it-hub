import { ViewTransition } from "react";
import { pageMotion } from "@/lib/motion";

/** Wraps everything a page.tsx draws, so moving between pages is animated. */
export default function PageMotion({ children }: { children: React.ReactNode }) {
  return <ViewTransition enter={pageMotion} exit={pageMotion} default="none">{children}</ViewTransition>;
}
