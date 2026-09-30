"use client";

import { Suspense } from "react";
import { AccountFromUrl } from "@/components/settings/AccountSheet";
import { PhotosHeader } from "@/components/shell/PhotosHeader";
import { TabBar } from "@/components/shell/TabBar";
import { TopFade } from "@/components/shell/TopFade";
import { Viewer } from "@/components/viewer/Viewer";
import { newestFirst } from "@/lib/library";
import { DatePill } from "./DatePill";
import { Memories } from "./Memories";
import { PhotoGrid } from "./PhotoGrid";

/** The Photos tab (capture §3): header, Memories, the whole library, the tab bar. */
export function PhotosTab() {
  return (
    <main className="min-h-full bg-surface" style={{ paddingBottom: "calc(var(--safe-bottom) + 90px)" }}>
      <PhotosHeader accountHref="/?account=1" />
      <Memories />
      <PhotoGrid items={newestFirst} />
      <DatePill />
      <TopFade />
      <TabBar />
      <Viewer />
      <Suspense fallback={null}>
        <AccountFromUrl />
      </Suspense>
    </main>
  );
}
