"use client";

import { useRef, useState } from "react";
import type { NamedPrize, PrizeAmount, RoundPrizePlan } from "@/lib/campaign-awards";

function PrizeAmounts({ prefix, prize }: { prefix: string; prize: PrizeAmount }) {
  return <>
    <label>Số suất<input name={`${prefix}_count`} type="number" min="0" max="999999999" required defaultValue={prize.count} /></label>
    <label>Gold mỗi suất<input name={`${prefix}_gold`} type="number" min="0" max="999999999" required defaultValue={prize.gold} /></label>
  </>;
}

export function RoundPrizeFields({ plan }: { plan: RoundPrizePlan }) {
  const [game, setGame] = useState(() => plan.game.map((prize, id) => ({ id, prize })));
  const nextId = useRef(game.length);

  function addPrize() {
    const prize: NamedPrize = { title: "", count: 1, gold: 100 };
    const id = nextId.current++;
    setGame(rows => [...rows, { id, prize }]);
  }

  return <fieldset className="round-admin-prizes">
    <legend>Cơ cấu giải của đợt</legend>
    <p className="muted">Đặt số suất bằng 0 nếu đợt này không có giải Top hoặc Góp ý.</p>
    <div className="round-prize-options">
      <fieldset><legend>Top đơn hợp lệ</legend><PrizeAmounts prefix="top_prize" prize={plan.top} /></fieldset>
      <fieldset><legend>Góp ý hay</legend><PrizeAmounts prefix="feedback_prize" prize={plan.feedback} /></fieldset>
    </div>
    <div className="round-game-prizes">
      {game.map(({ id, prize }, index) => <div className="round-game-prize" key={id}>
        <label>Tên giải game<input name="game_prize_title" required maxLength={100} defaultValue={prize.title} /></label>
        <PrizeAmounts prefix="game_prize" prize={prize} />
        <button type="button" className="button outline" aria-label={`Xóa giải game ${index + 1}`}
          onClick={() => setGame(rows => rows.filter(row => row.id !== id))}>Xóa</button>
      </div>)}
    </div>
    <button type="button" className="button outline" onClick={addPrize}>Thêm giải game</button>
  </fieldset>;
}
