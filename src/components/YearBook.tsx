import BlockNumber from "@/components/BlockNumber";

/**
 * A year as the notebook from the logo, with its number where the logo says IT. The spine is on the
 * side reading starts from, and the ribbon slides out from between the pages.
 */
export default function YearBook({ n, order = 0, label, level, className = "" }: {
  n: number; order?: number; label?: string; level?: string; className?: string;
}) {
  return (
    <span className={`@container relative block aspect-[28/30] text-ink ${className}`}>
      <svg viewBox="0 0 28 30" aria-hidden className="absolute inset-0 h-full w-full rtl:-scale-x-100">
        <path fill="#fff" fillRule="evenodd" d="M0 6Q0 0 6 0H25Q28 0 28 3V22H6A2 2 0 0 0 6 26H28V28Q28 30 26 30H6Q0 30 0 24Z" />
      </svg>
      <BlockNumber value={n} className={`absolute ${label ? "start-[15%] top-[13%] h-[40%]" : "inset-x-0 top-[12.5%] mx-auto h-[49%]"}`} />
      {label && <span className="absolute start-[15%] top-[58.5%] whitespace-nowrap text-[8.5cqw] font-bold leading-none sm:text-[7.4cqw]">{label}</span>}
      {level && <span lang="en" className="absolute end-[9%] top-[12.4%] w-min text-end text-[5cqw] leading-[1.35] text-soft max-sm:hidden"><bdi>{level}</bdi></span>}
      <span aria-hidden style={{ "--at": `${200 + order * 90}ms` } as React.CSSProperties}
        className="ribbon-slot absolute end-[12%] top-[79.5%] h-[31%] w-[17%] transition-transform duration-(--change) ease-out group-hover/book:translate-y-[12%] group-focus-visible/book:translate-y-[12%]">
        <span className="ribbon block h-full [--notch:6.2cqw]" />
      </span>
    </span>
  );
}
