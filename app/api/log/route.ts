/**
 * POST /api/log — forwards a test session to the Google Sheet webhook
 * (spec §13.3, architecture §12.5, D12: sent at each block end and at the end).
 *
 * Always answers 200, whether or not LOG_WEBHOOK_URL is set and whether or not
 * the webhook answers in time: the tester's phone never waits on it and never
 * sees a failure (edgecase §12). The download on the thank-you screen is the
 * backup channel.
 */
export const runtime = "nodejs";

const TIMEOUT_MS = 8000;
const MAX_BYTES = 1_000_000;

export async function POST(request: Request) {
  const ok = (forwarded: boolean) => Response.json({ ok: true, forwarded }, { headers: { "cache-control": "no-store" } });
  const url = process.env.LOG_WEBHOOK_URL;
  const body = await request.text().catch(() => "");
  if (!url || !body || body.length > MAX_BYTES) return ok(false);
  let session: { meta?: { participant?: unknown; startedAt?: unknown }; events?: unknown };
  try {
    session = JSON.parse(body);
  } catch {
    return ok(false);
  }
  if (typeof session.meta?.participant !== "number" || typeof session.meta?.startedAt !== "string" || !Array.isArray(session.events)) return ok(false);
  try {
    // Apps Script answers a POST with a redirect to its result; follow it.
    const r = await fetch(url, { method: "POST", headers: { "content-type": "text/plain;charset=utf-8" }, body, redirect: "follow", signal: AbortSignal.timeout(TIMEOUT_MS) });
    return ok(r.ok);
  } catch {
    return ok(false);
  }
}
