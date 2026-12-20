import type { PublicUser } from "@omnitrix/shared-types";

/** Compact operator ID: the device's identity strip. */
export function IdStrip({ user }: { user: PublicUser }) {
  return (
    <div className="device-screen flex flex-wrap items-center gap-x-5 gap-y-1 px-3 py-2 readout">
      <span className="flex items-center gap-2 text-phosphor">
        <span className="led" aria-hidden />
        Operator
      </span>
      <span className="min-w-0 truncate text-ink">{user.username}</span>
      <span className="text-muted">
        Clearance <span className="text-cyan">{user.role === "ADMIN" ? "Administrator" : "Player"}</span>
      </span>
    </div>
  );
}
