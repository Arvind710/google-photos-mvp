"use client";

import { useEffect, useMemo, useState } from "react";
import targetsJson from "@/evals/targets.json";
import { attemptsCsv, counts, loadSessions, pct, secs, summary, summaryCsv, VERSION, type Loaded, type Ratio, type Stat, type Summary, type Targets } from "@/lib/dashboard/metrics";
import type { Condition } from "@/lib/task/schedule";

/**
 * /dashboard (spec §14.3, architecture §13): drop session files, read the
 * study. Everything is computed in the browser from the raw events; nothing is
 * uploaded or stored. Counts come first ("5/6"), n is on every cell, and an
 * empty cell says "—", never 0% (evals §9, edgecase §13).
 */
const TARGETS = targetsJson.targets as Targets;

/** The real study (30 Sep – 4 Oct 2026), shown until someone drops their own files. Copies in public/study/:
 *  testers renumbered 1–3 by start time (all three opened ?p=1) and the browser user-agent removed. */
const STUDY = ["session-p1.json", "session-p2.json", "session-p3.json"];
const SHEET = "https://docs.google.com/spreadsheets/d/1yyQLJDbgP0ApOTcgZnC_pIGdRUxnm11RINVsCIqMTss/edit?gid=1750438334#gid=1750438334";

export function Dashboard() {
  const [files, setFiles] = useState<{ name: string; text: string }[]>([]);
  const [over, setOver] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [study, setStudy] = useState(true);

  useEffect(() => {
    let live = true;
    Promise.all(STUDY.map(async (name) => ({ name, text: await (await fetch(`/study/${name}`)).text() })))
      .then((read) => { if (live) setFiles((prev) => (prev.length ? prev : read)); })
      .catch(() => { if (live) setStudy(false); });
    return () => { live = false; };
  }, []);
  const loaded: Loaded = useMemo(() => loadSessions(files), [files]);
  const s = useMemo(() => summary(loaded.sessions, TARGETS), [loaded]);

  const add = async (list: FileList | null) => {
    if (!list) return;
    const read = await Promise.all([...list].map(async (f) => ({ name: f.name, text: await f.text() })));
    // The first drop replaces the bundled study; later drops add to what is there.
    setFiles((prev) => (study ? read : [...prev, ...read]));
    setStudy(false);
  };

  /** Sheets has no import-by-link without a Google sign-in, so: copy tab-separated text, open a blank sheet, paste. */
  const copyForSheets = async (label: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(label);
      window.open("https://sheets.new", "_blank", "noopener");
    } catch {
      setCopied("Copy blocked by the browser. Use the CSV export, then File > Import in Sheets.");
    }
  };

  return (
    <main className="min-h-screen bg-[var(--settings-bg)] px-[32px] py-[28px] text-text-primary" data-testid="dashboard">
      <div className="mx-auto max-w-[1200px]">
        <header className="flex flex-wrap items-start justify-between gap-[16px]">
          <div>
            <p className="text-[13px] font-medium uppercase tracking-[0.08em] text-text-secondary">A/B usability test</p>
            <h1 className="text-[30px] leading-tight">Does Pinpoint help people find a half-remembered photo?</h1>
            <p className="mt-[4px] text-[15px] text-text-secondary">Today&apos;s Google Photos search (A) against search with Pinpoint (B).</p>
            <p className="mt-[6px] text-[14px]">
              <a href="/test?demo=1" target="_blank" rel="noopener noreferrer" data-testid="try-test" className="font-medium text-primary underline underline-offset-2">
                Try the test yourself →
              </a>{" "}
              <span className="text-text-secondary">about 15 min, nothing is saved</span>
              <span className="text-text-secondary"> · </span>
              <a href="https://assets.nextleap.app/submissions/NL_GooglePhotos-1629d91c-b03e-44e0-b9c8-35b2ad4e292d.pdf" target="_blank" rel="noopener noreferrer" data-testid="case-study" className="font-medium text-primary underline underline-offset-2">
                Read the Google Photos case study ↗
              </a>
            </p>
          </div>
          <div className="flex flex-wrap gap-[8px]">
            <Button disabled={!loaded.sessions.length} onClick={() => save("pinpoint_attempts.csv", attemptsCsv(loaded.sessions))} testId="export-attempts">
              Download data (CSV)
            </Button>
            {!study && <><Button disabled={!loaded.sessions.length} onClick={() => void copyForSheets("Attempts copied. Paste into the new sheet (Cmd/Ctrl+V in cell A1).", attemptsCsv(loaded.sessions, "\t"))} testId="sheets-attempts">
              Attempts to Sheets
            </Button>
            <Button disabled={!loaded.sessions.length} onClick={() => void copyForSheets("Summary copied. Paste into the new sheet (Cmd/Ctrl+V in cell A1).", summaryCsv(s, "\t"))} testId="sheets-summary">
              Summary to Sheets
            </Button></>}
          </div>
          {copied && (
            <p className="w-full text-right text-[14px] text-text-secondary" role="status" data-testid="sheets-status">
              {copied}
            </p>
          )}
        </header>


        {(loaded.errors.length > 0 || s.flags.length > 0) && (
          <Panel title="Check these">
            <ul className="space-y-[4px] text-[15px]" data-testid="dashboard-flags">
              {loaded.errors.map((e) => (
                <li key={e.file}>
                  Skipped <b>{e.file}</b>: {e.reason}
                </li>
              ))}
              {s.flags.map((f) => (
                <li key={f.session + f.flag}>
                  Session {f.session}: {f.flag}
                </li>
              ))}
            </ul>
          </Panel>
        )}

        {loaded.sessions.length > 0 && <Report s={s} sessions={loaded.sessions} />}
        {study && loaded.sessions.length > 0 && (
          <p className="mt-[28px] rounded-[16px] bg-tonal px-[18px] py-[14px] text-[15px]" data-testid="study-note">
            Each tester did 3 tasks with today&apos;s search and 3 with Pinpoint, so every task has results for one version only. <a className="text-primary underline" href={SHEET} target="_blank" rel="noopener noreferrer">Open the results sheet</a>.
          </p>
        )}

        <label
          onDragOver={(e) => {
            e.preventDefault();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            setOver(false);
            void add(e.dataTransfer.files);
          }}
          className={`mt-[20px] flex cursor-pointer flex-col items-center justify-center rounded-[20px] border-2 border-dashed px-[20px] py-[26px] text-center ${over ? "border-primary bg-tonal" : "border-[var(--hint-border)] bg-surface"}`}
        >
          <span className="text-[17px]">{study ? "Drop your own session files here to replace the study, or click to choose" : "Drop session files here, or click to choose"}</span>
          <span className="text-[14px] text-text-secondary">
            {files.length} file{files.length === 1 ? "" : "s"} read · {loaded.sessions.length} session{loaded.sessions.length === 1 ? "" : "s"}
          </span>
          <input type="file" multiple accept=".json,application/json" className="sr-only" onChange={(e) => void add(e.target.files)} data-testid="dashboard-files" />
        </label>
      </div>
    </main>
  );
}

function Report({ s, sessions }: { s: Summary; sessions: Loaded["sessions"] }) {
  const { A, B } = s.core;
  return (
    <>
      <Overview s={s} />

      <Panel title="Success criteria, set before the first tester" details>
        <p className="mb-[8px] text-[13px] text-text-secondary">Targets fixed {targetsJson.fixed} (evals/targets.json). First-search success = the photo visible on the first results screen; rank ≤ 24 shown beside it.</p>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[15px]" data-testid="targets">
          <thead>
            <tr className="text-left text-text-secondary">
              <th className="py-[6px] pr-[12px] font-normal">Criterion</th>
              <th className="pr-[12px] font-normal">Target</th>
              <th className="pr-[12px] font-normal">Result</th>
              <th className="font-normal">Met?</th>
            </tr>
          </thead>
          <tbody>
            {s.targets.map((t) => (
              <tr key={t.criterion} className="border-t border-divider/60 align-top">
                <td className="py-[8px] pr-[12px]">{t.criterion}</td>
                <td className="pr-[12px] text-text-secondary">{t.target}</td>
                <td className="pr-[12px]">{t.result}</td>
                <td className={t.met === null ? "text-text-secondary" : t.met ? "text-[var(--met)]" : "text-[var(--not-met)]"} data-met={t.met === null ? "none" : String(t.met)}>
                  {t.met === null ? "Not measured (no data for one version)" : t.met ? "✓ met" : "✗ not met"}
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
        <p className="mt-[8px] text-[13px] text-text-secondary">With 3–6 testers these are directional: read the counts.</p>
      </Panel>

      <Panel title={`All measures, both versions · ${s.sessions} tester${s.sessions === 1 ? "" : "s"}`} details>
        <div className="grid grid-cols-2 gap-[12px] lg:grid-cols-4" data-testid="summary-cards">
          <Card label="First-search success (first screen)" a={ratio(A.firstScreen)} b={ratio(B.firstScreen)} />
          <Card label="First-search success (rank ≤ 24)" a={ratio(A.rank24)} b={ratio(B.rank24)} />
          <Card label="Found within 3 minutes" a={ratio(A.found)} b={ratio(B.found)} />
          <Card label="Median time to find" a={stat(A.medianTimeMs, secs)} b={stat(B.medianTimeMs, secs)} />
          <Card label="Median time to first results" a={stat(A.medianFirstResultsMs, secs)} b={stat(B.medianFirstResultsMs, secs)} />
          <Card label="Result screens per task" a={stat(A.meanResultScreens, (v) => v?.toFixed(1) ?? "—")} b={stat(B.meanResultScreens, (v) => v?.toFixed(1) ?? "—")} />
          <Card label="Wrong picks" a={`${A.wrongPicks} (n = ${A.attempts})`} b={`${B.wrongPicks} (n = ${B.attempts})`} />
          <Card label="Ease (SEQ, 1–7)" a={stat(A.seq, (v) => v?.toFixed(1) ?? "—")} b={stat(B.seq, (v) => v?.toFixed(1) ?? "—")} />
        </div>
        <div className="mt-[18px] grid gap-[18px] md:grid-cols-2">
          <Bars title="First-search success (first screen)" a={A.firstScreen.share} b={B.firstScreen.share} max={1} label={(v) => `${Math.round(v * 100)}%`} sub={[counts(A.firstScreen), counts(B.firstScreen)]} />
          <Bars title="Median time to find" a={A.medianTimeMs.value} b={B.medianTimeMs.value} max={Math.max(A.medianTimeMs.value ?? 0, B.medianTimeMs.value ?? 0, 1)} label={(v) => `${(v / 1000).toFixed(1)} s`} sub={[`n = ${A.medianTimeMs.n}`, `n = ${B.medianTimeMs.n}`]} />
        </div>
      </Panel>

      <Panel title="How testers used Pinpoint's helpers" details>
        <div className="grid grid-cols-2 gap-[12px] lg:grid-cols-4" data-testid="diagnostics">
          <Single label="Hint use (too-broad attempts with a hint or More add)" value={ratio(B.hintUse)} />
          <Single label="Maybe use (attempts with a change to maybe)" value={ratio(B.maybeUse)} />
          <Single label="Rescue acceptance (actions ÷ shown)" value={ratio(B.rescue)} />
          <Single label="Check use (used ÷ shown)" value={ratio(B.check)} />
        </div>
      </Panel>

      <Panel title="Results by task" details>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[14px]" data-testid="task-table">
          <thead>
            <tr className="text-left text-text-secondary">
              <th className="py-[6px] font-normal">Task</th>
              <th className="font-normal">Version</th>
              <th className="font-normal">First-screen success</th>
              <th className="font-normal">Rank ≤ 24</th>
              <th className="font-normal">Found</th>
              <th className="font-normal">Median time</th>
              <th className="font-normal">Wrong picks</th>
            </tr>
          </thead>
          <tbody>
            {s.tasks.filter(({ s: t }) => t.attempts > 0).map(({ taskId, condition, s: t }) => (
              <tr key={taskId + condition} className="border-t border-divider/60" data-task={`${taskId}${condition}`}>
                <td className="py-[6px]">{taskId === "C1" ? "C1 (control)" : taskId}</td>
                <td>{VERSION[condition]}</td>
                <td>{ratio(t.firstScreen)}</td>
                <td>{ratio(t.rank24)}</td>
                <td>{ratio(t.found)}</td>
                <td>{stat(t.medianTimeMs, secs)}</td>
                <td>{t.attempts ? t.wrongPicks : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Panel>

      <Panel title="Results by tester" details>
        <div className="overflow-x-auto"><table className="w-full min-w-[760px] text-[14px]" data-testid="participant-table">
          <thead>
            <tr className="text-left text-text-secondary">
              <th className="py-[6px] font-normal">Participant</th>
              <th className="font-normal">Group</th>
              <th className="font-normal">First screen · Today&apos;s</th>
              <th className="font-normal">First screen · Pinpoint</th>
              <th className="font-normal">Found · Today&apos;s</th>
              <th className="font-normal">Found · Pinpoint</th>
              <th className="font-normal">SEQ A / B</th>
              <th className="font-normal">Prefers</th>
              <th className="font-normal">Flags</th>
            </tr>
          </thead>
          <tbody>
            {s.participants.map((p) => (
              <tr key={p.session} className="border-t border-divider/60 align-top">
                <td className="py-[6px]">{p.participant}</td>
                <td>{p.group}</td>
                <td>{counts(p.firstScreen.A)}</td>
                <td>{counts(p.firstScreen.B)}</td>
                <td>{counts(p.found.A)}</td>
                <td>{counts(p.found.B)}</td>
                <td>
                  {p.seq.A ?? "—"} / {p.seq.B ?? "—"}
                </td>
                <td>{p.preference === null ? "—" : p.preference === "none" ? "No preference" : VERSION[p.preference]}</td>
                <td className="text-text-secondary">{p.flags.join("; ")}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Panel>

      <Panel title={`Every attempt · ${sessions.reduce((n, x) => n + x.attempts.length, 0)} entries`} details>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-[14px]" data-testid="attempts-table">
            <thead>
              <tr className="text-left text-text-secondary">
                <th className="py-[6px] font-normal">Tester</th>
                <th className="font-normal">Task</th>
                <th className="font-normal">Version</th>
                <th className="font-normal">First query</th>
                <th className="font-normal">On first screen</th>
                <th className="font-normal">Outcome</th>
                <th className="font-normal">Time</th>
                <th className="font-normal">Wrong picks</th>
              </tr>
            </thead>
            <tbody>
              {sessions.flatMap((x) => x.attempts).map((a, i) => (
                <tr key={a.session + a.taskId + i} className="border-t border-divider/60">
                  <td className="py-[5px]">P{a.participant}</td>
                  <td>{a.taskId === "C1" ? "C1 (control)" : a.taskId}</td>
                  <td>{VERSION[a.condition]}</td>
                  <td>{a.firstQuery === null ? <span className="text-text-secondary">no search</span> : `“${a.firstQuery}”`}</td>
                  <td>{a.firstScreenSuccess ? "✓" : "✗"}</td>
                  <td>{{ found: "Found", gave_up: "Gave up", timeout: "Timed out" }[a.outcome]}</td>
                  <td>{(a.timeMs / 1000).toFixed(1)} s</td>
                  <td>{a.wrongPicks}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Panel>

      <Panel title="Every first search typed" details>
        <div className="overflow-x-auto"><table className="w-full min-w-[640px] text-[14px]" data-testid="first-queries">
          <tbody>
            {s.firstQueries.map((q, i) => (
              <tr key={i} className="border-t border-divider/60">
                <td className="py-[5px] pr-[12px]">{q.taskId}</td>
                <td className="pr-[12px]">{VERSION[q.condition]}</td>
                <td className="pr-[12px]">P{q.participant}</td>
                <td className="pr-[12px]">{q.query === null ? <span className="text-text-secondary">no search before the end</span> : `“${q.query}”`}</td>
                <td className="pr-[12px] text-text-secondary">{q.condition === "B" && q.chips ? `→ ${q.chips}` : ""}</td>
                <td>{q.firstScreenSuccess ? "✓ on the first screen" : "✗"}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      </Panel>
    </>
  );
}

// ---- Pieces ------------------------------------------------------------------------------------------

const ratio = (r: Ratio) => (r.n ? `${counts(r)} · ${pct(r)}` : "— (n = 0)");
const stat = (x: Stat, f: (v: number | null) => string) => (x.n ? `${f(x.value)} (n = ${x.n})` : "— (n = 0)");

function Panel({ title, children, details }: { title: string; children: React.ReactNode; details?: boolean }) {
  if (details)
    return (
      <details className="group mt-[12px] rounded-[16px] bg-surface px-[20px] py-[14px]">
        <summary className="flex cursor-pointer list-none items-center justify-between text-[17px] font-medium [&::-webkit-details-marker]:hidden">
          {title}
          <span className="text-[14px] text-text-secondary group-open:hidden">Show</span>
          <span className="hidden text-[14px] text-text-secondary group-open:inline">Hide</span>
        </summary>
        <div className="mt-[14px]">{children}</div>
      </details>
    );
  return (
    <section className="mt-[20px] rounded-[20px] bg-surface p-[20px]">
      <h2 className="mb-[12px] text-[20px]">{title}</h2>
      {children}
    </section>
  );
}

/** The plain-English summary anyone can read: one sentence, four results, how the test worked. Counts, never percentages. */
const of = (r: Ratio) => (r.n ? `${r.k} of ${r.n}` : "—");

function Overview({ s }: { s: Summary }) {
  const { A, B } = s.core;
  const extra = A.medianFirstResultsMs.value !== null && B.medianFirstResultsMs.value !== null ? (B.medianFirstResultsMs.value - A.medianFirstResultsMs.value) / 1000 : null;
  const tiles: { label: string; a: string; b: string; note: string }[] = [
    { label: "Found on the first search", a: of(A.firstScreen), b: of(B.firstScreen), note: "The photo showed up on the first screen of results." },
    { label: "Found within 3 minutes", a: of(A.found), b: of(B.found), note: "Found at all, before the time ran out." },
    { label: "Preferred", a: `${s.preference.A} of ${s.preference.n}`, b: `${s.preference.B} of ${s.preference.n}`, note: "Asked at the end: which search would you rather use?" },
    { label: "Wait before results", a: secs(A.medianFirstResultsMs.value), b: secs(B.medianFirstResultsMs.value), note: extra === null ? "" : `Pinpoint adds ${extra.toFixed(1)} s while it suggests details (limit set in advance: +10 s).` },
  ];
  return (
    <section className="mt-[20px] rounded-[20px] bg-surface p-[24px]" data-testid="overview">
      <p className="text-[22px] leading-snug">
        With Pinpoint, testers found the photo on their first search <b>{of(B.firstScreen)}</b> times, against{" "}
        <b>{of(A.firstScreen)}</b> with today&apos;s search.
      </p>
      <div className="mt-[18px] grid gap-[12px] sm:grid-cols-2 lg:grid-cols-4">
        {tiles.map((t) => (
          <div key={t.label} className="rounded-[16px] bg-[var(--settings-bg)] p-[16px]">
            <p className="text-[14px] text-text-secondary">{t.label}</p>
            <div className="mt-[8px] flex items-baseline justify-between gap-[8px]">
              <span className="text-[15px] text-text-secondary">Today&apos;s <b className="text-[20px] text-text-primary">{t.a}</b></span>
              <span className="text-[15px] text-primary">Pinpoint <b className="text-[20px]">{t.b}</b></span>
            </div>
            {t.note && <p className="mt-[8px] text-[13px] text-text-secondary">{t.note}</p>}
          </div>
        ))}
      </div>
      <p className="mt-[16px] text-[14px] text-text-secondary">
        How it worked: {s.sessions} testers each searched for 6 photos in the same sample library, 3 with today&apos;s search and 3 with Pinpoint. With
        this few testers, read the results as a direction, not proof. The sections below have every number behind them.
      </p>
    </section>
  );
}

function Card({ label, a, b }: { label: string; a: string; b: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--settings-bg)] p-[14px]">
      <p className="text-[14px] text-text-secondary">{label}</p>
      <p className="mt-[6px] text-[15px]">
        <span className="text-text-secondary">Today&apos;s </span>
        {a}
      </p>
      <p className="text-[15px]">
        <span className="text-primary">Pinpoint </span>
        {b}
      </p>
    </div>
  );
}

function Single({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-[16px] bg-[var(--settings-bg)] p-[14px]">
      <p className="text-[14px] text-text-secondary">{label}</p>
      <p className="mt-[6px] text-[18px]">{value}</p>
    </div>
  );
}

/** A vs B, values written on the bars, B hatched as well as coloured (readable in greyscale). */
function Bars({ title, a, b, max, label, sub }: { title: string; a: number | null; b: number | null; max: number; label: (v: number) => string; sub: [string, string] }) {
  const W = 420;
  const bar = (v: number | null) => (v === null ? 0 : Math.max(2, (v / max) * (W - 250))); // room for the value and n
  const rows: [Condition, number | null, string][] = [["A", a, sub[0]], ["B", b, sub[1]]];
  return (
    <figure>
      <figcaption className="mb-[6px] text-[15px]">{title}</figcaption>
      <svg viewBox={`0 0 ${W} 96`} width="100%" role="img" aria-label={`${title}: Today's search ${a === null ? "no data" : label(a)}, Pinpoint ${b === null ? "no data" : label(b)}`}>
        <defs>
          <pattern id={`hatch-${title.length}`} width="8" height="8" patternUnits="userSpaceOnUse" patternTransform="rotate(45)">
            <rect width="8" height="8" fill="var(--chart-b)" />
            <line x1="0" y1="0" x2="0" y2="8" stroke="var(--surface)" strokeWidth="3" />
          </pattern>
        </defs>
        {rows.map(([c, v, n], i) => (
          <g key={c} transform={`translate(0 ${i * 46})`}>
            <text x="0" y="24" fontSize="14" fill="var(--text-primary)">
              {c === "A" ? "Today's" : "Pinpoint"}
            </text>
            <rect x="80" y="6" width={bar(v)} height="28" rx="4" fill={c === "A" ? "var(--chart-a)" : `url(#hatch-${title.length})`} />
            <text x={86 + bar(v)} y="25" fontSize="14" fill="var(--text-primary)">
              {v === null ? "— " : `${label(v)} `}
              <tspan fill="var(--text-secondary)">({n})</tspan>
            </text>
          </g>
        ))}
      </svg>
    </figure>
  );
}

function Button({ children, onClick, disabled, testId }: { children: React.ReactNode; onClick: () => void; disabled?: boolean; testId?: string }) {
  return (
    <button type="button" onClick={onClick} disabled={disabled} data-testid={testId} className={`h-[34px] rounded-full px-[14px] text-[13px] ${disabled ? "bg-tile-neutral text-text-secondary" : "bg-primary text-on-primary"}`}>
      {children}
    </button>
  );
}

function save(name: string, text: string) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}
