import type { Metadata } from "next";
import { Dashboard } from "@/components/dashboard/Dashboard";

export const metadata: Metadata = { title: "Pinpoint · test results" };

/** The PM's results view (spec §14.3): session files in, metrics out. Nothing is stored or sent. */
export default function Page() {
  return <Dashboard />;
}
