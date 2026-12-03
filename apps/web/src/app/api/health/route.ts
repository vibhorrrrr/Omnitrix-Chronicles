import { getPrisma } from "@omnitrix/database";

export const dynamic = "force-dynamic";

/** Liveness + database connectivity check. */
export async function GET() {
  try {
    await getPrisma().$queryRaw`SELECT 1`;
    return Response.json({ status: "ok", database: "ok" });
  } catch (err) {
    console.error("[health] database check failed:", err);
    return Response.json({ status: "degraded", database: "unreachable" }, { status: 503 });
  }
}
