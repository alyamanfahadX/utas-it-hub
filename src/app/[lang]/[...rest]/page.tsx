import { notFound } from "next/navigation";

/** Any address no other page answers: show the site's own not-found page instead of the framework's. */
export default function Missing() {
  notFound();
}
