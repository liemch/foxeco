"use client";

import { useEffect, useRef } from "react";

export function RecordView({ round }: { round: string }) {
  const reported = useRef("");
  useEffect(() => {
    if (reported.current === round) return;
    reported.current = round;
    void fetch("/api/hub?round=" + round, { method: "POST", keepalive: true }).catch(() => {});
  }, [round]);
  return null;
}
