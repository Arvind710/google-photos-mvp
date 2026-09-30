/**
 * The app opens in Pinpoint and Ask Photos (PM, P7). Suites written for the
 * app as it is, Today's search in Classic (the query chip, the lamp page,
 * D26's first-screen layout, the consent sheet on first switch-on), open it
 * explicitly: `?v=today&ask=0`, except for a flag the URL already sets.
 */
export function classic(url: string): string {
  const add = [/[?&]ask=/.test(url) ? "" : "ask=0", /[?&]v=/.test(url) ? "" : "v=today"].filter(Boolean);
  if (!add.length) return url;
  return url + (url.includes("?") ? "&" : "?") + add.join("&");
}
