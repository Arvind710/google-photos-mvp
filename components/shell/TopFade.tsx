/** The white fade behind the status bar that scrolled content passes under (capture §3, 20a/21a). */
export function TopFade() {
  return <div aria-hidden="true" className="pointer-events-none fixed inset-x-0 top-0 z-30 bg-gradient-to-b from-surface from-60% to-transparent" style={{ height: "calc(var(--safe-top) + 12px)" }} />;
}
