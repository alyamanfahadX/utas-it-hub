import { BookIcon, BrainIcon, CodeIcon, DatabaseIcon, NetworkIcon, ShieldIcon } from "@/components/icons";
import type { TrackIcon as Name } from "@/lib/catalog";

const map = { book: BookIcon, code: CodeIcon, database: DatabaseIcon, shield: ShieldIcon, brain: BrainIcon, network: NetworkIcon };

export default function TrackIcon({ name, color, size = "md" }: { name: Name; color: string; size?: "md" | "lg" }) {
  const Icon = map[name];
  const box = size === "lg" ? "h-14 w-14 rounded-2xl" : "h-11 w-11 rounded-xl";
  return (
    <span className={`inline-flex ${box} shrink-0 items-center justify-center bg-gradient-to-br ${color} text-white shadow-lg shadow-slate-900/10`}>
      <Icon className={size === "lg" ? "h-7 w-7" : "h-5 w-5"} />
    </span>
  );
}
