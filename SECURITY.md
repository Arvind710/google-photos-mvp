# Security Policy

## Reporting a vulnerability

Please do **not** open a public issue. Use **Security → Report a vulnerability** on this repository, with a description, steps to reproduce and the likely impact. I'll acknowledge within 48 hours.

## Secrets

None is ever committed; production secrets live in Vercel's environment settings, and every build runs a key-leak scan.

| Secret | Used by | Purpose |
|---|---|---|
| `OPENAI_API_KEY` | `/api/parse` (server only) | The AI parser. Without it, search still works on the local parser |
| `LOG_WEBHOOK_URL` | Test sessions | Sends anonymous task results to the study's Google Sheet |
| `PIXABAY_API_KEY` | Local only | Rebuilding the photo library |

## The AI on a public URL

- The browser sends only the typed text (at most 200 characters); the vocabulary and prompt stay on the server.
- Rate limited to 60 requests a minute, with a kill switch; on timeout, error or invalid output the AI's answer is dropped and the local reading is used.
- The model has no tools or data access. Its output must match a fixed schema, and code drops any detail the person didn't type.

## Personal data

Testers are identified by a number, not a name. The photo library is stock photos and fictional documents.
