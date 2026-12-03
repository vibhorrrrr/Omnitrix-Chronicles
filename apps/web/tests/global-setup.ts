import { execSync } from "node:child_process";
import path from "node:path";
import { getTestDatabaseUrl } from "./env";

/** Applies all migrations to the isolated test database before any test runs. */
export default function setup(): void {
  const url = getTestDatabaseUrl();
  execSync("npx prisma migrate deploy", {
    cwd: path.resolve(import.meta.dirname, "../../../database"),
    env: { ...process.env, DATABASE_URL: url },
    stdio: "pipe",
  });
}
