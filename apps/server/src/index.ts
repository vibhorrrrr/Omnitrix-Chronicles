import path from "node:path";
import { config } from "dotenv";
import { getPrisma } from "@omnitrix/database";
import { createRealtimeServer } from "./realtime";

config({ path: path.resolve(import.meta.dirname, "../../../.env"), quiet: true });

const secret = process.env.AUTH_SECRET;
if (!secret) throw new Error("AUTH_SECRET must be set (shared with the web app).");
const port = Number(process.env.REALTIME_PORT ?? 4000);
const origins = (process.env.REALTIME_CORS_ORIGIN ?? "http://localhost:3000").split(",").map((s) => s.trim());

const { http } = createRealtimeServer({ prisma: getPrisma(), secret, corsOrigin: origins });
http.listen(port, () => console.log(`Realtime server listening on :${port}`));
