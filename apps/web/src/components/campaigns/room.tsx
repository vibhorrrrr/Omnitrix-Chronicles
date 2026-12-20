"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { io, type Socket } from "socket.io-client";
import type { CampaignEventView } from "@omnitrix/campaigns";
import { Button } from "@/components/ui/button";
import { Card, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { DiceTray } from "@/components/game/dice";
import { guessSides, naturalCritical, sidesFromNotation } from "@/components/game/dice-notation";
import { cn } from "@/lib/utils";

type User = { id: string; username: string };
type Status = "connecting" | "live" | "reconnecting" | "offline";
type SyncReply = { ok: boolean; error?: string; events?: CampaignEventView[]; lastSeq?: number; hasMore?: boolean; online?: User[] };

const QUICK = ["1d20", "1d20+2", "2d6", "1d8", "1d100"];

/** Merges events by seq, so replays after a reconnect never duplicate lines. */
function merge(list: CampaignEventView[], incoming: CampaignEventView[]) {
  const bySeq = new Map(list.map((e) => [e.seq, e]));
  for (const e of incoming) bySeq.set(e.seq, e);
  return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
}

/** A server dice event rendered as a 3D tray. Values come only from the payload. */
function DiceEvent({ e, animate }: { e: CampaignEventView; animate: boolean }) {
  const values = Array.isArray(e.payload.dice) ? (e.payload.dice as unknown[]).map(Number) : [];
  const notation = String(e.payload.notation ?? "");
  const sides = sidesFromNotation(notation) ?? guessSides(values);
  const dice = values.map((value) => ({ sides, value }));
  const total = Number(e.payload.total);
  return (
    <div className="flex flex-col gap-1.5">
      <span>
        <span className="font-semibold">{e.author?.username ?? "unknown"}</span> rolled{e.payload.label ? ` ${String(e.payload.label)}` : ""}{" "}
        <span className="font-mono text-muted">{notation}</span>
      </span>
      <DiceTray
        dice={dice}
        bonus={Number(e.payload.bonus) || 0}
        total={Number.isFinite(total) ? total : undefined}
        critical={naturalCritical(dice)}
        animate={animate}
        size="md"
        label={e.payload.label ? String(e.payload.label) : undefined}
      />
    </div>
  );
}

/**
 * Live table. With `url` it uses the Socket.IO server; with `url = null`
 * (serverless deployments) it polls the HTTP events endpoint instead.
 */
export function CampaignRoom({ campaignId, me, token, url, initialEvents }: { campaignId: string; me: User; token: string; url: string | null; initialEvents: CampaignEventView[] }) {
  const [events, setEvents] = useState(initialEvents);
  const [online, setOnline] = useState<User[]>([]);
  const [status, setStatus] = useState<Status>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [notation, setNotation] = useState("1d20");
  const router = useRouter();
  const socketRef = useRef<Socket | null>(null);
  const lastSeq = useRef(initialEvents.at(-1)?.seq ?? 0);
  const bottom = useRef<HTMLDivElement>(null);
  // Events already on the page at load render settled; only live arrivals tumble.
  const [loadedSeqs] = useState(() => new Set(initialEvents.map((e) => e.seq)));

  useEffect(() => {
    lastSeq.current = events.at(-1)?.seq ?? lastSeq.current;
    bottom.current?.scrollIntoView({ block: "end" });
  }, [events]);

  // Polling transport.
  useEffect(() => {
    if (url) return;
    let stopped = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        let more = true;
        while (more && !stopped) {
          const res = await fetch(`/api/campaigns/${campaignId}/events?after=${lastSeq.current}`, { cache: "no-store" });
          const r = (await res.json()) as SyncReply;
          if (!r.ok) {
            setStatus("offline");
            setError(res.status === 401 ? "Your session expired. Reload the page." : (r.error ?? "Could not load the table."));
            break;
          }
          setStatus("live");
          setError(null);
          setOnline(r.online ?? []);
          const got = r.events ?? [];
          if (got.length) {
            lastSeq.current = got.at(-1)!.seq;
            setEvents((list) => merge(list, got));
            if (got.some((e) => e.type !== "chat" && e.type !== "dice")) router.refresh();
          }
          more = Boolean(r.hasMore);
        }
      } catch {
        setStatus("reconnecting");
      }
      if (!stopped) timer = setTimeout(poll, document.hidden ? 10_000 : 2_000);
    }
    void poll();
    return () => {
      stopped = true;
      clearTimeout(timer);
    };
  }, [campaignId, url, router]);

  // Socket.IO transport.
  useEffect(() => {
    if (!url) return;
    const socket = io(url, { auth: { token }, transports: ["websocket", "polling"] });
    socketRef.current = socket;

    // On every (re)connect: join the room and ask for anything missed, page by page.
    async function join() {
      let reply = (await socket.timeout(5000).emitWithAck("join", { campaignId, afterSeq: lastSeq.current })) as SyncReply;
      if (!reply.ok) return setError(reply.error ?? "Could not join the campaign.");
      setOnline(reply.online ?? []);
      setStatus("live");
      setError(null);
      while (reply.ok) {
        const got = reply.events ?? [];
        if (got.length) {
          lastSeq.current = got.at(-1)!.seq;
          setEvents((list) => merge(list, got));
        }
        if (!reply.hasMore) break;
        reply = (await socket.timeout(5000).emitWithAck("sync", { campaignId, afterSeq: lastSeq.current })) as SyncReply;
      }
    }

    socket.on("connect", () => void join().catch(() => setError("Could not reach the realtime server.")));
    socket.on("disconnect", () => setStatus("reconnecting"));
    socket.on("connect_error", (e) => {
      setStatus("offline");
      setError(e.message === "unauthorized" ? "Your session expired. Reload the page." : "Realtime server unavailable. Retrying…");
    });
    socket.on("event", (e: CampaignEventView & { campaignId: string }) => {
      if (e.campaignId !== campaignId) return;
      // A gap means we missed something: fetch it instead of trusting order.
      if (e.seq > lastSeq.current + 1) {
        void socket.timeout(5000).emitWithAck("sync", { campaignId, afterSeq: lastSeq.current }).then((r: SyncReply) => r.ok && setEvents((list) => merge(list, r.events ?? [])));
      }
      setEvents((list) => merge(list, [e]));
      // Joins, leaves and removals change the party list: re-render the lobby.
      if (e.type !== "chat" && e.type !== "dice") router.refresh();
    });
    socket.on("presence", (p: { campaignId: string; online: User[] }) => p.campaignId === campaignId && setOnline(p.online));
    return () => {
      socket.disconnect();
    };
  }, [campaignId, token, url, router]);

  async function send(ev: "chat" | "roll", payload: object) {
    if (!url) {
      try {
        const res = await fetch(`/api/campaigns/${campaignId}/events`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ type: ev, ...payload }) });
        const r = (await res.json()) as { ok: boolean; error?: string; event?: CampaignEventView };
        if (!r.ok) return setError(r.error ?? "Something went wrong.");
        setError(null);
        if (r.event) setEvents((list) => merge(list, [r.event!]));
        if (ev === "chat") setText("");
      } catch {
        setError("Could not reach the server. Try again.");
      }
      return;
    }
    const socket = socketRef.current;
    if (!socket?.connected) return setError("Not connected yet.");
    try {
      const r = (await socket.timeout(5000).emitWithAck(ev, { campaignId, ...payload })) as { ok: boolean; error?: string; event?: CampaignEventView };
      if (!r.ok) return setError(r.error ?? "Something went wrong.");
      setError(null);
      if (r.event) setEvents((list) => merge(list, [r.event!]));
      if (ev === "chat") setText("");
    } catch {
      setError("The server did not answer. Try again.");
    }
  }

  return (
    <Card className="flex min-h-[520px] flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <CardTitle>Table chat</CardTitle>
        <span className={cn("flex items-center gap-2 text-xs", status === "live" ? "text-plasma" : "text-muted")}>
          <span className={cn("size-2 rounded-full", status === "live" ? "bg-plasma" : status === "offline" ? "bg-danger" : "bg-muted")} aria-hidden />
          {status === "live" ? `Live · ${online.length} online` : status}
        </span>
      </div>
      {online.length > 0 && <p className="mt-1 text-xs text-muted">Here now: {online.map((u) => u.username).join(", ")}</p>}

      <ol className="mt-4 max-h-[52vh] flex-1 space-y-2 overflow-y-auto pr-1 text-sm" aria-live="polite">
        {events.map((e) => (
          <li key={e.seq} className={cn("rounded-md px-3 py-2",
            e.type === "system" ? "text-center text-xs text-muted"
            : e.type === "narration" ? "border-l-2 border-cyan bg-cyan/5 italic"
            : e.type === "quest" ? "border-l-2 border-amber-300 bg-amber-300/5 text-amber-100"
            : e.type === "combat" ? "border-l-2 border-danger bg-danger/5"
            : e.type === "reward" ? "border-l-2 border-plasma bg-plasma/5 text-plasma"
            : e.author?.id === me.id ? "bg-plasma/10" : "bg-panel-raised")}>
            {e.type === "system" && String(e.payload.text)}
            {e.type === "narration" && (<>{e.payload.speaker ? <span className="not-italic font-semibold text-cyan">{String(e.payload.speaker)}: </span> : null}<span className="whitespace-pre-wrap">{String(e.payload.text)}</span></>)}
            {(e.type === "quest" || e.type === "combat" || e.type === "reward") && String(e.payload.text)}
            {e.type === "chat" && (<><span className="font-semibold">{e.author?.username ?? "unknown"}</span> <span className="whitespace-pre-wrap break-words">{String(e.payload.text)}</span></>)}
            {e.type === "dice" && <DiceEvent e={e} animate={!loadedSeqs.has(e.seq)} />}
          </li>
        ))}
        <div ref={bottom} />
      </ol>

      {error && <p className="mt-3 text-sm text-danger" role="alert">{error}</p>}

      <form className="mt-4 flex gap-2" onSubmit={(e) => { e.preventDefault(); if (text.trim()) void send("chat", { text }); }}>
        <Input aria-label="Message" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} placeholder="Say something to the table…" />
        <Button type="submit" disabled={status !== "live" || !text.trim()}>Send</Button>
      </form>
      <form className="mt-2 flex flex-wrap items-center gap-2" onSubmit={(e) => { e.preventDefault(); void send("roll", { notation }); }}>
        <Input aria-label="Dice notation" className="w-28 font-mono" value={notation} onChange={(e) => setNotation(e.target.value)} />
        <Button type="submit" variant="secondary" disabled={status !== "live"}>Roll</Button>
        {QUICK.map((q) => <Button key={q} type="button" size="sm" variant="ghost" className="rounded-none border border-line font-mono text-xs tracking-wide" disabled={status !== "live"} onClick={() => void send("roll", { notation: q })}>{q}</Button>)}
      </form>
    </Card>
  );
}
