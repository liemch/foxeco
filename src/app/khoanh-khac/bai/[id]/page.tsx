import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { EntryTracker } from "@/components/entry-form";
import { PageHeading } from "@/components/ui";
import { uuid } from "@/lib/config";

export const metadata: Metadata = {
  title: "Quản lý bài dự thi", robots: { index: false, follow: false }, referrer: "no-referrer",
};

export default async function TrackPost({ params }: PageProps<"/khoanh-khac/bai/[id]">) {
  const { id } = await params;
  if (!uuid(id)) notFound();
  return <div className="shell page narrow">
    <PageHeading title="Quản lý bài dự thi" description="Chỉ chia sẻ liên kết quản lý với người được phép xem hoặc sửa bài." />
    <EntryTracker id={id} />
  </div>;
}
