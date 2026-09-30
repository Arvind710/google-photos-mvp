/**
 * Counterbalancing (spec §12.2): which version and which tasks each
 * participant gets, in which order. Pure and clock-free (edgecase E7; the
 * static check scans this file), so participant 7's session is the same on
 * every device, every time.
 *
 *   g = p mod 4   Block 1                 Block 2
 *   1             Today's search · Set X  Pinpoint · Set Y
 *   2             Pinpoint · Set X        Today's search · Set Y
 *   3             Today's search · Set Y  Pinpoint · Set X
 *   0             Pinpoint · Set Y        Today's search · Set X
 *
 * Within a set the order rotates by p mod 3. P0 (practice) opens Block 1 in
 * Block 1's version; C1 (control) closes Block 2 in Block 2's version.
 * Participants only ever see "Version 1" and "Version 2" (criterion 12).
 */
import { SEED } from "../engine/constants";
import { hashString, randInt, seededRandom } from "../seeded";

export type Condition = "A" | "B"; // A = Today's search, B = Pinpoint (spec glossary)
export type TaskId = "P0" | "T1" | "T2" | "T3" | "T4" | "T5" | "T6" | "C1";

export const SET_X: TaskId[] = ["T1", "T2", "T5"];
export const SET_Y: TaskId[] = ["T3", "T4", "T6"];

export type Block = { block: 1 | 2; condition: Condition; set: "X" | "Y"; tasks: TaskId[] };
export type Schedule = { participant: number; group: 0 | 1 | 2 | 3; blocks: [Block, Block] };

export const isParticipant = (p: number) => Number.isInteger(p) && p >= 1 && p <= 99;

const rotate = <T,>(list: T[], k: number) => [...list.slice(k), ...list.slice(0, k)];

export function schedule(p: number): Schedule {
  if (!isParticipant(p)) throw new Error(`participant must be 1–99, got ${p}`);
  const group = (p % 4) as Schedule["group"];
  const plan: Record<Schedule["group"], [[Condition, "X" | "Y"], [Condition, "X" | "Y"]]> = {
    1: [["A", "X"], ["B", "Y"]],
    2: [["B", "X"], ["A", "Y"]],
    3: [["A", "Y"], ["B", "X"]],
    0: [["B", "Y"], ["A", "X"]],
  };
  const [[c1, s1], [c2, s2]] = plan[group];
  const tasksOf = (s: "X" | "Y") => rotate(s === "X" ? SET_X : SET_Y, p % 3);
  return {
    participant: p,
    group,
    blocks: [
      { block: 1, condition: c1, set: s1, tasks: ["P0", ...tasksOf(s1)] },
      { block: 2, condition: c2, set: s2, tasks: [...tasksOf(s2), "C1"] },
    ],
  };
}

/** The three two-digit additions of the distraction step (spec §12.3), seeded per participant and task. */
export function additions(p: number, taskId: TaskId): [number, number][] {
  const rand = seededRandom(hashString(`${SEED}:${p}:${taskId}`));
  return [0, 1, 2].map(() => [randInt(rand, 10, 99), randInt(rand, 10, 99)]);
}
