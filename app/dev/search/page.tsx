import type { Metadata } from "next";
import { DevSearch } from "./DevSearch";

/** TEMPORARY (P2 → replaced by the real Pinpoint UI at P4). Not linked from anywhere. */
export const metadata: Metadata = { title: "Engine (dev)" };

export default function Page() {
  return <DevSearch />;
}
