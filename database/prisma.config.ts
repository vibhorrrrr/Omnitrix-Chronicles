import path from "node:path";
import { defineConfig } from "prisma/config";

// Load the repo-root .env when invoked from this workspace.
import { config } from "dotenv";
config({ path: path.resolve(import.meta.dirname, "../.env") });

export default defineConfig({
  schema: "schema/schema.prisma",
  migrations: {
    path: "migrations",
    seed: "npm run seed -w @omnitrix/web",
  },
  datasource: {
    url: process.env.DATABASE_URL,
  },
});
