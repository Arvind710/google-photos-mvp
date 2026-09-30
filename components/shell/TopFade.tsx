/**
 * The fade behind the status bar that scrolled content passes under (capture §3, 20a/21a).
 * `ground` matches the page: white on the Photos and Collections tabs, the settings grey on settings pages.
 */
export function TopFade({ ground = "surface" }: { ground?: "surface" | "settings" }) {
  const from = ground === "settings" ? "from-[var(--settings-bg)]" : "from-surface";
  return <div aria-hidden="true" className={`pointer-events-none fixed inset-x-0 top-0 z-30 bg-gradient-to-b ${from} from-60% to-transparent`} style={{ height: "calc(var(--safe-top) + 12px)" }} />;
}
