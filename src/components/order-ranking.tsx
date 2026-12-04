import { formatDate } from "@/lib/config";
import type { OrderEntry } from "@/lib/order-ranking";

export function OrderRankingList({ entries }: { entries: OrderEntry[] }) {
  return <ol className="rank-list">{entries.map((entry, index) =>
    <li className="rank-row" key={index} data-rank={entry.rank}>
      <span className="rank-number" aria-label={`Vị trí ${index + 1}`}>{index + 1}</span>
      <div className="rank-copy">
        <strong>{entry.name}</strong>
        {entry.delivery != null && entry.carpool != null && <p className="muted">
          Giao hàng {entry.delivery.toLocaleString("vi-VN")} · Đi chung xe {entry.carpool.toLocaleString("vi-VN")}
        </p>}
      </div>
      <span className="rank-score">{entry.orders.toLocaleString("vi-VN")} lượt</span>
    </li>
  )}</ol>;
}

export function OrderRankingPeriod({ start, end }: { start: Date; end: Date }) {
  return <p className="muted">Từ {formatDate(start, true)} đến trước {formatDate(end, true)} (giờ Việt Nam).</p>;
}
