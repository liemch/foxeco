import type { Metadata } from "next";
import Link from "next/link";
import { Camera, ChevronLeft, ChevronRight, Filter } from "lucide-react";
import { CategoryBadge, Empty, PageHeading, PrimaryEntry } from "@/components/ui";
import { HeartButton } from "@/components/heart";
import { categories, formatDate, type Category, uuid } from "@/lib/config";
import { getFeed, getRounds } from "@/lib/content";
import { mediaUrl } from "@/lib/media";
import { readBrowser } from "@/lib/session";

export const metadata: Metadata = { title: "Khoảnh khắc" };
export const dynamic = "force-dynamic";

export default async function Moments({ searchParams }: PageProps<"/khoanh-khac">) {
  const params = await searchParams;
  const [browser, rounds] = await Promise.all([readBrowser(), getRounds()]);
  const round = uuid(params.round) && rounds.some(item => item.id === params.round) ? params.round : null;
  const category = typeof params.category === "string" && Object.hasOwn(categories, params.category) ? params.category as Category : null;
  const page = typeof params.page === "string" && /^[1-9]\d{0,3}$/.test(params.page) ? Number(params.page) : 1;
  const { posts, more } = await getFeed(browser, round, category, page);
  function pageUrl(number: number) {
    const query = new URLSearchParams({ page: String(number) });
    if (round) query.set("round", round);
    if (category) query.set("category", category);
    return "/khoanh-khac?" + query;
  }

  return <div className="shell page">
    <PageHeading icon={Camera} tone="violet" title="Khoảnh khắc FoxEco" description="Đọc và thả tim cho những câu chuyện đã được BTC duyệt." action={<PrimaryEntry />} />
    <form action="/khoanh-khac" className="filter-bar">
      <label>Đợt thi<select name="round" defaultValue={round ?? ""}>
        <option value="">Tất cả đợt</option>{rounds.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Tính năng<select name="category" defaultValue={category ?? ""}>
        <option value="">Tất cả tính năng</option>{Object.entries(categories).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select></label>
      <button type="submit" className="button outline"><Filter size={16} /> Áp dụng</button>
    </form>
    {posts.length ? <div className="feed-grid">{posts.map(post => <article className="surface post-card" key={post.id} id={post.id} data-category={post.category}>
      <div className="post-top">
        <div className="avatar" aria-hidden="true">{Array.from(post.author_name)[0]?.toLocaleUpperCase("vi")}</div>
        <div><h2>{post.author_name}</h2><span className="muted">{formatDate(post.approved_at)} · {post.round_name}</span></div>
      </div>
      <CategoryBadge category={post.category} />
      <p className="multiline">{post.body}</p>
      {post.media_ids.length > 0 && <div className="post-photos">{post.media_ids.map((id, index) =>
        // eslint-disable-next-line @next/next/no-img-element
        <img key={id} src={mediaUrl(id, "public")} alt={`Ảnh dự thi ${index + 1} của ${post.author_name}`} loading="lazy" />)}</div>}
      <HeartButton id={post.id} initial={post.hearts} liked={post.liked} own={post.own} />
    </article>)}</div> : <Empty icon={Camera}>Chưa có bài dự thi đã duyệt cho lựa chọn này.</Empty>}
    {(more || page > 1) && <nav aria-label="Phân trang bảng tin" className="pagination">
      {page > 1 && <Link href={pageUrl(page - 1)} className="button outline"><ChevronLeft size={17} /> Trang trước</Link>}
      {more && <Link href={pageUrl(page + 1)} className="button outline">Trang sau <ChevronRight size={17} /></Link>}
    </nav>}
  </div>;
}
