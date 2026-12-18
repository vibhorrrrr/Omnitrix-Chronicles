"use client";

import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";

/**
 * Re-renders the page whenever the table changes (fight turns, quest updates…).
 * Uses the Socket.IO server when `url` is set, otherwise polls the events endpoint.
 */
export function LiveRefresh({ campaignId, token, url, lastSeq = 0 }: { campaignId: string; token: string; url: string | null; lastSeq?: number }) {
  const router = useRouter();
  const seen = useRef(lastSeq);

  useEffect(() => {
    if (url) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const r = (await (await fetch(`/api/campaigns/${campaignId}/events?after=${seen.current}`, { cache: "no-store" })).json()) as { ok: boolean; lastSeq?: number; events?: { type: string }[] };
        if (r.ok) {
          const changed = (r.events ?? []).some((e) => e.type !== "chat" && e.type !== "dice");
          seen.current = r.lastSeq ?? seen.current;
          if (changed) router.refresh();
        }
      } catch {
        /* try again on the next tick */
      }
      if (!stopped) timer = setTimeout(poll, document.hidden ? 10_000 : 2_000);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [campaignId, url, router]);

  useEffect(() => {
    if (!url) return;
    const socket = io(url, { auth: { token }, transports: ["websocket", "polling"] });
    socket.on("connect", () => void socket.emitWithAck("join", { campaignId }).catch(() => {}));
    socket.on("event", (e: { campaignId: string; type: string }) => {
      if (e.campaignId === campaignId && e.type !== "chat" && e.type !== "dice") router.refresh();
    });
    return () => {
      socket.disconnect();
    };
  }, [campaignId, token, url, router]);
  return null;
}
