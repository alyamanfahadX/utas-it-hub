"use client";
import { useEffect } from "react";
import { trackUsage, trackVisit, type UsageEvent } from "@/lib/usage";

/** Counts the visit, or a page being opened, for the team's statistics. Draws nothing. */
export default function TrackUsage({ event, item }: { event?: UsageEvent; item?: string }) {
  useEffect(() => { if (event && item) trackUsage(event, item); else trackVisit(); }, [event, item]);
  return null;
}
