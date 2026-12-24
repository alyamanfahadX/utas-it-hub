"use client";
import Link from "next/link";
import { useState, type ComponentProps } from "react";

/** A link that loads its page once someone reaches for it, so a map of forty courses doesn't load forty pages. */
export default function IntentLink(props: Omit<ComponentProps<typeof Link>, "prefetch" | "onPointerEnter" | "onFocus">) {
  const [near, setNear] = useState(false);
  return <Link {...props} prefetch={near} onPointerEnter={() => setNear(true)} onFocus={() => setNear(true)} />;
}
