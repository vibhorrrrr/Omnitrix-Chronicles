import "server-only";

/** Socket.IO server URL for the browser, or null when clients should poll over HTTP. */
export function realtimeUrl(): string | null {
  if (process.env.REALTIME_MODE === "polling") return null;
  return process.env.NEXT_PUBLIC_REALTIME_URL ?? "http://localhost:4000";
}
