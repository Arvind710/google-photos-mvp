import { Suspense } from "react";
import type { Metadata } from "next";
import { TaskRunner } from "@/components/task/TaskRunner";

export const metadata: Metadata = { title: "Google Photos" };

/** Task mode (spec §12): the test a participant takes on their own phone. */
export default function Page() {
  return (
    <Suspense>
      <TaskRunner />
    </Suspense>
  );
}
