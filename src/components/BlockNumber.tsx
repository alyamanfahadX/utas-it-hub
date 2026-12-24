/** Digits built like the "IT" in the logo: 12 by 14 units, strokes 4 wide and about 3 high. */
const digits = [
  "M0 0H12V14H0ZM4 3.2V10.8H8V3.2Z",
  "M1.5 0H8V10.8H12V14H0V10.8H4V3.2H1.5Z",
  "M0 0H12V8.6H4V10.8H12V14H0V5.4H8V3.2H0Z",
  "M0 0H12V14H0V10.8H8V8.6H2V5.4H8V3.2H0Z",
  "M0 0H4V5.4H8V0H12V14H8V8.6H0Z",
  "M0 0H12V3.2H4V5.4H12V14H0V10.8H8V8.6H0Z",
  "M0 0H12V3.2H4V5.4H12V14H0ZM4 8.6V10.8H8V8.6Z",
  "M0 0H12V14H8V3.2H0Z",
  "M0 0H12V14H0ZM4 3.2V5.4H8V3.2ZM4 8.6V10.8H8V8.6Z",
  "M0 0H12V14H0V10.8H8V8.6H0ZM4 3.2V5.4H8V3.2Z",
];

/** A number in the logo's block shapes. Always decorative: say the number in text next to it. */
export default function BlockNumber({ value, className = "" }: { value: number | string; className?: string }) {
  const list = [...String(value)];
  return (
    <svg viewBox={`0 0 ${list.length * 14 - 2} 14`} fill="currentColor" fillRule="evenodd" aria-hidden className={className}>
      {list.map((d, i) => <path key={i} d={digits[Number(d)]} transform={i ? `translate(${i * 14})` : undefined} />)}
    </svg>
  );
}
