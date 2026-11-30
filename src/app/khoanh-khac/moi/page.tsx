import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { CalendarDays, PenLine, Sparkles } from "lucide-react";
import { EntryForm } from "@/components/entry-form";
import { Empty, PageHeading } from "@/components/ui";
import { getRounds } from "@/lib/content";

export const metadata: Metadata = { title: "Gửi bài dự thi" };
export const dynamic = "force-dynamic";

export default async function NewPost({ searchParams }: PageProps<"/khoanh-khac/moi">) {
  const [{ round }, rows] = await Promise.all([searchParams, getRounds()]);
  const rounds = rows.filter(item => item.accepting).map(item => ({ id: item.id, name: item.name }));
  const selected = rounds.find(item => item.id === round)?.id;
  return <div className="shell page entry-page">
    <PageHeading icon={PenLine} tone="peach" title="Gửi bài dự thi" description="Điền tên hiển thị và kể lại trải nghiệm FoxEco của bạn. Bạn có thể gửi ngay mà không cần đăng nhập." />
    {rounds.length ? <div className="entry-layout">
      <EntryForm rounds={rounds} selected={selected} />
      <aside className="entry-tips" aria-labelledby="entry-tips-heading">
        <Image src="/foxeco-parcel.webp" alt="" width={170} height={170} className="entry-tips-art" />
        <h2 id="entry-tips-heading"><Sparkles size={20} aria-hidden="true" /> Gợi ý kể chuyện</h2>
        <ul><li>Bạn đã gửi món gì hoặc đi cùng ai?</li><li>Chi tiết nào khiến bạn nhớ nhất?</li><li>Bạn sẽ thử làm gì khác lần sau?</li></ul>
      </aside>
    </div> :
      <Empty icon={CalendarDays}><p>Hiện chưa có đợt nhận bài.</p><Link href="/minigame" className="text-link">Xem lịch minigame</Link></Empty>}
  </div>;
}
