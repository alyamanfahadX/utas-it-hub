import type { CSSProperties } from "react";

/** Something finished: the logo's navy notebook at card size, closed on its ribbon. */
export default function DoneBook({ ribbon = true, children }: { ribbon?: boolean; children: React.ReactNode }) {
  return (
    <div className="on-dark relative" style={{ "--fam": "var(--color-ink)" } as CSSProperties}>
      <div className="big-book"><div className="px-6 pb-9 pt-7 sm:px-10 sm:pb-10 sm:pt-9">{children}</div></div>
      {ribbon && (
        <span aria-hidden className="ribbon-slot absolute end-7 top-[calc(100%-var(--spine)*0.72)] h-20 w-11 sm:end-12 sm:h-28 sm:w-15">
          <span className="ribbon block h-full [--notch:12px] sm:[--notch:16px]" />
        </span>
      )}
    </div>
  );
}
