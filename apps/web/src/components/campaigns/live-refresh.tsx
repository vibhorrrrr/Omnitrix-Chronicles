"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { io } from "socket.io-client";

/** Joins the campaign room and re-renders the page whenever the table changes. */
export function LiveRefresh({ campaignId, token, url }: { campaignId: string; token: string; url: string }) {
  const router = useRouter();
  useEffect(() => {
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
