import { notFound } from "next/navigation";
import { AlbumPage } from "@/components/collections/AlbumPage";
import { albumById, albums } from "@/lib/collections";

export function generateStaticParams() {
  return albums.map((a) => ({ id: a.id }));
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!albumById(id)) notFound();
  return <AlbumPage id={id} />;
}
