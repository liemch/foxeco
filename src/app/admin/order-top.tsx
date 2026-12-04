import { orderTopAction } from "@/app/actions";
import { ActionForm, Submit } from "@/components/action-form";
import { formatDate } from "@/lib/config";
import type { Round } from "@/lib/content";
import { orderTopLimit } from "@/lib/order-ranking";
import { getOrderTopReview } from "@/lib/order-top";

export async function OrderTopAdmin({ round }: { round?: Round }) {
  if (!round) return <section className="surface admin-section">
    <h2>Tính Top Đợt 1 từ CSV</h2>
    <p className="muted">Tạo lịch Đợt 1 trong mục Chiến dịch và lịch để bắt đầu.</p>
  </section>;

  const review = await getOrderTopReview(round.id);
  const draft = review?.draft;
  const sourceTotals = draft?.sourceTotals;
  const onlyService = sourceTotals?.delivery === null ? "Đi chung xe"
    : sourceTotals?.carpool === null ? "Giao hàng" : null;
  const isPublished = review?.current_window && review.draft_id === review.published_draft_id;
  const unpublished = !round.published_at || round.published_at > new Date();

  return <section className="surface admin-section">
    <h2>Tính Top Đợt 1 từ CSV</h2>
    <p className="muted">
      Từ {formatDate(round.starts_at, true)} đến trước {formatDate(round.ends_at, true)} (giờ Việt Nam).
      Tính theo cột hoàn thành của cả Giao hàng và Đi chung xe.
    </p>
    <p className="muted">Tải ít nhất một tệp. Nếu tải cả hai, dùng cùng khoảng thời gian từ đầu đợt đến thời điểm muốn công bố.
      Dùng .csv hoặc .txt, mã hóa UTF-8, tổng dung lượng tối đa 900 KB.</p>
    <div className="admin-stack">
      <ActionForm action={orderTopAction} className="admin-form">
        <input type="hidden" name="intent" value="import-separate" />
        <div className="form-grid">
          <label>Tệp Giao hàng
            <input type="file" name="delivery_csv" accept=".csv,.txt,text/csv,text/plain" />
          </label>
          <label>Tệp Đi chung xe
            <input type="file" name="carpool_csv" accept=".csv,.txt,text/csv,text/plain" />
          </label>
        </div>
        <Submit>Tính bảng xếp hạng</Submit>
      </ActionForm>
      <details>
        <summary>Dùng một tệp CSV gộp</summary>
        <ActionForm action={orderTopAction} className="admin-form">
          <input type="hidden" name="intent" value="import" />
          <label>Tệp CSV gộp
            <input type="file" name="csv" accept=".csv,.txt,text/csv,text/plain" required />
          </label>
          <Submit kind="outline">Tính từ tệp gộp</Submit>
        </ActionForm>
      </details>
    </div>
    {review && draft && <div className="admin-stack">
      <div>
        <h3>Bản xem trước</h3>
        <p className="muted">{formatDate(review.imported_at, true)} · {draft.total} bản ghi · {draft.entries.length} người có lượt hợp lệ</p>
        {sourceTotals ? <p>
          {sourceTotals.delivery === null ? "Chưa tải tệp Giao hàng." : `${draft.delivery}/${sourceTotals.delivery} đơn Giao hàng được tính.`}{" "}
          {sourceTotals.carpool === null ? "Chưa tải tệp Đi chung xe." : `${draft.carpool}/${sourceTotals.carpool} chuyến Đi chung xe được tính.`}
        </p> : <p>{draft.delivery} đơn Giao hàng và {draft.carpool} chuyến Đi chung xe được tính.</p>}
        <p className="muted">
          Bỏ qua {draft.outside} bản ghi ngoài đợt, {draft.invalidTime} sai hoặc thiếu thời gian,
          {" "}{draft.invalidParticipant} thiếu thông tin người tham gia hoặc mã giao dịch,
          {" "}{draft.incomplete} chưa hoàn tất và {draft.duplicates} trùng.
        </p>
        <p className="muted">GPS chỉ được xét khi bằng lượt. Sau đó ưu tiên người đạt mốc sớm hơn. Các trường hợp vẫn bằng nhau được hiển thị đồng hạng.</p>
        {!review.current_window && <p role="status">Lịch Đợt 1 đã đổi. Tải lại tệp để tính theo lịch mới.</p>}
      </div>
      {draft.entries.length > 0 && <>
        <div className="table-scroll" tabIndex={0} role="region" aria-label="Bảng xem trước Top Đợt 1">
          <table>
            <thead><tr>
              <th scope="col">Hạng</th><th scope="col">Người tham gia</th><th scope="col">Tổng lượt</th>
              <th scope="col">Giao hàng</th><th scope="col">Đi chung xe</th>
              <th scope="col">Lượt có GPS đạt</th><th scope="col">Đạt mốc lúc</th>
            </tr></thead>
            <tbody>{draft.entries.map(entry => <tr key={entry.employee}>
              <td>{entry.rank}</td><th scope="row">{entry.name} <span className="muted">({entry.employee})</span></th>
              <td>{entry.orders}</td><td>{entry.delivery}</td><td>{entry.carpool}</td>
              <td>{entry.gpsOrders ?? "Không cần xét"}</td><td>{formatDate(entry.reachedAt, true)}</td>
            </tr>)}</tbody>
          </table>
        </div>
        {unpublished && <p className="muted">Công bố lịch Đợt 1 trước khi duyệt Top ra trang công khai.</p>}
        {review.current_window && !isPublished && !unpublished && <ActionForm action={orderTopAction} key={review.draft_id}>
          <input type="hidden" name="intent" value="publish" />
          <input type="hidden" name="revision" value={review.draft_id} />
          <p className="muted">Công bố đến hạng {orderTopLimit}, gồm tất cả người đồng hạng ở mốc này.</p>
          <Submit confirm={onlyService
            ? `Bản nháp chỉ có dữ liệu ${onlyService}. Công bố danh sách này trên trang công khai?`
            : "Duyệt danh sách này để hiển thị Top Đợt 1 trên trang công khai?"}>Duyệt và công bố</Submit>
        </ActionForm>}
      </>}
      {review.publication_id && review.published_at && <ActionForm action={orderTopAction} key={review.publication_id}>
        <input type="hidden" name="intent" value="withdraw" />
        <input type="hidden" name="publication" value={review.publication_id} />
        <p className="muted">
          Bản CSV công bố lúc {formatDate(review.published_at, true)}{review.public_window ? "" : " · Lịch Đợt 1 đã thay đổi"}.
        </p>
        <Submit kind="outline" confirm="Gỡ bản Top từ CSV khỏi trang công khai?">Gỡ bản công bố CSV</Submit>
      </ActionForm>}
    </div>}
  </section>;
}
