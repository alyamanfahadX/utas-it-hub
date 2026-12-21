/** The mark is a closed notebook with its name label. */
export function LogoMark({ className = "h-9 w-8" }: { className?: string }) {
  return (
    <svg viewBox="0 0 32 36" className={className} aria-hidden>
      <path d="M2 2h22a6 6 0 0 1 6 6v20a6 6 0 0 1-6 6H2z" fill="#2b4fb0" />
      <path d="M2 2h5v32H2z" fill="#171c46" />
      <rect x="11" y="9" width="14" height="11" rx="1.5" fill="#fff" />
      <path d="M13.5 13h9M13.5 16.5h6" stroke="#171c46" strokeWidth="1.6" strokeLinecap="round" />
    </svg>
  );
}
