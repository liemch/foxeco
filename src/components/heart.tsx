"use client";

import { useState, useTransition } from "react";
import { Heart } from "lucide-react";
import { sendHeart } from "@/app/actions";

export function HeartButton({ id, initial, liked, own }: { id: string; initial: number; liked: boolean; own: boolean }) {
  const [count, setCount] = useState(initial);
  const [active, setActive] = useState(liked);
  const [error, setError] = useState("");
  const [pending, start] = useTransition();
  return <div className="heart-wrap">
    <button type="button" className={`heart ${active ? "liked" : ""}`} aria-pressed={active}
      aria-label={own ? "Bài dự thi của bạn" : active ? "Đã thả tim" : "Thả tim"} disabled={own || active || pending}
      onClick={() => start(async () => {
        setError("");
        try {
          const result = await sendHeart(id);
          if (typeof result.count === "number") { setCount(result.count); setActive(true); }
          else setError(result.error || "Chưa thể thả tim.");
        } catch { setError("Chưa thể thả tim."); }
      })}>
      <Heart size={19} fill={active ? "currentColor" : "none"} /> <span>{count}</span>
    </button>
    {error && <span className="form-error" role="status">{error}</span>}
  </div>;
}
