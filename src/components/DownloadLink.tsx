"use client";
import { trackUsage } from "@/lib/usage";

/** A link that downloads a published file, and counts it for the team's statistics. */
export default function DownloadLink({ id, ...props }: { id: string } & Omit<React.ComponentProps<"a">, "id">) {
  return <a {...props} onClick={() => trackUsage("file_download", id)} />;
}
