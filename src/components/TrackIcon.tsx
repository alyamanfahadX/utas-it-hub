import { BookIcon, BrainIcon, CodeIcon, DatabaseIcon, NetworkIcon, ShieldIcon } from "@/components/icons";
import type { TrackIcon as Name } from "@/lib/catalog";

const map = { book: BookIcon, code: CodeIcon, database: DatabaseIcon, shield: ShieldIcon, brain: BrainIcon, network: NetworkIcon };

export default function TrackIcon({ name, size = "md" }: { name: Name; color?: string; size?: "md" | "lg" }) {
  const Icon = map[name];
  const box = size === "lg" ? "h-12 w-12 rounded-xl" : "h-8 w-8 rounded-lg";
  return (
    <span className={`inline-flex ${box} shrink-0 items-center justify-center bg-brand-50 text-brand-700`}>
      <Icon className={size === "lg" ? "h-6 w-6" : "h-4 w-4"} />
    </span>
  );
}
