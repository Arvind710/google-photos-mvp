import { Suspense } from "react";
import type { Metadata } from "next";
import { SearchScreen } from "@/components/search/SearchScreen";

export const metadata: Metadata = { title: "Search · Google Photos" };

export default function Page() {
  // useSearchParams needs a Suspense boundary for static rendering.
  return (
    <Suspense>
      <SearchScreen />
    </Suspense>
  );
}
