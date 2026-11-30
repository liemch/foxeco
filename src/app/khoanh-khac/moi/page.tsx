import type { Metadata } from "next";
import Link from "next/link";
import { CalendarDays } from "lucide-react";
import { EntryForm } from "@/components/entry-form";
import { Empty, PageHeading } from "@/components/ui";
import { getRounds } from "@/lib/content";

export const metadata: Metadata = { title: "Gửi bài dự thi" };
export const dynamic = "force-dynamic";

export default async function NewPost({ searchParams }: PageProps<"/khoanh-khac/moi">) {
  const [{ round }, rows] = await Promise.all([searchParams, getRounds()]);
  const rounds = rows.filter(item => item.accepting).map(item => ({ id: item.id, name: item.name }));
  const selected = rounds.find(item => item.id === round)?.id;
  return <div className="shell page narrow">
    <PageHeading title="Gửi bài dự thi" description="Điền tên hiển thị và chia sẻ trải nghiệm FoxEco của bạn. Bạn có thể gửi ngay mà không cần đăng nhập." />
    {rounds.length ? <EntryForm rounds={rounds} selected={selected} /> :
      <Empty icon={CalendarDays}><p>Hiện chưa có đợt nhận bài.</p><Link href="/minigame" className="text-link">Xem lịch minigame</Link></Empty>}
  </div>;
}
