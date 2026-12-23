import type { SVGProps } from "react";

type P = SVGProps<SVGSVGElement>;
const base = (props: P) => ({
  width: 24, height: 24, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
  strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true, ...props,
});

export const SearchIcon = (p: P) => (<svg {...base(p)}><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>);
export const DownloadIcon = (p: P) => (<svg {...base(p)}><path d="M12 4v12m0 0-4-4m4 4 4-4" /><path d="M4 19h16" /></svg>);
export const UploadIcon = (p: P) => (<svg {...base(p)}><path d="M12 16V4m0 0L8 8m4-4 4 4" /><path d="M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3" /></svg>);
export const CheckIcon = (p: P) => (<svg {...base(p)}><path d="m5 12 5 5L20 7" /></svg>);
export const CrossIcon = (p: P) => (<svg {...base(p)}><path d="M6 6l12 12M18 6 6 18" /></svg>);
export const ArrowUpIcon = (p: P) => (<svg {...base(p)}><path d="M12 19V5m0 0-6 6m6-6 6 6" /></svg>);
export const ArrowDownIcon = (p: P) => (<svg {...base(p)}><path d="M12 5v14m0 0-6-6m6 6 6-6" /></svg>);
