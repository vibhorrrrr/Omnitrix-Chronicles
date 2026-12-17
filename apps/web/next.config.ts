import { existsSync } from "node:fs";
import path from "node:path";
import type { NextConfig } from "next";

const repoRoot = path.join(import.meta.dirname, "../..");

// One .env at the monorepo root is shared by Prisma, tests and the web app.
// Existing environment variables (e.g. from Docker) always take precedence.
const rootEnv = path.join(repoRoot, ".env");
if (existsSync(rootEnv)) process.loadEnvFile(rootEnv);

const nextConfig: NextConfig = {
  // Standalone output is only used for the Docker image (see apps/web/Dockerfile).
  output: process.env.NEXT_OUTPUT_STANDALONE === "1" ? "standalone" : undefined,
  outputFileTracingRoot: repoRoot,
  transpilePackages: ["@omnitrix/shared-types", "@omnitrix/database", "@omnitrix/content", "@omnitrix/dice", "@omnitrix/combat", "@omnitrix/campaigns"],
  poweredByHeader: false,
};

export default nextConfig;
