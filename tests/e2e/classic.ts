/**
 * The app opens in Ask Photos (PM, P7). Suites written for Classic search
 * (the query chip, the lamp page, D26's first-screen layout, the consent sheet
 * on first switch-on) open it explicitly: `?ask=0`, unless the URL sets `ask`.
 */
export function classic(url: string): string {
  if (/[?&]ask=/.test(url)) return url;
  return url + (url.includes("?") ? "&" : "?") + "ask=0";
}
