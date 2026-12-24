/** Closes a page that ends on the desk, with a line above the footer. Paper has its own edge, so a page that ends on it goes without. */
export default function DeskEnd() {
  return <div aria-hidden className="mt-20 border-t border-ink-3" />;
}
